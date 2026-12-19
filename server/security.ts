import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.js';

// ─── Base32 Helpers (RFC 4648, no padding) for TOTP ─────────────────────────
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = '';

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];

  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

// ─── RFC 6238 TOTP (6 digits, 30s step, HMAC-SHA1) ──────────────────────────
export function computeTotpCode(secretBase32: string, counter: number): string {
  const key = decodeBase32(secretBase32);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secretBase32: string, code: string, window = 1): boolean {
  const normalized = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return false;
  const currentCounter = Math.floor(Date.now() / 30_000);
  const candidateBuf = Buffer.from(normalized, 'utf8');

  let matched = false;
  for (let offset = -window; offset <= window; offset++) {
    const expected = computeTotpCode(secretBase32, currentCounter + offset);
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (crypto.timingSafeEqual(candidateBuf, expectedBuf)) {
      matched = true;
    }
  }
  return matched;
}

export function buildOtpAuthUri(email: string, secretBase32: string): string {
  const issuer = 'SaiChaitanyaPortfolio';
  const label = encodeURIComponent(`${issuer}:${email}`);
  const params = new URLSearchParams({
    secret: secretBase32,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

export function generateRecoveryCodes(count = 8): { plain: string[]; hashes: string[] } {
  const plain: string[] = [];
  const hashes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(5).toString('hex').toUpperCase();
    const formatted = `${raw.slice(0, 5)}-${raw.slice(5)}`;
    plain.push(formatted);
    hashes.push(crypto.createHash('sha256').update(formatted, 'utf8').digest('hex'));
  }
  return { plain, hashes };
}

export function hashRecoveryCode(code: string): string {
  return crypto
    .createHash('sha256')
    .update(code.trim().toUpperCase(), 'utf8')
    .digest('hex');
}

// ─── Security Audit Log ─────────────────────────────────────────────────────
export type AuditSeverity = 'info' | 'warning' | 'critical';

export function logSecurityEvent(params: {
  eventType: string;
  severity?: AuditSeverity;
  actorEmail?: string;
  req?: Request;
  details?: string;
}) {
  try {
    const ip = params.req ? String(params.req.ip || params.req.socket.remoteAddress || '').slice(0, 80) : '';
    const ua = params.req ? String(params.req.headers['user-agent'] || '').slice(0, 200) : '';
    db.prepare(
      `INSERT INTO security_audit_logs (event_type, severity, actor_email, ip_address, user_agent, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      params.eventType.slice(0, 80),
      params.severity ?? 'info',
      (params.actorEmail ?? '').slice(0, 200),
      ip,
      ua,
      (params.details ?? '').slice(0, 500),
      new Date().toISOString()
    );
    // Keep audit table bounded to latest 1000 records
    db.prepare(
      `DELETE FROM security_audit_logs WHERE id NOT IN (
         SELECT id FROM security_audit_logs ORDER BY id DESC LIMIT 1000
       )`
    ).run();
  } catch {
    // Never break request lifecycle because of audit logging
  }
}

// ─── Prototype Pollution Guard ──────────────────────────────────────────────
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function hasDangerousKey(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasDangerousKey(item, depth + 1));
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(key)) return true;
    if (hasDangerousKey((value as Record<string, unknown>)[key], depth + 1)) return true;
  }
  return false;
}

export function blockPrototypePollution(req: Request, res: Response, next: NextFunction) {
  if (hasDangerousKey(req.body) || hasDangerousKey(req.query)) {
    logSecurityEvent({
      eventType: 'prototype_pollution_blocked',
      severity: 'critical',
      req,
      details: `${req.method} ${req.path}`,
    });
    res.status(400).json({ error: 'Invalid request payload.' });
    return;
  }
  next();
}
