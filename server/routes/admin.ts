import crypto from 'node:crypto';
import { Router } from 'express';
import { requireOwner, verifyCsrf } from '../auth.js';
import { coerceVisibility, getOrCreateSiteSettings } from '../db.js';
import {
  achievementSchema,
  contactSettingsSchema,
  educationSchema,
  profileUpdateSchema,
  projectSchema,
  skillSchema,
  visibilitySchema,
} from '../schemas.js';
import { logSecurityEvent } from '../security.js';
import {
  getSupabaseConfigStatus,
  requireSupabase,
  verifySupabaseConnection,
} from '../supabase.js';
import {
  certificateUpload,
  deleteStoredFileIfUnused,
  imageUpload,
  saveVerifiedFile,
} from '../uploads.js';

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

// ─── Backend / Supabase Status (never exposes secret keys) ─────────────────
adminRouter.get('/supabase-status', async (_req, res) => {
  const status = getSupabaseConfigStatus();
  const verification = await verifySupabaseConnection();
  res.json({ ...status, verification });
});

// ─── Security Audit Logs (owner only) ───────────────────────────────────────
adminRouter.get('/audit-logs', async (_req, res, next) => {
  try {
    const sb = requireSupabase();
    const { data: rows, error } = await sb
      .from('security_audit_logs')
      .select('id, event_type, severity, actor_email, ip_address, user_agent, details, created_at')
      .order('id', { ascending: false })
      .limit(60);

    if (error) throw new Error(error.message);

    res.json({
      logs: (rows || []).map((r) => ({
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
  } catch (err) {
    next(err);
  }
});

// ─── Full Dashboard Snapshot ────────────────────────────────────────────────
adminRouter.get('/overview', async (_req, res, next) => {
  try {
    const sb = requireSupabase();
    const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [
      settings,
      skillsRes,
      educationRes,
      projectsRes,
      achRes,
      msgRes,
      totalViewsRes,
      views7dRes,
      unique30dRes,
      certPreviewsRes,
      certDownloadsRes,
      projectClicksRes,
      unreadRes,
    ] = await Promise.all([
      getOrCreateSiteSettings(),
      sb.from('skills').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }),
      sb.from('education').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }),
      sb.from('projects').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false }),
      sb
        .from('achievements')
        .select('*, files:certificate_file_id(mime_type, original_name, byte_size)')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false }),
      sb.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(100),
      sb.from('analytics_events').select('id', { head: true, count: 'exact' }).eq('event_type', 'page_view'),
      sb.from('analytics_events').select('created_at').eq('event_type', 'page_view').gte('created_at', since7d),
      sb.from('analytics_events').select('visitor_hash').eq('event_type', 'page_view').gte('created_at', since30d),
      sb.from('analytics_events').select('id', { head: true, count: 'exact' }).eq('event_type', 'certificate_preview'),
      sb.from('analytics_events').select('id', { head: true, count: 'exact' }).eq('event_type', 'certificate_download'),
      sb.from('analytics_events').select('id', { head: true, count: 'exact' }).eq('event_type', 'project_click'),
      sb.from('contact_messages').select('id', { head: true, count: 'exact' }).eq('is_read', false),
    ]);

    if (skillsRes.error) throw new Error(skillsRes.error.message);
    if (educationRes.error) throw new Error(educationRes.error.message);
    if (projectsRes.error) throw new Error(projectsRes.error.message);
    if (achRes.error) throw new Error(achRes.error.message);
    if (msgRes.error) throw new Error(msgRes.error.message);

    // Aggregate daily views (last 7 days)
    const dailyMap = new Map<string, number>();
    for (const ev of views7dRes.data || []) {
      const day = String(ev.created_at).slice(0, 10);
      dailyMap.set(day, (dailyMap.get(day) || 0) + 1);
    }
    const dailyViews = Array.from(dailyMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, count]) => ({ day, count }));

    const uniqueVisitors30d = new Set((unique30dRes.data || []).map((r) => r.visitor_hash)).size;
    const messages = msgRes.data || [];

    res.json({
      profile: {
        heroLabel: settings.hero_label || 'PORTFOLIO / 2026',
        heroHeadline: settings.hero_headline || 'PORTFOLIO',
        ownerName: settings.owner_name || '',
        fullName: settings.full_name || '',
        supportingText: settings.supporting_text || '',
        tagline: settings.tagline || '',
        locationShort: settings.location_short || '',
        locationFull: settings.location_full || '',
        portraitFileId: settings.portrait_file_id,
        portraitUrl: settings.portrait_file_id ? `/api/files/${settings.portrait_file_id}` : null,
        aboutEyebrow: settings.about_eyebrow || 'ABOUT ME',
        aboutTitle: settings.about_title || '',
        aboutParagraphs: Array.isArray(settings.about_paragraphs) ? settings.about_paragraphs : [],
        aboutFacts: Array.isArray(settings.about_facts) ? settings.about_facts : [],
        contactEmail: settings.contact_email || '',
        contactPhone: settings.contact_phone || '',
        whatsappNumber: settings.whatsapp_number || '',
        linkedinUrl: settings.linkedin_url || '',
        githubUrl: settings.github_url || '',
        sectionVisibility: coerceVisibility(settings.section_visibility),
        updatedAt: settings.updated_at,
      },
      skills: (skillsRes.data || []).map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        description: s.description || '',
        sortOrder: s.sort_order ?? 0,
        isPublished: Boolean(s.is_published),
      })),
      education: (educationRes.data || []).map((e) => ({
        id: e.id,
        degree: e.degree,
        field: e.field || '',
        institution: e.institution,
        periodOrStatus: e.period_or_status,
        scoreLabel: e.score_label || '',
        scoreValue: e.score_value || '',
        details: e.details || '',
        sortOrder: e.sort_order ?? 0,
        isPublished: Boolean(e.is_published),
      })),
      projects: (projectsRes.data || []).map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        techStack: Array.isArray(p.tech_stack) ? p.tech_stack : [],
        imageFileId: p.image_file_id,
        imageUrl: p.image_file_id ? `/api/files/${p.image_file_id}` : null,
        githubUrl: p.github_url || '',
        liveUrl: p.live_url || '',
        status: p.status,
        sortOrder: p.sort_order ?? 0,
        isPublished: Boolean(p.is_published),
        createdAt: p.created_at,
      })),
      achievements: (achRes.data || []).map((a) => {
        const fileRel = a.files as
          | { mime_type?: string; original_name?: string; byte_size?: number }
          | Array<{ mime_type?: string; original_name?: string; byte_size?: number }>
          | null;
        const fileMeta = Array.isArray(fileRel) ? fileRel[0] : fileRel;
        return {
          id: a.id,
          title: a.title,
          description: a.description || '',
          achievementDate: a.achievement_date,
          organization: a.organization,
          category: a.category,
          certificateFileId: a.certificate_file_id,
          certificateUrl: a.certificate_file_id ? `/api/files/${a.certificate_file_id}` : null,
          certificateType:
            fileMeta?.mime_type === 'application/pdf'
              ? 'pdf'
              : a.certificate_file_id
              ? 'image'
              : 'none',
          certificateName: fileMeta?.original_name || null,
          certificateSize: fileMeta?.byte_size || null,
          allowDownload: Boolean(a.allow_download),
          verificationUrl: a.verification_url || '',
          sortOrder: a.sort_order ?? 0,
          isPublished: Boolean(a.is_published),
          createdAt: a.created_at,
        };
      }),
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
        totalViews: totalViewsRes.count ?? 0,
        views7d: (views7dRes.data || []).length,
        uniqueVisitors30d,
        certPreviews: certPreviewsRes.count ?? 0,
        certDownloads: certDownloadsRes.count ?? 0,
        projectClicks: projectClicksRes.count ?? 0,
        unreadMessages: unreadRes.count ?? 0,
        totalMessages: messages.length,
        dailyViews,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ─── Profile, Portrait & Settings ───────────────────────────────────────────
