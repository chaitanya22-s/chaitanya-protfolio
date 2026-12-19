import crypto from 'node:crypto';
import fs from 'node:fs';
import type { Request, Response, NextFunction } from 'express';
import {
  ALLOWED_ORIGINS,
  COOKIE_SECURE,
  ENV_SETUP_TOKEN,
  IS_PROD,
  SESSION_COOKIE_NAME,
  SESSION_IDLE_TIMEOUT_MS,
  SESSION_TTL_MS,
  SETUP_TOKEN_FILE,
} from './config.js';
import { db } from './db.js';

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

export function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(sha256Hex(a), 'hex');
  const bufB = Buffer.from(sha256Hex(b), 'hex');
  return crypto.timingSafeEqual(bufA, bufB);
}

// Bootstrap one-time setup token (active strictly while zero owner accounts exist)
let activeSetupTokenHash: string | null = null;

export function hasOwnerAccount(): boolean {
  const row = db.prepare(`SELECT COUNT(*) as c FROM owners`).get() as { c: number };
  return row.c > 0;
}

export function initializeSetupToken(): void {
  if (hasOwnerAccount()) {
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
    if (fs.existsSync(SETUP_TOKEN_FILE)) {
      token = fs.readFileSync(SETUP_TOKEN_FILE, 'utf8').trim();
    }
    if (!token || token.length < 16) {
      token = crypto.randomBytes(24).toString('hex');
      fs.writeFileSync(SETUP_TOKEN_FILE, token, { mode: 0o600 });
    }
  }

  activeSetupTokenHash = sha256Hex(token);

  console.log('\n============================================================');
  console.log('  FIRST-TIME OWNER SETUP REQUIRED');
  console.log('  Visit /admin and enter the one-time setup token below,');
  console.log('  or run: npm run admin:setup');
  console.log(`  One-Time Setup Token: ${token}`);
  console.log(`  (Stored securely on server at: ${SETUP_TOKEN_FILE})`);
  console.log('============================================================\n');
}

export function verifySetupToken(candidate: string): boolean {
  if (hasOwnerAccount() || !activeSetupTokenHash) return false;
  const candidateHash = sha256Hex(candidate.trim());
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(activeSetupTokenHash, 'hex');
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

export function purgeExpiredAuthRecords(): void {
  const now = new Date().toISOString();
  db.prepare(`DELETE FROM sessions WHERE expires_at <= ?`).run(now);
  db.prepare(`DELETE FROM password_resets WHERE expires_at <= ? OR used_at IS NOT NULL`).run(now);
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

export function createSession(ownerId: string, req: Request, res: Response): string {
  // Prevent session fixation: revoke any existing cookie session before issuing a new one
  const oldRaw = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof oldRaw === 'string' && oldRaw.length > 0) {
    db.prepare(`DELETE FROM sessions WHERE id = ?`).run(sha256Hex(oldRaw));
  }
  purgeExpiredAuthRecords();
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const sessionId = sha256Hex(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  db.prepare(
    `INSERT INTO sessions (id, owner_id, user_agent, ip_address, created_at, last_seen_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    sessionId,
    ownerId,
    String(req.headers['user-agent'] ?? '').slice(0, 240),
    String(req.ip || req.socket.remoteAddress || '').slice(0, 80),
    now.toISOString(),
    now.toISOString(),
    expiresAt.toISOString()
  );

  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
    maxAge: SESSION_TTL_MS,
  });

  return sessionId;
}

export function clearSession(req: Request, res: Response): void {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof rawToken === 'string' && rawToken.length > 0) {
    const sessionId = sha256Hex(rawToken);
    db.prepare(`DELETE FROM sessions WHERE id = ?`).run(sessionId);
  }
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
  });
}

export function getOwnerFromRequest(req: Request): AuthenticatedOwner | null {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof rawToken !== 'string' || rawToken.length < 20) return null;

  const sessionId = sha256Hex(rawToken);
  const row = db
    .prepare(
      `SELECT s.id as session_id, s.expires_at, s.last_seen_at, o.id as owner_id, o.email, o.display_name
       FROM sessions s
       JOIN owners o ON o.id = s.owner_id
       WHERE s.id = ?`
    )
    .get(sessionId) as
    | {
        session_id: string;
        expires_at: string;
        last_seen_at: string;
        owner_id: string;
        email: string;
        display_name: string;
      }
    | undefined;

  if (!row) return null;
  const nowMs = Date.now();
  const isExpired = Date.parse(row.expires_at) <= nowMs;
  const isIdleExpired = nowMs - Date.parse(row.last_seen_at) > SESSION_IDLE_TIMEOUT_MS;
  if (isExpired || isIdleExpired) {
    db.prepare(`DELETE FROM sessions WHERE id = ?`).run(sessionId);
    return null;
  }

  db.prepare(`UPDATE sessions SET last_seen_at = ? WHERE id = ?`).run(
    new Date(nowMs).toISOString(),
    sessionId
  );

  return {
    id: row.owner_id,
    email: row.email,
    displayName: row.display_name,
    sessionId: row.session_id,
  };
}

export function attachOwnerIfPresent(req: Request, _res: Response, next: NextFunction): void {
  const owner = getOwnerFromRequest(req);
  if (owner) req.owner = owner;
  next();
}

export function requireOwner(req: Request, res: Response, next: NextFunction): void {
  const owner = getOwnerFromRequest(req);
  if (!owner) {
    res.status(401).json({ error: 'Authentication required. Please sign in as the portfolio owner.' });
    return;
  }
  req.owner = owner;
  next();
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
    // Allow same-host origin if behind reverse proxy and matching Host header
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

  // Require custom header on JSON mutations to block cross-origin simple form POSTs
  if (req.headers['x-requested-with'] !== 'PortfolioClient') {
    res.status(403).json({ error: 'Missing required security header.' });
    return;
  }

  next();
}
