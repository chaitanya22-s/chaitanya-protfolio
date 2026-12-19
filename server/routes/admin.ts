import crypto from 'node:crypto';
import { Router } from 'express';
import { requireOwner, verifyCsrf } from '../auth.js';
import { db } from '../db.js';
import {
  achievementSchema,
  contactSettingsSchema,
  educationSchema,
  profileUpdateSchema,
  projectSchema,
  skillSchema,
  visibilitySchema,
} from '../schemas.js';
import {
  certificateUpload,
  deleteStoredFileIfUnused,
  imageUpload,
  saveVerifiedFile,
} from '../uploads.js';
import {
  deleteProjectFromSupabase,
  getSupabaseConfigStatus,
  syncProjectToSupabase,
  verifySupabaseConnection,
} from '../supabase.js';
import { logSecurityEvent } from '../security.js';

export const adminRouter = Router();

// Never cache owner dashboard responses or allow search engine indexing
adminRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
});

// Enforce server-side owner authentication + CSRF protection on EVERY admin route
adminRouter.use(requireOwner, verifyCsrf);

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ─── Backend / Supabase Status (never exposes secret keys) ─────────────────
adminRouter.get('/supabase-status', async (_req, res) => {
  const status = getSupabaseConfigStatus();
  const verification = await verifySupabaseConnection();
  res.json({ ...status, verification });
});

