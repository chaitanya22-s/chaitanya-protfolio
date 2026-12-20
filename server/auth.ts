import crypto from 'node:crypto';
import fs from 'node:fs';
import type { Request, Response, NextFunction } from 'express';
import {
  ALLOWED_ORIGINS,
  COOKIE_SECURE,
  DATA_DIR,
  ENV_SETUP_TOKEN,
  IS_PROD,
  SESSION_COOKIE_NAME,
  SESSION_IDLE_TIMEOUT_MS,
  SESSION_TTL_MS,
  SETUP_TOKEN_FILE,
} from './config.js';
import { getSupabaseAdmin, requireSupabase } from './supabase.js';

export interface AuthenticatedOwner {
  id: string;
  email: string;
  displayName: string;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      owner?: AuthenticatedOwner;
    }
  }
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

// Memory-hard scrypt password hashing with per-user random 16-byte salt
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt:${salt}:${derived.toString('hex')}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexKey] = parts;
  if (!salt || !hexKey) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
    const stored = Buffer.from(hexKey, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

// Dummy hash used to equalize CPU timing when an unknown email is attempted
const DUMMY_PASSWORD_HASH = hashPassword(crypto.randomBytes(24).toString('hex'));

export function verifyPasswordTimingSafe(password: string, storedHash: string | null): boolean {
  if (!storedHash) {
    verifyPassword(password, DUMMY_PASSWORD_HASH);
    return false;
  }
  return verifyPassword(password, storedHash);
}

// Bootstrap one-time setup token (active strictly while zero owner accounts exist)
let activeSetupTokenHash: string | null = null;

export async function hasOwnerAccount(): Promise<boolean> {
  const sb = requireSupabase();
  const { count, error } = await sb.from('owners').select('id', { head: true, count: 'exact' });
  if (error) {
    throw new Error(`Failed to check owner status in Supabase: ${error.message}`);
  }
  return (count ?? 0) > 0;
}

export async function initializeSetupToken(): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) {
    console.warn('\n[Supabase] SUPABASE_URL or SUPABASE_SECRET_KEY missing — configure env vars to activate backend.\n');
    return;
  }

  let exists = false;
  try {
    exists = await hasOwnerAccount();
  } catch (err) {
    console.warn('\n[Supabase] Could not verify owners table yet (run supabase/schema.sql):', err instanceof Error ? err.message : err, '\n');
    // Still prepare env token in memory if provided
    if (ENV_SETUP_TOKEN) {
      activeSetupTokenHash = sha256Hex(ENV_SETUP_TOKEN);
    }
    return;
  }

  if (exists) {
    activeSetupTokenHash = null;
    try {
      if (fs.existsSync(SETUP_TOKEN_FILE)) fs.unlinkSync(SETUP_TOKEN_FILE);
    } catch {
      // Ignore cleanup error
    }
    return;
  }

  let token = ENV_SETUP_TOKEN;
  if (!token) {
    if (!IS_PROD) {
      try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        if (fs.existsSync(SETUP_TOKEN_FILE)) {
          token = fs.readFileSync(SETUP_TOKEN_FILE, 'utf8').trim();
        }
      } catch {
        // Ignore local read issue
      }
    }
    if (!token || token.length < 16) {
      token = crypto.randomBytes(24).toString('hex');
      if (!IS_PROD) {
        try {
          fs.mkdirSync(DATA_DIR, { recursive: true });
          fs.writeFileSync(SETUP_TOKEN_FILE, token, { mode: 0o600 });
        } catch {
          // Ignore on read-only FS
        }
      }
    }
  }

  activeSetupTokenHash = sha256Hex(token);

  console.log('\n============================================================');
  console.log('  FIRST-TIME OWNER SETUP REQUIRED (SUPABASE)');
  console.log('  Visit /admin and enter the one-time setup token below,');
  console.log('  or set ADMIN_SETUP_TOKEN in environment variables.');
  console.log(`  One-Time Setup Token: ${token}`);
  console.log('============================================================\n');
}

