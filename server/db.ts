import crypto from 'node:crypto';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { DATA_DIR, DB_PATH, UPLOADS_DIR } from './config.js';

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS owners (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL,
    totp_secret TEXT,
    totp_enabled INTEGER NOT NULL DEFAULT 0,
    recovery_codes_json TEXT NOT NULL DEFAULT '[]',
    failed_login_count INTEGER NOT NULL DEFAULT 0,
    locked_until TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS security_audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'info',
    actor_email TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    user_agent TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
    user_agent TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    owner_id TEXT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY,
    stored_name TEXT UNIQUE NOT NULL,
    original_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    byte_size INTEGER NOT NULL,
    kind TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    hero_label TEXT NOT NULL,
    hero_headline TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    full_name TEXT NOT NULL,
    supporting_text TEXT NOT NULL,
    tagline TEXT NOT NULL,
    location_short TEXT NOT NULL,
    location_full TEXT NOT NULL,
    portrait_file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
    about_eyebrow TEXT NOT NULL,
    about_title TEXT NOT NULL,
    about_paragraphs TEXT NOT NULL,
    about_facts TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    contact_phone TEXT NOT NULL,
    whatsapp_number TEXT NOT NULL DEFAULT '919440666983',
    linkedin_url TEXT NOT NULL DEFAULT '',
    github_url TEXT NOT NULL DEFAULT '',
    section_visibility TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS skills (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS education (
    id TEXT PRIMARY KEY,
    degree TEXT NOT NULL,
    field TEXT NOT NULL DEFAULT '',
    institution TEXT NOT NULL,
    period_or_status TEXT NOT NULL,
    score_label TEXT NOT NULL DEFAULT '',
    score_value TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    tech_stack TEXT NOT NULL DEFAULT '[]',
    image_file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
    github_url TEXT NOT NULL DEFAULT '',
    live_url TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'In Progress',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS achievements (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    achievement_date TEXT NOT NULL,
    organization TEXT NOT NULL,
    category TEXT NOT NULL,
    certificate_file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
    allow_download INTEGER NOT NULL DEFAULT 0,
    verification_url TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_published INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    ip_hash TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS analytics_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_type TEXT NOT NULL,
    target_id TEXT NOT NULL DEFAULT '',
    path TEXT NOT NULL DEFAULT '/',
    referrer TEXT NOT NULL DEFAULT '',
    visitor_hash TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_owner ON sessions(owner_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
  CREATE INDEX IF NOT EXISTS idx_analytics_type_created ON analytics_events(event_type, created_at);
  CREATE INDEX IF NOT EXISTS idx_audit_created ON security_audit_logs(created_at DESC);
`);

function ensureColumnMigrations() {
  const siteCols = db.prepare(`PRAGMA table_info(site_settings)`).all() as Array<{ name: string }>;
  const siteColNames = new Set(siteCols.map((c) => c.name));
  if (!siteColNames.has('whatsapp_number')) {
    db.exec(`ALTER TABLE site_settings ADD COLUMN whatsapp_number TEXT NOT NULL DEFAULT '919440666983'`);
  }

  const ownerCols = db.prepare(`PRAGMA table_info(owners)`).all() as Array<{ name: string }>;
  const ownerColNames = new Set(ownerCols.map((c) => c.name));
  if (!ownerColNames.has('totp_secret')) {
    db.exec(`ALTER TABLE owners ADD COLUMN totp_secret TEXT`);
  }
  if (!ownerColNames.has('totp_enabled')) {
    db.exec(`ALTER TABLE owners ADD COLUMN totp_enabled INTEGER NOT NULL DEFAULT 0`);
  }
  if (!ownerColNames.has('recovery_codes_json')) {
    db.exec(`ALTER TABLE owners ADD COLUMN recovery_codes_json TEXT NOT NULL DEFAULT '[]'`);
  }
  if (!ownerColNames.has('failed_login_count')) {
    db.exec(`ALTER TABLE owners ADD COLUMN failed_login_count INTEGER NOT NULL DEFAULT 0`);
  }
  if (!ownerColNames.has('locked_until')) {
    db.exec(`ALTER TABLE owners ADD COLUMN locked_until TEXT`);
  }
}

function seedIfNeeded() {
  ensureColumnMigrations();
  const now = new Date().toISOString();

  // Seed verified site settings only once
  const existingSettings = db.prepare(`SELECT id FROM site_settings WHERE id = 1`).get();
  if (!existingSettings) {
    const aboutParagraphs = [
      'I am Duddukuru Lakshmi Ramana Sai Chaitanya, a Second Year B.Tech student specializing in Computer Science and Engineering (Data Science) at Narasaraopet Engineering College, Andhra Pradesh. With a foundation in Python, C programming, and analytical tools like Microsoft Power BI and Excel, I am committed to building clarity from complexity.',
      'My academic journey is guided by structured problem-solving, curiosity for emerging technologies, and a steady dedication to turning foundational concepts into meaningful software solutions. I value teamwork, disciplined time management, and continuous learning as I prepare to grow into a thoughtful, impact-driven developer.',
    ];

    const aboutFacts = [
      { label: 'Full Name', value: 'Duddukuru Lakshmi Ramana Sai Chaitanya' },
      { label: 'Location', value: 'Narasaraopet, Andhra Pradesh' },
      { label: 'Degree', value: 'B.Tech — CSE (Data Science)' },
      { label: 'Institution', value: 'Narasaraopet Engineering College' },
      { label: 'Current Year', value: 'Second Year (Pursuing)' },
      { label: 'First-Year CGPA', value: '7.1' },
    ];

    const visibility = {
      about: true,
      skills: true,
      education: true,
      projects: true,
      achievements: true,
      contact: true,
    };

    db.prepare(
      `INSERT INTO site_settings (
        id, hero_label, hero_headline, owner_name, full_name, supporting_text,
        tagline, location_short, location_full, portrait_file_id,
        about_eyebrow, about_title, about_paragraphs, about_facts,
        contact_email, contact_phone, whatsapp_number, linkedin_url, github_url,
        section_visibility, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?)`
    ).run(
      1,
      'PORTFOLIO / 2026',
      'PORTFOLIO',
      'LAKSHMI RAMANA SAI CHAITANYA',
      'Duddukuru Lakshmi Ramana Sai Chaitanya',
      'Computer Science & Data Science Student | Technology Enthusiast | Aspiring Developer',
      'Curiosity into Code. Ideas into Impact.',
      'Based in Andhra Pradesh, India.',
      'Narasaraopet, Andhra Pradesh, India',
      'ABOUT ME',
      'Grounded in logic. Driven by curiosity.',
      JSON.stringify(aboutParagraphs),
      JSON.stringify(aboutFacts),
      'chaitanyasai084@gmail.com',
      '9440666983',
      '919440666983',
      JSON.stringify(visibility),
      now
    );
  }

  // Seed verified skills (no fabricated percentages or proficiency scores)
  const skillsCount = (db.prepare(`SELECT COUNT(*) as c FROM skills`).get() as { c: number }).c;
  if (skillsCount === 0) {
    const initialSkills = [
      // Programming
      { name: 'Python', category: 'Programming', description: 'Scripting, foundational data exploration, and algorithmic thinking.' },
      { name: 'C', category: 'Programming', description: 'Core programming fundamentals, structured logic, and memory awareness.' },
      // Data and Productivity
      { name: 'Microsoft Power BI', category: 'Data and Productivity', description: 'Interactive reporting, dashboards, and visual data storytelling.' },
      { name: 'Microsoft Excel', category: 'Data and Productivity', description: 'Structured spreadsheets, formulas, organization, and data analysis.' },
      { name: 'Microsoft PowerPoint', category: 'Data and Productivity', description: 'Clear visual communication and executive-ready presentations.' },
      { name: 'Microsoft Word', category: 'Data and Productivity', description: 'Clean technical documentation, reports, and formatted writing.' },
      // Other
      { name: 'Basic Computer Applications', category: 'Other', description: 'Practical fluency across everyday digital tools and workflows.' },
      // Soft Skills
      { name: 'Problem Solving', category: 'Soft Skills', description: 'Approaching challenges methodically with patience and clarity.' },
      { name: 'Quick Learner', category: 'Soft Skills', description: 'Eager to absorb new concepts, tools, and engineering practices.' },
      { name: 'Communication Skills', category: 'Soft Skills', description: 'Articulating ideas thoughtfully across teams and discussions.' },
      { name: 'Teamwork', category: 'Soft Skills', description: 'Collaborating constructively toward shared academic and technical goals.' },
      { name: 'Time Management', category: 'Soft Skills', description: 'Balancing coursework, learning, and personal growth responsibly.' },
      { name: 'Positive Attitude', category: 'Soft Skills', description: 'Maintaining composure, optimism, and resilience under pressure.' },
    ];

    const stmt = db.prepare(
      `INSERT INTO skills (id, name, category, description, sort_order, is_published, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
    );
    initialSkills.forEach((s, i) => {
      stmt.run(crypto.randomUUID(), s.name, s.category, s.description, i, now, now);
    });
  }

  // Seed verified education timeline
  const eduCount = (db.prepare(`SELECT COUNT(*) as c FROM education`).get() as { c: number }).c;
  if (eduCount === 0) {
    const initialEducation = [
      {
        degree: 'B.Tech',
        field: 'Computer Science and Engineering (Data Science)',
        institution: 'Narasaraopet Engineering College',
        period_or_status: 'Second Year — Pursuing',
        score_label: 'First Year CGPA',
        score_value: '7.1',
        details: 'Building strong foundations in programming, data science concepts, analytical thinking, and computer engineering.',
      },
      {
        degree: 'Intermediate',
        field: 'Higher Secondary Education',
        institution: 'Sri Chaitanya Junior College',
        period_or_status: 'Completed',
        score_label: 'Percentage',
        score_value: '67.1%',
        details: 'Completed higher secondary studies with focus on core analytical and scientific fundamentals.',
      },
      {
        degree: 'SSC',
        field: 'Secondary School Certificate',
        institution: 'Rainbow Vidya Niketan',
        period_or_status: 'Completed',
        score_label: 'Percentage',
        score_value: '80%',
        details: 'Established consistent academic discipline and strong foundational knowledge.',
      },
    ];

    const stmt = db.prepare(
      `INSERT INTO education (
        id, degree, field, institution, period_or_status, score_label, score_value, details,
        sort_order, is_published, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
    );
    initialEducation.forEach((e, i) => {
      stmt.run(
        crypto.randomUUID(),
        e.degree,
        e.field,
        e.institution,
        e.period_or_status,
        e.score_label,
        e.score_value,
        e.details,
        i,
        now,
        now
      );
    });
  }

  // Intentionally leave `projects` and `achievements` EMPTY — never seed fabricated items.
}

seedIfNeeded();