// ─── Security Audit Logs (owner only) ───────────────────────────────────────
adminRouter.get('/audit-logs', (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, event_type, severity, actor_email, ip_address, user_agent, details, created_at
       FROM security_audit_logs
       ORDER BY id DESC
       LIMIT 60`
    )
    .all() as Array<{
    id: number;
    event_type: string;
    severity: string;
    actor_email: string;
    ip_address: string;
    user_agent: string;
    details: string;
    created_at: string;
  }>;

  res.json({
    logs: rows.map((r) => ({
      id: r.id,
      eventType: r.event_type,
      severity: r.severity,
      actorEmail: r.actor_email,
      ipAddress: r.ip_address,
      userAgent: r.user_agent,
      details: r.details,
      createdAt: r.created_at,
    })),
  });
});

// ─── Full Dashboard Snapshot ────────────────────────────────────────────────
adminRouter.get('/overview', (_req, res) => {
  const settings = db.prepare(`SELECT * FROM site_settings WHERE id = 1`).get() as Record<
    string,
    unknown
  >;

  const skills = db
    .prepare(`SELECT * FROM skills ORDER BY sort_order ASC, created_at ASC`)
    .all() as Array<Record<string, unknown>>;
  const education = db
    .prepare(`SELECT * FROM education ORDER BY sort_order ASC, created_at ASC`)
    .all() as Array<Record<string, unknown>>;
  const projects = db
    .prepare(`SELECT * FROM projects ORDER BY sort_order ASC, created_at DESC`)
    .all() as Array<Record<string, unknown>>;
  const achievements = db
    .prepare(
      `SELECT a.*, f.mime_type as cert_mime_type, f.original_name as cert_original_name, f.byte_size as cert_byte_size
       FROM achievements a
       LEFT JOIN files f ON f.id = a.certificate_file_id
       ORDER BY a.sort_order ASC, a.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;
  const messages = db
    .prepare(`SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 100`)
    .all() as Array<Record<string, unknown>>;

  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

  const totalViews = (
    db.prepare(`SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'page_view'`).get() as {
      c: number;
    }
  ).c;
  const views7d = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'page_view' AND created_at >= ?`
      )
      .get(since7d) as { c: number }
  ).c;
  const uniqueVisitors30d = (
    db
      .prepare(
        `SELECT COUNT(DISTINCT visitor_hash) as c FROM analytics_events WHERE event_type = 'page_view' AND created_at >= ?`
      )
      .get(since30d) as { c: number }
  ).c;
  const certPreviews = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'certificate_preview'`
      )
      .get() as { c: number }
  ).c;
  const certDownloads = (
    db
      .prepare(
        `SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'certificate_download'`
      )
      .get() as { c: number }
  ).c;
  const projectClicks = (
    db
      .prepare(`SELECT COUNT(*) as c FROM analytics_events WHERE event_type = 'project_click'`)
      .get() as { c: number }
  ).c;
  const unreadMessages = (
    db.prepare(`SELECT COUNT(*) as c FROM contact_messages WHERE is_read = 0`).get() as { c: number }
  ).c;

  // Daily views for the last 7 days
  const dailyRows = db
    .prepare(
      `SELECT substr(created_at, 1, 10) as day, COUNT(*) as count
       FROM analytics_events
       WHERE event_type = 'page_view' AND created_at >= ?
       GROUP BY day ORDER BY day ASC`
    )
    .all(since7d) as Array<{ day: string; count: number }>;

  const portraitFileId = settings.portrait_file_id as string | null;

  res.json({
    profile: {
      heroLabel: settings.hero_label,
      heroHeadline: settings.hero_headline,
      ownerName: settings.owner_name,
      fullName: settings.full_name,
      supportingText: settings.supporting_text,
      tagline: settings.tagline,
      locationShort: settings.location_short,
      locationFull: settings.location_full,
      portraitFileId,
      portraitUrl: portraitFileId ? `/api/files/${portraitFileId}` : null,
      aboutEyebrow: settings.about_eyebrow,
      aboutTitle: settings.about_title,
      aboutParagraphs: parseJson<string[]>(String(settings.about_paragraphs), []),
      aboutFacts: parseJson<Array<{ label: string; value: string }>>(
        String(settings.about_facts),
        []
      ),
      contactEmail: settings.contact_email,
      contactPhone: settings.contact_phone,
      whatsappNumber: settings.whatsapp_number || '',
      linkedinUrl: settings.linkedin_url || '',
      githubUrl: settings.github_url || '',
      sectionVisibility: parseJson<Record<string, boolean>>(String(settings.section_visibility), {}),
      updatedAt: settings.updated_at,
    },
    skills: skills.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      description: s.description,
      sortOrder: s.sort_order,
      isPublished: Boolean(s.is_published),
    })),
    education: education.map((e) => ({
      id: e.id,
      degree: e.degree,
      field: e.field,
      institution: e.institution,
      periodOrStatus: e.period_or_status,
      scoreLabel: e.score_label,
      scoreValue: e.score_value,
      details: e.details,
      sortOrder: e.sort_order,
      isPublished: Boolean(e.is_published),
    })),
    projects: projects.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      techStack: parseJson<string[]>(String(p.tech_stack), []),
      imageFileId: p.image_file_id,
      imageUrl: p.image_file_id ? `/api/files/${p.image_file_id}` : null,
      githubUrl: p.github_url,
      liveUrl: p.live_url,
      status: p.status,
      sortOrder: p.sort_order,
      isPublished: Boolean(p.is_published),
      createdAt: p.created_at,
    })),
    achievements: achievements.map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      achievementDate: a.achievement_date,
      organization: a.organization,
      category: a.category,
      certificateFileId: a.certificate_file_id,
      certificateUrl: a.certificate_file_id ? `/api/files/${a.certificate_file_id}` : null,
      certificateType:
        a.cert_mime_type === 'application/pdf'
          ? 'pdf'
          : a.certificate_file_id
          ? 'image'
          : 'none',
      certificateName: a.cert_original_name,
      certificateSize: a.cert_byte_size,
      allowDownload: Boolean(a.allow_download),
      verificationUrl: a.verification_url,
      sortOrder: a.sort_order,
      isPublished: Boolean(a.is_published),
      createdAt: a.created_at,
    })),
    messages: messages.map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      subject: m.subject,
      message: m.message,
      isRead: Boolean(m.is_read),
      createdAt: m.created_at,
    })),
    analytics: {
      totalViews,
      views7d,
      uniqueVisitors30d,
      certPreviews,
      certDownloads,
      projectClicks,
      unreadMessages,
      totalMessages: messages.length,
      dailyViews: dailyRows,
    },
  });
});

// ─── Profile, Portrait & Settings ───────────────────────────────────────────
adminRouter.put('/profile', (req, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
    return;
  }
  const d = parsed.data;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE site_settings SET
       hero_label = ?, hero_headline = ?, owner_name = ?, full_name = ?,
       supporting_text = ?, tagline = ?, location_short = ?, location_full = ?,
       about_eyebrow = ?, about_title = ?, about_paragraphs = ?, about_facts = ?,
       updated_at = ?
     WHERE id = 1`
  ).run(
    d.heroLabel,
    d.heroHeadline,
    d.ownerName,
    d.fullName,
    d.supportingText,
    d.tagline,
    d.locationShort,
    d.locationFull,
    d.aboutEyebrow,
    d.aboutTitle,
    JSON.stringify(d.aboutParagraphs),
    JSON.stringify(d.aboutFacts),
    now
  );
  res.json({ ok: true, updatedAt: now });
});

adminRouter.put('/contact-settings', (req, res) => {
  const parsed = contactSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid contact settings.' });
    return;
  }
  const d = parsed.data;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE site_settings SET
       contact_email = ?, contact_phone = ?, whatsapp_number = ?, location_full = ?, location_short = ?,
       linkedin_url = ?, github_url = ?, updated_at = ?
     WHERE id = 1`
  ).run(
    d.contactEmail,
    d.contactPhone,
    d.whatsappNumber,
    d.locationFull,
    d.locationShort,
    d.linkedinUrl,
    d.githubUrl,
    now
  );
  res.json({ ok: true, updatedAt: now });
});

