import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { UPLOADS_DIR } from '../config.js';
import { attachOwnerIfPresent, sha256Hex, verifyCsrf } from '../auth.js';
import { db } from '../db.js';
import { createRateLimiter } from '../rateLimit.js';
import { analyticsEventSchema, contactSubmissionSchema } from '../schemas.js';
import { syncMessageToSupabase } from '../supabase.js';
import { logSecurityEvent } from '../security.js';

export const publicRouter = Router();

const contactLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 6,
  message: 'Too many messages sent recently. Please try again in a few minutes.',
  keyPrefix: 'contact',
});

const analyticsLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Rate limit exceeded.',
  keyPrefix: 'analytics',
});

function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

publicRouter.get('/portfolio', (_req, res) => {
  const settings = db.prepare(`SELECT * FROM site_settings WHERE id = 1`).get() as
    | Record<string, unknown>
    | undefined;

  if (!settings) {
    res.status(500).json({ error: 'Portfolio settings not initialized.' });
    return;
  }

  const visibility = parseJson<Record<string, boolean>>(String(settings.section_visibility), {
    about: true,
    skills: true,
    education: true,
    projects: true,
    achievements: true,
    contact: true,
  });

  const portraitFileId = settings.portrait_file_id as string | null;

  const skills = visibility.skills
    ? (db
        .prepare(
          `SELECT id, name, category, description, sort_order
           FROM skills WHERE is_published = 1
           ORDER BY sort_order ASC, created_at ASC`
        )
        .all() as Array<{
        id: string;
        name: string;
        category: string;
        description: string;
        sort_order: number;
      }>)
    : [];

  const education = visibility.education
    ? (db
        .prepare(
          `SELECT id, degree, field, institution, period_or_status, score_label, score_value, details, sort_order
           FROM education WHERE is_published = 1
           ORDER BY sort_order ASC, created_at ASC`
        )
        .all() as Array<{
        id: string;
        degree: string;
        field: string;
        institution: string;
        period_or_status: string;
        score_label: string;
        score_value: string;
        details: string;
        sort_order: number;
      }>)
    : [];

  const projectsRaw = visibility.projects
    ? (db
        .prepare(
          `SELECT id, title, description, tech_stack, image_file_id, github_url, live_url, status, sort_order, created_at
           FROM projects WHERE is_published = 1
           ORDER BY sort_order ASC, created_at DESC`
        )
        .all() as Array<{
        id: string;
        title: string;
        description: string;
        tech_stack: string;
        image_file_id: string | null;
        github_url: string;
        live_url: string;
        status: string;
        sort_order: number;
        created_at: string;
      }>)
    : [];

  const achievementsRaw = visibility.achievements
    ? (db
        .prepare(
          `SELECT a.id, a.title, a.description, a.achievement_date, a.organization, a.category,
                  a.certificate_file_id, a.allow_download, a.verification_url, a.sort_order, a.created_at,
                  f.mime_type as cert_mime_type, f.original_name as cert_original_name, f.byte_size as cert_byte_size
           FROM achievements a
           LEFT JOIN files f ON f.id = a.certificate_file_id
           WHERE a.is_published = 1
           ORDER BY a.sort_order ASC, a.created_at DESC`
        )
        .all() as Array<{
        id: string;
        title: string;
        description: string;
        achievement_date: string;
        organization: string;
        category: string;
        certificate_file_id: string | null;
        allow_download: number;
        verification_url: string;
        sort_order: number;
        created_at: string;
        cert_mime_type: string | null;
        cert_original_name: string | null;
        cert_byte_size: number | null;
      }>)
    : [];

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
      sectionVisibility: visibility,
      updatedAt: settings.updated_at,
    },
    skills: skills.map((s) => ({
      id: s.id,
      name: s.name,
      category: s.category,
      description: s.description,
      sortOrder: s.sort_order,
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
    })),
    projects: projectsRaw.map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      techStack: parseJson<string[]>(p.tech_stack, []),
      imageUrl: p.image_file_id ? `/api/files/${p.image_file_id}` : null,
      githubUrl: p.github_url,
      liveUrl: p.live_url,
      status: p.status,
      sortOrder: p.sort_order,
      createdAt: p.created_at,
    })),
    achievements: achievementsRaw.map((a) => ({
      id: a.id,
      title: a.title,
      description: a.description,
      achievementDate: a.achievement_date,
      organization: a.organization,
      category: a.category,
      certificateUrl: a.certificate_file_id ? `/api/files/${a.certificate_file_id}` : null,
      certificateType: a.cert_mime_type === 'application/pdf' ? 'pdf' : a.certificate_file_id ? 'image' : 'none',
      certificateName: a.cert_original_name,
      certificateSize: a.cert_byte_size,
      allowDownload: Boolean(a.allow_download),
      verificationUrl: a.verification_url,
      sortOrder: a.sort_order,
      createdAt: a.created_at,
    })),
  });
});