export async function verifySetupToken(candidate: string): Promise<boolean> {
  if (await hasOwnerAccount()) return false;

  // Always check ADMIN_SETUP_TOKEN env dynamically as well
  const expectedHash = ENV_SETUP_TOKEN ? sha256Hex(ENV_SETUP_TOKEN) : activeSetupTokenHash;
  if (!expectedHash) return false;

  const candidateHash = sha256Hex(candidate.trim());
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function consumeSetupToken(): void {
  activeSetupTokenHash = null;
  try {
    if (fs.existsSync(SETUP_TOKEN_FILE)) fs.unlinkSync(SETUP_TOKEN_FILE);
  } catch {
    // Ignore cleanup error
  }
}

export async function purgeExpiredAuthRecords(): Promise<void> {
  const sb = getSupabaseAdmin();
  if (!sb) return;
  const nowIso = new Date().toISOString();
  await Promise.allSettled([
    sb.from('sessions').delete().lte('expires_at', nowIso),
    sb.from('password_resets').delete().lte('expires_at', nowIso),
    sb.from('password_resets').delete().not('used_at', 'is', null),
  ]);
}

export async function createSession(ownerId: string, req: Request, res: Response): Promise<string> {
  const sb = requireSupabase();

  // Prevent session fixation: revoke any existing cookie session before issuing a new one
  const oldRaw = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof oldRaw === 'string' && oldRaw.length > 0) {
    await sb.from('sessions').delete().eq('id', sha256Hex(oldRaw));
  }
  await purgeExpiredAuthRecords();

  const rawToken = crypto.randomBytes(32).toString('base64url');
  const sessionId = sha256Hex(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  const { error } = await sb.from('sessions').insert({
    id: sessionId,
    owner_id: ownerId,
    user_agent: String(req.headers['user-agent'] ?? '').slice(0, 240),
    ip_address: String(req.ip || req.socket.remoteAddress || '').slice(0, 80),
    created_at: now.toISOString(),
    last_seen_at: now.toISOString(),
    expires_at: expiresAt.toISOString(),
  });

  if (error) {
    throw new Error(`Failed to create session in Supabase: ${error.message}`);
  }

  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
    maxAge: SESSION_TTL_MS,
  });

  return sessionId;
}

export async function clearSession(req: Request, res: Response): Promise<void> {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  const sb = getSupabaseAdmin();
  if (sb && typeof rawToken === 'string' && rawToken.length > 0) {
    await sb.from('sessions').delete().eq('id', sha256Hex(rawToken));
  }
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
  });
}

export async function getOwnerFromRequest(req: Request): Promise<AuthenticatedOwner | null> {
  const sb = getSupabaseAdmin();
  if (!sb) return null;

  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof rawToken !== 'string' || rawToken.length < 20) return null;

  const sessionId = sha256Hex(rawToken);
  const { data: session, error: sessErr } = await sb
    .from('sessions')
    .select('id, owner_id, expires_at, last_seen_at')
    .eq('id', sessionId)
    .maybeSingle();

  if (sessErr || !session) return null;

  const nowMs = Date.now();
  const isExpired = Date.parse(session.expires_at) <= nowMs;
  const isIdleExpired = nowMs - Date.parse(session.last_seen_at) > SESSION_IDLE_TIMEOUT_MS;
  if (isExpired || isIdleExpired) {
    await sb.from('sessions').delete().eq('id', sessionId);
    return null;
  }

  const { data: owner, error: ownerErr } = await sb
    .from('owners')
    .select('id, email, display_name')
    .eq('id', session.owner_id)
    .maybeSingle();

  if (ownerErr || !owner) return null;

  // Touch last_seen_at asynchronously
  void Promise.resolve(
    sb.from('sessions').update({ last_seen_at: new Date(nowMs).toISOString() }).eq('id', sessionId)
  ).catch(() => {});

  return {
    id: owner.id,
    email: owner.email,
    displayName: owner.display_name,
    sessionId: session.id,
  };
}

export async function attachOwnerIfPresent(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const owner = await getOwnerFromRequest(req);
    if (owner) req.owner = owner;
  } catch {
    // Non-fatal for public read endpoints
  }
  next();
}

export async function requireOwner(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const owner = await getOwnerFromRequest(req);
    if (!owner) {
      res.status(401).json({ error: 'Authentication required. Please sign in as the portfolio owner.' });
      return;
    }
    req.owner = owner;
    next();
  } catch (err) {
    next(err);
  }
}

// Defense-in-depth CSRF check for state-changing API requests
export function verifyCsrf(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  // Block cross-site browser requests via Fetch Metadata header
  const fetchSite = req.headers['sec-fetch-site'];
  if (fetchSite === 'cross-site') {
    res.status(403).json({ error: 'Cross-site state-changing request blocked.' });
    return;
  }

  const origin = req.headers.origin;
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    try {
      const parsed = new URL(origin);
      const reqHost = req.headers.host;
      if (!reqHost || parsed.host !== reqHost || (IS_PROD && parsed.protocol !== 'https:')) {
        res.status(403).json({ error: 'Invalid request origin.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Invalid request origin.' });
      return;
    }
  }

  if (req.headers['x-requested-with'] !== 'PortfolioClient') {
    res.status(403).json({ error: 'Missing required security header.' });
    return;
  }

  next();
}
