import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Lightweight .env loader (no extra dependency required)
function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

export const ROOT_DIR = path.resolve(__dirname, '..');
loadEnvFile(path.join(ROOT_DIR, '.env'));
loadEnvFile(path.join(ROOT_DIR, '.env.local'));

export const NODE_ENV = process.env.NODE_ENV ?? 'development';
export const IS_PROD = NODE_ENV === 'production';
const parsedPort = Number(process.env.PORT ?? 3001);
export const PORT = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3001;
export const TRUST_PROXY = process.env.TRUST_PROXY === 'true';

export const DATA_DIR = path.resolve(process.env.DATA_DIR ?? path.join(ROOT_DIR, 'server', 'data'));
export const UPLOADS_DIR = path.resolve(process.env.UPLOADS_DIR ?? path.join(ROOT_DIR, 'server', 'uploads'));
export const DB_PATH = path.join(DATA_DIR, 'portfolio.db');
export const SETUP_TOKEN_FILE = path.join(DATA_DIR, '.setup-token');
export const DIST_DIR = path.join(ROOT_DIR, 'dist');

export const SESSION_COOKIE_NAME = 'sc_owner_session';
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days absolute max
export const SESSION_IDLE_TIMEOUT_MS = 1000 * 60 * 60 * 2; // 2 hours inactivity timeout
export const MAX_FAILED_LOGINS = 5;
export const ACCOUNT_LOCKOUT_MS = 1000 * 60 * 15; // 15 minutes
export const RESET_TOKEN_TTL_MS = 1000 * 60 * 15; // 15 minutes
export const COOKIE_SECURE =
  process.env.COOKIE_SECURE !== undefined ? process.env.COOKIE_SECURE === 'true' : IS_PROD;

const defaultOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
];

export const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
    : defaultOrigins)
);

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

export const RESET_EMAIL_WEBHOOK_URL = process.env.RESET_EMAIL_WEBHOOK_URL?.trim() || '';
export const ENV_SETUP_TOKEN = process.env.ADMIN_SETUP_TOKEN?.trim() || '';

// Strictly server-side Supabase credentials (never exposed to browser bundles!)
export const SUPABASE_URL = process.env.SUPABASE_URL?.trim() || '';
export const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY?.trim() || '';
export const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY?.trim() || '';