adminRouter.put('/profile', async (req, res, next) => {
  try {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data.' });
      return;
    }
    const sb = requireSupabase();
    await getOrCreateSiteSettings();
    const d = parsed.data;
    const now = new Date().toISOString();

    const { error } = await sb
      .from('site_settings')
      .update({
        hero_label: d.heroLabel,
        hero_headline: d.heroHeadline,
        owner_name: d.ownerName,
        full_name: d.fullName,
        supporting_text: d.supportingText,
        tagline: d.tagline,
        location_short: d.locationShort,
        location_full: d.locationFull,
        about_eyebrow: d.aboutEyebrow,
        about_title: d.aboutTitle,
        about_paragraphs: d.aboutParagraphs,
        about_facts: d.aboutFacts,
        updated_at: now,
      })
      .eq('id', 1);

    if (error) throw new Error(error.message);
    res.json({ ok: true, updatedAt: now });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/contact-settings', async (req, res, next) => {
  try {
    const parsed = contactSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid contact settings.' });
      return;
    }
    const sb = requireSupabase();
    await getOrCreateSiteSettings();
    const d = parsed.data;
    const now = new Date().toISOString();

    const { error } = await sb
      .from('site_settings')
      .update({
        contact_email: d.contactEmail,
        contact_phone: d.contactPhone,
        whatsapp_number: d.whatsappNumber,
        location_full: d.locationFull,
        location_short: d.locationShort,
        linkedin_url: d.linkedinUrl,
        github_url: d.githubUrl,
        updated_at: now,
      })
      .eq('id', 1);

    if (error) throw new Error(error.message);
    res.json({ ok: true, updatedAt: now });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/visibility', async (req, res, next) => {
  try {
    const parsed = visibilitySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid section visibility config.' });
      return;
    }
    const sb = requireSupabase();
    await getOrCreateSiteSettings();
    const now = new Date().toISOString();

    const { error } = await sb
      .from('site_settings')
      .update({ section_visibility: parsed.data, updated_at: now })
      .eq('id', 1);

    if (error) throw new Error(error.message);
    res.json({ ok: true, updatedAt: now });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/portrait', imageUpload.single('file'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please select a PNG, JPG, or WebP portrait image.' });
    return;
  }
  try {
    const sb = requireSupabase();
    const prev = await getOrCreateSiteSettings();
    const saved = await saveVerifiedFile({
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      allowPdf: false,
      fileKindForImage: 'portrait',
    });

    const { error } = await sb
      .from('site_settings')
      .update({ portrait_file_id: saved.id, updated_at: new Date().toISOString() })
      .eq('id', 1);

    if (error) throw new Error(error.message);
    await deleteStoredFileIfUnused(prev.portrait_file_id);
    res.status(201).json({ file: saved });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed.' });
  }
});