// Controlled file streaming with server-side ownership & download-permission enforcement
publicRouter.get('/files/:id', attachOwnerIfPresent, (req, res) => {
  const fileId = String(req.params.id ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) {
    res.status(400).json({ error: 'Invalid file identifier.' });
    return;
  }

  const fileRow = db
    .prepare(
      `SELECT id, stored_name, original_name, mime_type, byte_size, kind
       FROM files WHERE id = ?`
    )
    .get(fileId) as
    | {
        id: string;
        stored_name: string;
        original_name: string;
        mime_type: string;
        byte_size: number;
        kind: string;
      }
    | undefined;

  if (!fileRow) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }

  const isOwner = Boolean(req.owner);
  const wantsDownload = req.query.download === '1';

  let canView = isOwner;
  let canDownload = isOwner;

  if (!isOwner) {
    if (fileRow.kind === 'portrait') {
      const match = db
        .prepare(`SELECT 1 FROM site_settings WHERE id = 1 AND portrait_file_id = ?`)
        .get(fileId);
      canView = Boolean(match);
      canDownload = false;
    } else if (fileRow.kind === 'project_image') {
      const match = db
        .prepare(`SELECT 1 FROM projects WHERE image_file_id = ? AND is_published = 1`)
        .get(fileId);
      canView = Boolean(match);
      canDownload = false;
    } else if (fileRow.kind === 'certificate_image' || fileRow.kind === 'certificate_pdf') {
      const ach = db
        .prepare(
          `SELECT id, allow_download FROM achievements WHERE certificate_file_id = ? AND is_published = 1`
        )
        .get(fileId) as { id: string; allow_download: number } | undefined;
      if (ach) {
        canView = true;
        canDownload = Boolean(ach.allow_download);
        if (wantsDownload && canDownload) {
          db.prepare(
            `INSERT INTO analytics_events (event_type, target_id, path, referrer, visitor_hash, created_at)
             VALUES ('certificate_download', ?, '/', '', ?, ?)`
          ).run(
            ach.id,
            sha256Hex(String(req.ip || '') + new Date().toISOString().slice(0, 10)),
            new Date().toISOString()
          );
        }
      }
    }
  }

  if (!canView) {
    res.status(403).json({ error: 'You do not have permission to view this file.' });
    return;
  }

  if (wantsDownload && !canDownload) {
    res.status(403).json({ error: 'Public downloads are disabled for this certificate.' });
    return;
  }

  const safeStored = path.basename(fileRow.stored_name);
  const fullPath = path.join(UPLOADS_DIR, safeStored);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Stored file missing.' });
    return;
  }

  res.setHeader('Content-Type', fileRow.mime_type);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', canDownload ? 'public, max-age=300' : 'private, no-store');

  const safeDownloadName = fileRow.original_name.replace(/["\\\r\n]/g, '_');
  res.setHeader(
    'Content-Disposition',
    `${wantsDownload ? 'attachment' : 'inline'}; filename="${safeDownloadName}"`
  );

  // Allow same-origin iframe embedding for PDF preview modal
  if (fileRow.mime_type === 'application/pdf') {
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  }

  fs.createReadStream(fullPath).pipe(res);
});

// Visitor contact form submission with validation & spam protection
publicRouter.post('/contact', contactLimiter, verifyCsrf, (req, res) => {
  const parsed = contactSubmissionSchema.safeParse(req.body);
  if (!parsed.success) {
    if (req.body && typeof req.body.website === 'string' && req.body.website.length > 0) {
      logSecurityEvent({ eventType: 'contact_spam_honeypot', severity: 'info', req });
    }
    res.status(400).json({
      error: parsed.error.issues[0]?.message || 'Invalid contact form data.',
      issues: parsed.error.issues,
    });
    return;
  }

  const { name, email, subject, message, formStartedAt } = parsed.data;
  const elapsedMs = Date.now() - formStartedAt;
  // Basic bot timing check: require at least 1.5s elapsed since form rendered
  if (elapsedMs < 1500 || elapsedMs > 1000 * 60 * 60 * 24) {
    res.status(400).json({ error: 'Please wait a moment before submitting your message.' });
    return;
  }

  const id = crypto.randomUUID();
  const ipHash = sha256Hex(String(req.ip || 'unknown'));
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO contact_messages (id, name, email, subject, message, is_read, ip_hash, created_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(id, name, email, subject, message, ipHash, now);

  db.prepare(
    `INSERT INTO analytics_events (event_type, target_id, path, referrer, visitor_hash, created_at)
     VALUES ('contact_submit', ?, '/#contact', '', ?, ?)`
  ).run(id, sha256Hex(ipHash + now.slice(0, 10)), now);

  res.status(201).json({
    ok: true,
    message: 'Thank you for reaching out. Your message has been received.',
  });
  void syncMessageToSupabase({ id, name, email, subject, message, createdAt: now });
});

// Lightweight, privacy-respecting analytics event endpoint
publicRouter.post('/analytics', analyticsLimiter, verifyCsrf, (req, res) => {
  const parsed = analyticsEventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid event payload.' });
    return;
  }
  const now = new Date().toISOString();
  const day = now.slice(0, 10);
  const visitorHash = sha256Hex(`${req.ip || 'unknown'}:${req.headers['user-agent'] || ''}:${day}`);
  const referrer = String(req.headers.referer || '').slice(0, 200);

  db.prepare(
    `INSERT INTO analytics_events (event_type, target_id, path, referrer, visitor_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(parsed.data.eventType, parsed.data.targetId, parsed.data.path, referrer, visitorHash, now);

  res.status(204).end();
});