adminRouter.put('/visibility', (req, res) => {
  const parsed = visibilitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid section visibility config.' });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(`UPDATE site_settings SET section_visibility = ?, updated_at = ? WHERE id = 1`).run(
    JSON.stringify(parsed.data),
    now
  );
  res.json({ ok: true, updatedAt: now });
});

adminRouter.post('/portrait', imageUpload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please select a PNG, JPG, or WebP portrait image.' });
    return;
  }
  try {
    const prev = db.prepare(`SELECT portrait_file_id FROM site_settings WHERE id = 1`).get() as {
      portrait_file_id: string | null;
    };
    const saved = saveVerifiedFile({
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      allowPdf: false,
      fileKindForImage: 'portrait',
    });
    db.prepare(`UPDATE site_settings SET portrait_file_id = ?, updated_at = ? WHERE id = 1`).run(
      saved.id,
      new Date().toISOString()
    );
    deleteStoredFileIfUnused(prev.portrait_file_id);
    res.status(201).json({ file: saved });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
  }
});

adminRouter.delete('/portrait', (_req, res) => {
  const prev = db.prepare(`SELECT portrait_file_id FROM site_settings WHERE id = 1`).get() as {
    portrait_file_id: string | null;
  };
  db.prepare(`UPDATE site_settings SET portrait_file_id = NULL, updated_at = ? WHERE id = 1`).run(
    new Date().toISOString()
  );
  deleteStoredFileIfUnused(prev.portrait_file_id);
  res.json({ ok: true });
});

// Generic verified uploads for project images and achievement certificates
adminRouter.post('/uploads/project-image', imageUpload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please choose an image file (PNG, JPG, or WebP).' });
    return;
  }
  try {
    const saved = saveVerifiedFile({
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      allowPdf: false,
      fileKindForImage: 'project_image',
    });
    res.status(201).json({ file: saved });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
  }
});

adminRouter.post('/uploads/certificate', certificateUpload.single('file'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please choose a certificate image (PNG, JPG, WebP) or PDF.' });
    return;
  }
  try {
    const saved = saveVerifiedFile({
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      allowPdf: true,
      fileKindForImage: 'certificate_image',
    });
    res.status(201).json({ file: saved });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
  }
});

// ─── Skills CRUD ────────────────────────────────────────────────────────────
adminRouter.post('/skills', (req, res) => {
  const parsed = skillSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill.' });
    return;
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const d = parsed.data;
  db.prepare(
    `INSERT INTO skills (id, name, category, description, sort_order, is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(id, d.name, d.category, d.description, d.sortOrder, d.isPublished ? 1 : 0, now, now);
  res.status(201).json({ id });
});

adminRouter.put('/skills/:id', (req, res) => {
  const id = String(req.params.id ?? '');
  const parsed = skillSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill.' });
    return;
  }
  const d = parsed.data;
  const result = db
    .prepare(
      `UPDATE skills SET name = ?, category = ?, description = ?, sort_order = ?, is_published = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(d.name, d.category, d.description, d.sortOrder, d.isPublished ? 1 : 0, new Date().toISOString(), id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Skill not found.' });
    return;
  }
  res.json({ ok: true });
});

adminRouter.delete('/skills/:id', (req, res) => {
  const id = String(req.params.id ?? '');
  const result = db.prepare(`DELETE FROM skills WHERE id = ?`).run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Skill not found.' });
    return;
  }
  res.json({ ok: true });
});

