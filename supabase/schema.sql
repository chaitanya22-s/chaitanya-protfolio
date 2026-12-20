-- ============================================================================
-- Royal Midnight Luxury Portfolio — Full Supabase PostgreSQL Schema
-- Run this once in: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Security Model:
--   * Row Level Security (RLS) is ENABLED on every table.
--   * Public/anon visitors can read ONLY published portfolio content.
--   * All admin writes, auth sessions, uploads metadata, audit logs,
--     and contact messages are accessed EXCLUSIVELY by the Express backend
--     using the server-only SUPABASE_SECRET_KEY (service role).
--   * Zero personal details are hardcoded here. Fill them in via /admin.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Storage Bucket (Private — streamed through controlled /api/files/:id)
INSERT INTO storage.buckets (id, name, public)
VALUES ('portfolio-media', 'portfolio-media', false)
ON CONFLICT (id) DO NOTHING;

-- 2. Files Metadata
CREATE TABLE IF NOT EXISTS public.files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stored_name TEXT UNIQUE NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('portrait', 'project_image', 'certificate_image', 'certificate_pdf')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Site Settings (single row id = 1, neutral empty defaults — no hardcoded personal data)
CREATE TABLE IF NOT EXISTS public.site_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  hero_label TEXT NOT NULL DEFAULT 'PORTFOLIO / 2026',
  hero_headline TEXT NOT NULL DEFAULT 'PORTFOLIO',
  owner_name TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL DEFAULT '',
  supporting_text TEXT NOT NULL DEFAULT '',
  tagline TEXT NOT NULL DEFAULT '',
  location_short TEXT NOT NULL DEFAULT '',
  location_full TEXT NOT NULL DEFAULT '',
  portrait_file_id UUID REFERENCES public.files(id) ON DELETE SET NULL,
  about_eyebrow TEXT NOT NULL DEFAULT 'ABOUT ME',
  about_title TEXT NOT NULL DEFAULT '',
  about_paragraphs JSONB NOT NULL DEFAULT '[]'::jsonb,
  about_facts JSONB NOT NULL DEFAULT '[]'::jsonb,
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL DEFAULT '',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  linkedin_url TEXT NOT NULL DEFAULT '',
  github_url TEXT NOT NULL DEFAULT '',
  section_visibility JSONB NOT NULL DEFAULT '{"about":true,"skills":true,"education":true,"projects":true,"achievements":true,"contact":true}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.site_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 4. Owner Accounts (never readable by anon/public)
CREATE TABLE IF NOT EXISTS public.owners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  totp_secret TEXT,
  totp_enabled BOOLEAN NOT NULL DEFAULT false,
  recovery_codes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  failed_login_count INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Server-Side Sessions
CREATE TABLE IF NOT EXISTS public.sessions (
  id TEXT PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES public.owners(id) ON DELETE CASCADE,
  user_agent TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_owner ON public.sessions(owner_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON public.sessions(expires_at);

-- 6. Password Resets
CREATE TABLE IF NOT EXISTS public.password_resets (
  id TEXT PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES public.owners(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Security Audit Logs
CREATE TABLE IF NOT EXISTS public.security_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  actor_email TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_created ON public.security_audit_logs(created_at DESC);

-- 8. Skills
CREATE TABLE IF NOT EXISTS public.skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Programming', 'Data and Productivity', 'Other', 'Soft Skills')),
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Education Timeline
CREATE TABLE IF NOT EXISTS public.education (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  degree TEXT NOT NULL,
  field TEXT NOT NULL DEFAULT '',
  institution TEXT NOT NULL,
  period_or_status TEXT NOT NULL,
  score_label TEXT NOT NULL DEFAULT '',
  score_value TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 10. Projects
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  tech_stack JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_file_id UUID REFERENCES public.files(id) ON DELETE SET NULL,
  github_url TEXT NOT NULL DEFAULT '',
  live_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'In Progress' CHECK (status IN ('Planned', 'In Progress', 'Completed')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 11. Achievements & Certificates
CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  achievement_date TEXT NOT NULL,
  organization TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Academic Achievements',
    'Technical Achievements',
    'Hackathons',
    'Competitions',
    'Certifications',
    'Workshops',
    'Personal Milestones'
  )),
  certificate_file_id UUID REFERENCES public.files(id) ON DELETE SET NULL,
  allow_download BOOLEAN NOT NULL DEFAULT false,
  verification_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 12. Contact Messages
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  ip_hash TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 13. Privacy-Respecting Analytics Events
CREATE TABLE IF NOT EXISTS public.analytics_events (
  id BIGSERIAL PRIMARY KEY,
  event_type TEXT NOT NULL,
  target_id TEXT NOT NULL DEFAULT '',
  path TEXT NOT NULL DEFAULT '/',
  referrer TEXT NOT NULL DEFAULT '',
  visitor_hash TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_analytics_type_created ON public.analytics_events(event_type, created_at);

-- ============================================================================
-- Enable Row Level Security (RLS) on ALL tables
-- ============================================================================
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.password_resets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.education ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;

-- Public read-only policies (strictly published portfolio content)
DROP POLICY IF EXISTS "Public can read site settings" ON public.site_settings;
CREATE POLICY "Public can read site settings"
  ON public.site_settings FOR SELECT
  USING (id = 1);

DROP POLICY IF EXISTS "Public can read published skills" ON public.skills;
CREATE POLICY "Public can read published skills"
  ON public.skills FOR SELECT
  USING (is_published = true);

DROP POLICY IF EXISTS "Public can read published education" ON public.education;
CREATE POLICY "Public can read published education"
  ON public.education FOR SELECT
  USING (is_published = true);

DROP POLICY IF EXISTS "Public can read published projects" ON public.projects;
CREATE POLICY "Public can read published projects"
  ON public.projects FOR SELECT
  USING (is_published = true);

DROP POLICY IF EXISTS "Public can read published achievements" ON public.achievements;
CREATE POLICY "Public can read published achievements"
  ON public.achievements FOR SELECT
  USING (is_published = true);

-- Zero public policies on: owners, sessions, password_resets,
-- security_audit_logs, files, contact_messages, analytics_events.
-- Only the Express backend using SUPABASE_SECRET_KEY can access them.
