-- Royal Midnight Luxury Portfolio — Supabase PostgreSQL Schema
-- Run this in your Supabase Dashboard -> SQL Editor.
-- Security Model:
--   * Row Level Security (RLS) is enabled on every table.
--   * Public/anon visitors can ONLY read published projects & achievements.
--   * All writes (insert/update/delete) and contact inbox reads are performed
--     exclusively by the authenticated Express backend using the server-only secret key.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  tech_stack JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT,
  github_url TEXT NOT NULL DEFAULT '',
  live_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'In Progress' CHECK (status IN ('Planned', 'In Progress', 'Completed')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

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
  certificate_url TEXT,
  allow_download BOOLEAN NOT NULL DEFAULT false,
  verification_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Public read-only policies (strictly published items only)
DROP POLICY IF EXISTS "Public can read published projects" ON public.projects;
CREATE POLICY "Public can read published projects"
  ON public.projects FOR SELECT
  USING (is_published = true);

DROP POLICY IF EXISTS "Public can read published achievements" ON public.achievements;
CREATE POLICY "Public can read published achievements"
  ON public.achievements FOR SELECT
  USING (is_published = true);

-- No anon SELECT/INSERT/UPDATE/DELETE on contact_messages.
-- Backend secret key handles owner-authorized mutations and inbox reads.