// ─── Education CRUD ─────────────────────────────────────────────────────────
adminRouter.post('/education', (req, res) => {
  const parsed = educationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid education entry.' });
    return;
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const d = parsed.data;
  db.prepare(
    `INSERT INTO education (id, degree, field, institution, period_or_status, score_label, score_value, details, sort_order, is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    d.degree,
    d.field,
    d.institution,
    d.periodOrStatus,
    d.scoreLabel,
    d.scoreValue,
    d.details,
    d.sortOrder,
    d.isPublished ? 1 : 0,
    now,
    now
  );
  res.status(201).json({ id });
});

adminRouter.put('/education/:id', (req, res) => {
  const id = String(req.params.id ?? '');
  const parsed = educationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid education entry.' });
    return;
  }
  const d = parsed.data;
  const result = db
    .prepare(
      `UPDATE education SET
         degree = ?, field = ?, institution = ?, period_or_status = ?, score_label = ?,
         score_value = ?, details = ?, sort_order = ?, is_published = ?, updated_at = ?
       WHERE id = ?`
    )
    .run(
      d.degree,
      d.field,
      d.institution,
      d.periodOrStatus,
      d.scoreLabel,
      d.scoreValue,
      d.details,
      d.sortOrder,
      d.isPublished ? 1 : 0,
      new Date().toISOString(),
      id
    );
  if (result.changes === 0) {
    res.status(404).json({ error: 'Education entry not found.' });
    return;
  }
  res.json({ ok: true });
});

adminRouter.delete('/education/:id', (req, res) => {
  const id = String(req.params.id ?? '');
  const result = db.prepare(`DELETE FROM education WHERE id = ?`).run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Education entry not found.' });
    return;
  }
  res.json({ ok: true });
});

// ─── Projects CRUD ──────────────────────────────────────────────────────────
adminRouter.post('/projects', (req, res) => {
  const parsed = projectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project data.' });
    return;
  }
  const d = parsed.data;
  const imageFileId = d.imageFileId || null;
  if (imageFileId) {
    const fileOk = db
      .prepare(`SELECT 1 FROM files WHERE id = ? AND kind = 'project_image'`)
      .get(imageFileId);
    if (!fileOk) {
      res.status(400).json({ error: 'Referenced project image does not exist.' });
      return;
    }
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO projects (id, title, description, tech_stack, image_file_id, github_url, live_url, status, sort_order, is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    d.title,
    d.description,
    JSON.stringify(d.techStack),
    imageFileId,
    d.githubUrl,
    d.liveUrl,
    d.status,
    d.sortOrder,
    d.isPublished ? 1 : 0,
    now,
    now
  );
  res.status(201).json({ id });
  void syncProjectToSupabase({
    id,
    title: d.title,
    description: d.description,
    techStack: d.techStack,
    githubUrl: d.githubUrl,
    liveUrl: d.liveUrl,
    status: d.status,
    sortOrder: d.sortOrder,
    isPublished: d.isPublished,
  });
});

adminRouter.put('/projects/:id', (req, res) => {
  const existing = db
    .prepare(`SELECT image_file_id FROM projects WHERE id = ?`)
    .get(req.params.id) as { image_file_id: string | null } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  const parsed = projectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project data.' });
    return;
  }
  const d = parsed.data;
  const imageFileId = d.imageFileId ?? null;
  if (imageFileId) {
    const fileOk = db
      .prepare(`SELECT 1 FROM files WHERE id = ? AND kind = 'project_image'`)
      .get(imageFileId);
    if (!fileOk) {
      res.status(400).json({ error: 'Referenced project image does not exist.' });
      return;
    }
  }
  db.prepare(
    `UPDATE projects SET
       title = ?, description = ?, tech_stack = ?, image_file_id = ?, github_url = ?,
       live_url = ?, status = ?, sort_order = ?, is_published = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    d.title,
    d.description,
    JSON.stringify(d.techStack),
    imageFileId,
    d.githubUrl,
    d.liveUrl,
    d.status,
    d.sortOrder,
    d.isPublished ? 1 : 0,
    new Date().toISOString(),
    req.params.id
  );
  if (existing.image_file_id && existing.image_file_id !== imageFileId) {
    deleteStoredFileIfUnused(existing.image_file_id);
  }
  res.json({ ok: true });
  void syncProjectToSupabase({
    id: String(req.params.id),
    title: d.title,
    description: d.description,
    techStack: d.techStack,
    githubUrl: d.githubUrl,
    liveUrl: d.liveUrl,
    status: d.status,
    sortOrder: d.sortOrder,
    isPublished: d.isPublished,
  });
});

