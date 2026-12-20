import crypto from 'node:crypto';
import { Router } from 'express';
import { attachOwnerIfPresent, sha256Hex, verifyCsrf } from '../auth.js';
import { coerceVisibility, getOrCreateSiteSettings } from '../db.js';
import { createRateLimiter } from '../rateLimit.js';
import { analyticsEventSchema, contactSubmissionSchema } from '../schemas.js';
import { logSecurityEvent } from '../security.js';
import { getSupabaseAdmin, requireSupabase, verifySupabaseConnection } from '../supabase.js';
import { downloadStoredFileBuffer } from '../uploads.js';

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

publicRouter.get('/portfolio', async (_req, res, next) => {
  try {
    const sb = requireSupabase();
    const settings = await getOrCreateSiteSettings();
    const visibility = coerceVisibility(settings.section_visibility);

    const [skillsRes, educationRes, projectsRes, achRes] = await Promise.all([
      visibility.skills
        ? sb
            .from('skills')
            .select('id, name, category, description, sort_order')
            .eq('is_published', true)
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      visibility.education
        ? sb
            .from('education')
            .select('id, degree, field, institution, period_or_status, score_label, score_value, details, sort_order')
            .eq('is_published', true)
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: true })
        : Promise.resolve({ data: [], error: null }),
      visibility.projects
        ? sb
            .from('projects')
            .select('id, title, description, tech_stack, image_file_id, github_url, live_url, status, sort_order, created_at')
            .eq('is_published', true)
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [], error: null }),
      visibility.achievements
        ? sb
            .from('achievements')
            .select(
              'id, title, description, achievement_date, organization, category, certificate_file_id, allow_download, verification_url, sort_order, created_at, files:certificate_file_id(mime_type, original_name, byte_size)'
            )
            .eq('is_published', true)
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (skillsRes.error) throw new Error(skillsRes.error.message);
    if (educationRes.error) throw new Error(educationRes.error.message);
    if (projectsRes.error) throw new Error(projectsRes.error.message);
    if (achRes.error) throw new Error(achRes.error.message);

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
        sectionVisibility: visibility,
        updatedAt: settings.updated_at,
      },
      skills: (skillsRes.data || []).map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        description: s.description || '',
        sortOrder: s.sort_order ?? 0,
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
      })),
      projects: (projectsRes.data || []).map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        techStack: Array.isArray(p.tech_stack) ? p.tech_stack : [],
        imageUrl: p.image_file_id ? `/api/files/${p.image_file_id}` : null,
        githubUrl: p.github_url || '',
        liveUrl: p.live_url || '',
        status: p.status,
        sortOrder: p.sort_order ?? 0,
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
          createdAt: a.created_at,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

// Public health details (does NOT expose secrets)
publicRouter.get('/health/db', async (_req, res) => {
  const result = await verifySupabaseConnection();
  res.status(result.ok ? 200 : 503).json(result);
});

// Controlled file streaming from private Supabase Storage bucket
publicRouter.get('/files/:id', attachOwnerIfPresent, async (req, res, next) => {
  try {
    const fileId = String(req.params.id ?? '');
    if (!/^[0-9a-f-]{36}$/i.test(fileId)) {
      res.status(400).json({ error: 'Invalid file identifier.' });
      return;
    }

    const sb = requireSupabase();
    const { data: fileRow, error: fileErr } = await sb
      .from('files')
      .select('id, stored_name, original_name, mime_type, byte_size, kind')
      .eq('id', fileId)
      .maybeSingle();

    if (fileErr) throw new Error(fileErr.message);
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
        const { data: match } = await sb
          .from('site_settings')
          .select('id')
          .eq('id', 1)
          .eq('portrait_file_id', fileId)
          .maybeSingle();
        canView = Boolean(match);
        canDownload = false;
      } else if (fileRow.kind === 'project_image') {
        const { data: match } = await sb
          .from('projects')
          .select('id')
          .eq('image_file_id', fileId)
          .eq('is_published', true)
          .limit(1);
        canView = Boolean(match && match.length > 0);
        canDownload = false;
      } else if (fileRow.kind === 'certificate_image' || fileRow.kind === 'certificate_pdf') {
        const { data: ach } = await sb
          .from('achievements')
          .select('id, allow_download')
          .eq('certificate_file_id', fileId)
          .eq('is_published', true)
          .limit(1)
          .maybeSingle();

        if (ach) {
          canView = true;
          canDownload = Boolean(ach.allow_download);
          if (wantsDownload && canDownload) {
            void Promise.resolve(
              sb.from('analytics_events').insert({
                event_type: 'certificate_download',
                target_id: ach.id,
                path: '/',
                referrer: '',
                visitor_hash: sha256Hex(String(req.ip || '') + new Date().toISOString().slice(0, 10)),
                created_at: new Date().toISOString(),
              })
            ).catch(() => {});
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

    const buffer = await downloadStoredFileBuffer(fileRow.stored_name);

    res.setHeader('Content-Type', fileRow.mime_type);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', canDownload ? 'public, max-age=300' : 'private, no-store');

    const safeDownloadName = String(fileRow.original_name || 'file').replace(/["\\\r\n]/g, '_');
    res.setHeader(
      'Content-Disposition',
      `${wantsDownload ? 'attachment' : 'inline'}; filename="${safeDownloadName}"`
    );

    if (fileRow.mime_type === 'application/pdf') {
      res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    }

    res.send(buffer);
  } catch (err) {
    next(err);
  }
});

// Visitor contact form submission -> saved to Supabase contact_messages
publicRouter.post('/contact', contactLimiter, verifyCsrf, async (req, res, next) => {
  try {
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
    if (elapsedMs < 1500 || elapsedMs > 1000 * 60 * 60 * 24) {
      res.status(400).json({ error: 'Please wait a moment before submitting your message.' });
      return;
    }

    const sb = requireSupabase();
    const id = crypto.randomUUID();
    const ipHash = sha256Hex(String(req.ip || 'unknown'));
    const now = new Date().toISOString();

    const { error } = await sb.from('contact_messages').insert({
      id,
      name,
      email,
      subject,
      message,
      is_read: false,
      ip_hash: ipHash,
      created_at: now,
    });

    if (error) throw new Error(error.message);

    void Promise.resolve(
      sb.from('analytics_events').insert({
        event_type: 'contact_submit',
        target_id: id,
        path: '/#contact',
        referrer: '',
        visitor_hash: sha256Hex(ipHash + now.slice(0, 10)),
        created_at: now,
      })
    ).catch(() => {});

    res.status(201).json({
      ok: true,
      message: 'Thank you for reaching out. Your message has been received.',
    });
  } catch (err) {
    next(err);
  }
});

// Lightweight, privacy-respecting analytics event endpoint
publicRouter.post('/analytics', analyticsLimiter, verifyCsrf, (req, res) => {
  const parsed = analyticsEventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid event payload.' });
    return;
  }
  const sb = getSupabaseAdmin();
  if (!sb) {
    res.status(204).end();
    return;
  }

  const now = new Date().toISOString();
  const day = now.slice(0, 10);
  const visitorHash = sha256Hex(`${req.ip || 'unknown'}:${req.headers['user-agent'] || ''}:${day}`);
  const referrer = String(req.headers.referer || '').slice(0, 200);

  void Promise.resolve(
    sb.from('analytics_events').insert({
      event_type: parsed.data.eventType,
      target_id: parsed.data.targetId,
      path: parsed.data.path,
      referrer,
      visitor_hash: visitorHash,
      created_at: now,
    })
  ).catch(() => {});

  res.status(204).end();
});