adminRouter.delete('/portrait', async (_req, res, next) => {
  try {
    const sb = requireSupabase();
    const prev = await getOrCreateSiteSettings();
    const { error } = await sb
      .from('site_settings')
      .update({ portrait_file_id: null, updated_at: new Date().toISOString() })
      .eq('id', 1);

    if (error) throw new Error(error.message);
    await deleteStoredFileIfUnused(prev.portrait_file_id);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/uploads/project-image', imageUpload.single('file'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please choose an image file (PNG, JPG, or WebP).' });
    return;
  }
  try {
    const saved = await saveVerifiedFile({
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

adminRouter.post('/uploads/certificate', certificateUpload.single('file'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Please choose a certificate image (PNG, JPG, WebP) or PDF.' });
    return;
  }
  try {
    const saved = await saveVerifiedFile({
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
adminRouter.post('/skills', async (req, res, next) => {
  try {
    const parsed = skillSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill.' });
      return;
    }
    const sb = requireSupabase();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const d = parsed.data;
    const { error } = await sb.from('skills').insert({
      id,
      name: d.name,
      category: d.category,
      description: d.description,
      sort_order: d.sortOrder,
      is_published: d.isPublished,
      created_at: now,
      updated_at: now,
    });
    if (error) throw new Error(error.message);
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/skills/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    const parsed = skillSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill.' });
      return;
    }
    const sb = requireSupabase();
    const d = parsed.data;
    const { data, error } = await sb
      .from('skills')
      .update({
        name: d.name,
        category: d.category,
        description: d.description,
        sort_order: d.sortOrder,
        is_published: d.isPublished,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('id');

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      res.status(404).json({ error: 'Skill not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/skills/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    const sb = requireSupabase();
    const { data, error } = await sb.from('skills').delete().eq('id', id).select('id');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      res.status(404).json({ error: 'Skill not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ─── Education CRUD ─────────────────────────────────────────────────────────
adminRouter.post('/education', async (req, res, next) => {
  try {
    const parsed = educationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid education entry.' });
      return;
    }
    const sb = requireSupabase();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const d = parsed.data;
    const { error } = await sb.from('education').insert({
      id,
      degree: d.degree,
      field: d.field,
      institution: d.institution,
      period_or_status: d.periodOrStatus,
      score_label: d.scoreLabel,
      score_value: d.scoreValue,
      details: d.details,
      sort_order: d.sortOrder,
      is_published: d.isPublished,
      created_at: now,
      updated_at: now,
    });
    if (error) throw new Error(error.message);
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/education/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    const parsed = educationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid education entry.' });
      return;
    }
    const sb = requireSupabase();
    const d = parsed.data;
    const { data, error } = await sb
      .from('education')
      .update({
        degree: d.degree,
        field: d.field,
        institution: d.institution,
        period_or_status: d.periodOrStatus,
        score_label: d.scoreLabel,
        score_value: d.scoreValue,
        details: d.details,
        sort_order: d.sortOrder,
        is_published: d.isPublished,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('id');

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      res.status(404).json({ error: 'Education entry not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/education/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    const sb = requireSupabase();
    const { data, error } = await sb.from('education').delete().eq('id', id).select('id');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      res.status(404).json({ error: 'Education entry not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ─── Projects CRUD ──────────────────────────────────────────────────────────
adminRouter.post('/projects', async (req, res, next) => {
  try {
    const parsed = projectSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project data.' });
      return;
    }
    const sb = requireSupabase();
    const d = parsed.data;
    const imageFileId = d.imageFileId || null;
    if (imageFileId) {
      const { data: fileOk } = await sb
        .from('files')
        .select('id')
        .eq('id', imageFileId)
        .eq('kind', 'project_image')
        .maybeSingle();
      if (!fileOk) {
        res.status(400).json({ error: 'Referenced project image does not exist.' });
        return;
      }
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const { error } = await sb.from('projects').insert({
      id,
      title: d.title,
      description: d.description,
      tech_stack: d.techStack,
      image_file_id: imageFileId,
      github_url: d.githubUrl,
      live_url: d.liveUrl,
      status: d.status,
      sort_order: d.sortOrder,
      is_published: d.isPublished,
      created_at: now,
      updated_at: now,
    });
    if (error) throw new Error(error.message);
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/projects/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    const sb = requireSupabase();
    const { data: existing } = await sb
      .from('projects')
      .select('image_file_id')
      .eq('id', id)
      .maybeSingle();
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
      const { data: fileOk } = await sb
        .from('files')
        .select('id')
        .eq('id', imageFileId)
        .eq('kind', 'project_image')
        .maybeSingle();
      if (!fileOk) {
        res.status(400).json({ error: 'Referenced project image does not exist.' });
        return;
      }
    }
    const { error } = await sb
      .from('projects')
      .update({
        title: d.title,
        description: d.description,
        tech_stack: d.techStack,
        image_file_id: imageFileId,
        github_url: d.githubUrl,
        live_url: d.liveUrl,
        status: d.status,
        sort_order: d.sortOrder,
        is_published: d.isPublished,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) throw new Error(error.message);
    if (existing.image_file_id && existing.image_file_id !== imageFileId) {
      await deleteStoredFileIfUnused(existing.image_file_id);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/projects/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    const sb = requireSupabase();
    const { data: existing } = await sb
      .from('projects')
      .select('image_file_id')
      .eq('id', id)
      .maybeSingle();
    if (!existing) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const { error } = await sb.from('projects').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await deleteStoredFileIfUnused(existing.image_file_id);
    logSecurityEvent({
      eventType: 'project_deleted',
      severity: 'warning',
      actorEmail: req.owner!.email,
      req,
      details: `Deleted project ${id}`,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ─── Achievements & Certificates CRUD ───────────────────────────────────────
adminRouter.post('/achievements', async (req, res, next) => {
  try {
    const parsed = achievementSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid achievement data.' });
      return;
    }
    const sb = requireSupabase();
    const d = parsed.data;
    const certFileId = d.certificateFileId || null;
    if (certFileId) {
      const { data: fileOk } = await sb
        .from('files')
        .select('id')
        .eq('id', certFileId)
        .in('kind', ['certificate_image', 'certificate_pdf'])
        .maybeSingle();
      if (!fileOk) {
        res.status(400).json({ error: 'Referenced certificate file does not exist.' });
        return;
      }
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const { error } = await sb.from('achievements').insert({
      id,
      title: d.title,
      description: d.description,
      achievement_date: d.achievementDate,
      organization: d.organization,
      category: d.category,
      certificate_file_id: certFileId,
      allow_download: d.allowDownload,
      verification_url: d.verificationUrl,
      sort_order: d.sortOrder,
      is_published: d.isPublished,
      created_at: now,
      updated_at: now,
    });
    if (error) throw new Error(error.message);
    res.status(201).json({ id });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/achievements/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    const sb = requireSupabase();
    const { data: existing } = await sb
      .from('achievements')
      .select('certificate_file_id')
      .eq('id', id)
      .maybeSingle();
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
      const { data: fileOk } = await sb
        .from('files')
        .select('id')
        .eq('id', certFileId)
        .in('kind', ['certificate_image', 'certificate_pdf'])
        .maybeSingle();
      if (!fileOk) {
        res.status(400).json({ error: 'Referenced certificate file does not exist.' });
        return;
      }
    }
    const { error } = await sb
      .from('achievements')
      .update({
        title: d.title,
        description: d.description,
        achievement_date: d.achievementDate,
        organization: d.organization,
        category: d.category,
        certificate_file_id: certFileId,
        allow_download: d.allowDownload,
        verification_url: d.verificationUrl,
        sort_order: d.sortOrder,
        is_published: d.isPublished,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) throw new Error(error.message);
    if (existing.certificate_file_id && existing.certificate_file_id !== certFileId) {
      await deleteStoredFileIfUnused(existing.certificate_file_id);
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/achievements/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    const sb = requireSupabase();
    const { data: existing } = await sb
      .from('achievements')
      .select('certificate_file_id')
      .eq('id', id)
      .maybeSingle();
    if (!existing) {
      res.status(404).json({ error: 'Achievement not found.' });
      return;
    }
    const { error } = await sb.from('achievements').delete().eq('id', id);
    if (error) throw new Error(error.message);
    await deleteStoredFileIfUnused(existing.certificate_file_id);
    logSecurityEvent({
      eventType: 'achievement_deleted',
      severity: 'warning',
      actorEmail: req.owner!.email,
      req,
      details: `Deleted achievement ${id}`,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// ─── Messages Inbox ─────────────────────────────────────────────────────────
adminRouter.patch('/messages/:id/read', async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    const isRead = Boolean(req.body?.isRead);
    const sb = requireSupabase();
    const { data, error } = await sb
      .from('contact_messages')
      .update({ is_read: isRead })
      .eq('id', id)
      .select('id');

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.delete('/messages/:id', async (req, res, next) => {
  try {
    const id = String(req.params.id ?? '');
    const sb = requireSupabase();
    const { data, error } = await sb.from('contact_messages').delete().eq('id', id).select('id');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