adminRouter.delete('/projects/:id', (req, res) => {
  const existing = db
    .prepare(`SELECT image_file_id FROM projects WHERE id = ?`)
    .get(req.params.id) as { image_file_id: string | null } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  db.prepare(`DELETE FROM projects WHERE id = ?`).run(req.params.id);
  deleteStoredFileIfUnused(existing.image_file_id);
  logSecurityEvent({
    eventType: 'project_deleted',
    severity: 'warning',
    actorEmail: req.owner!.email,
    req,
    details: `Deleted project ${String(req.params.id)}`,
  });
  res.json({ ok: true });
  void deleteProjectFromSupabase(String(req.params.id));
});

// ─── Achievements & Certificates CRUD ───────────────────────────────────────
adminRouter.post('/achievements', (req, res) => {
  const parsed = achievementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid achievement data.' });
    return;
  }
  const d = parsed.data;
  const certFileId = d.certificateFileId || null;
  if (certFileId) {
    const fileOk = db
      .prepare(
        `SELECT 1 FROM files WHERE id = ? AND kind IN ('certificate_image', 'certificate_pdf')`
      )
      .get(certFileId);
    if (!fileOk) {
      res.status(400).json({ error: 'Referenced certificate file does not exist.' });
      return;
    }
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO achievements (
       id, title, description, achievement_date, organization, category,
       certificate_file_id, allow_download, verification_url, sort_order, is_published, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    d.title,
    d.description,
    d.achievementDate,
    d.organization,
    d.category,
    certFileId,
    d.allowDownload ? 1 : 0,
    d.verificationUrl,
    d.sortOrder,
    d.isPublished ? 1 : 0,
    now,
    now
  );
  res.status(201).json({ id });
});

adminRouter.put('/achievements/:id', (req, res) => {
  const existing = db
    .prepare(`SELECT certificate_file_id FROM achievements WHERE id = ?`)
    .get(req.params.id) as { certificate_file_id: string | null } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Achievement not found.' });
    return;
  }
  const parsed = achievementSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid achievement data.' });
    return;
  }
  const d = parsed.data;
  const certFileId = d.certificateFileId ?? null;
  if (certFileId) {
    const fileOk = db
      .prepare(
        `SELECT 1 FROM files WHERE id = ? AND kind IN ('certificate_image', 'certificate_pdf')`
      )
      .get(certFileId);
    if (!fileOk) {
      res.status(400).json({ error: 'Referenced certificate file does not exist.' });
      return;
    }
  }
  db.prepare(
    `UPDATE achievements SET
       title = ?, description = ?, achievement_date = ?, organization = ?, category = ?,
       certificate_file_id = ?, allow_download = ?, verification_url = ?, sort_order = ?,
       is_published = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    d.title,
    d.description,
    d.achievementDate,
    d.organization,
    d.category,
    certFileId,
    d.allowDownload ? 1 : 0,
    d.verificationUrl,
    d.sortOrder,
    d.isPublished ? 1 : 0,
    new Date().toISOString(),
    req.params.id
  );
  if (existing.certificate_file_id && existing.certificate_file_id !== certFileId) {
    deleteStoredFileIfUnused(existing.certificate_file_id);
  }
  res.json({ ok: true });
});

adminRouter.delete('/achievements/:id', (req, res) => {
  const existing = db
    .prepare(`SELECT certificate_file_id FROM achievements WHERE id = ?`)
    .get(req.params.id) as { certificate_file_id: string | null } | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Achievement not found.' });
    return;
  }
  db.prepare(`DELETE FROM achievements WHERE id = ?`).run(req.params.id);
  deleteStoredFileIfUnused(existing.certificate_file_id);
  logSecurityEvent({
    eventType: 'achievement_deleted',
    severity: 'warning',
    actorEmail: req.owner!.email,
    req,
    details: `Deleted achievement ${String(req.params.id)}`,
  });
  res.json({ ok: true });
});

// ─── Messages Inbox ─────────────────────────────────────────────────────────
adminRouter.patch('/messages/:id/read', (req, res) => {
  const id = String(req.params.id ?? '');
  const isRead = req.body?.isRead ? 1 : 0;
  const result = db
    .prepare(`UPDATE contact_messages SET is_read = ? WHERE id = ?`)
    .run(isRead, id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  res.json({ ok: true });
});

adminRouter.delete('/messages/:id', (req, res) => {
  const id = String(req.params.id ?? '');
  const result = db.prepare(`DELETE FROM contact_messages WHERE id = ?`).run(id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  res.json({ ok: true });
});
