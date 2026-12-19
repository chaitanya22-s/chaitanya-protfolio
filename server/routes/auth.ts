import crypto from 'node:crypto';
import { Router } from 'express';
import {
  clearSession,
  consumeSetupToken,
  createSession,
  getOwnerFromRequest,
  hasOwnerAccount,
  hashPassword,
  requireOwner,
  sha256Hex,
  verifyCsrf,
  verifyPassword,
  verifyPasswordTimingSafe,
  verifySetupToken,
} from '../auth.js';
import {
  ACCOUNT_LOCKOUT_MS,
  MAX_FAILED_LOGINS,
  RESET_EMAIL_WEBHOOK_URL,
  RESET_TOKEN_TTL_MS,
} from '../config.js';
import { db } from '../db.js';
import { createRateLimiter } from '../rateLimit.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  setupOwnerSchema,
  totpDisableSchema,
  totpVerifySchema,
} from '../schemas.js';
import {
  buildOtpAuthUri,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  logSecurityEvent,
  verifyTotpCode,
} from '../security.js';

export const authRouter = Router();

// Never cache any auth endpoint response
authRouter.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
});

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
  keyPrefix: 'auth',
});

// Check whether owner account exists and whether caller is authenticated
authRouter.get('/status', (req, res) => {
  const owner = getOwnerFromRequest(req);
  res.json({
    hasOwner: hasOwnerAccount(),
    authenticated: Boolean(owner),
    owner: owner
      ? {
          id: owner.id,
          email: owner.email,
          displayName: owner.displayName,
        }
      : null,
  });
});

// One-time owner account creation — locked permanently once an owner exists
authRouter.post('/setup', authLimiter, verifyCsrf, (req, res) => {
  if (hasOwnerAccount()) {
    logSecurityEvent({ eventType: 'setup_attempt_locked', severity: 'warning', req });
    res.status(403).json({ error: 'Owner account has already been configured.' });
    return;
  }

  const parsed = setupOwnerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid setup input.' });
    return;
  }

  if (!verifySetupToken(parsed.data.setupToken)) {
    logSecurityEvent({
      eventType: 'setup_token_invalid',
      severity: 'warning',
      actorEmail: parsed.data.email,
      req,
    });
    res.status(403).json({
      error: 'Invalid one-time setup token. Check the server terminal or server/data/.setup-token.',
    });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const passwordHash = hashPassword(parsed.data.password);

  db.prepare(
    `INSERT INTO owners (id, email, password_hash, display_name, totp_enabled, failed_login_count, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, 0, ?, ?)`
  ).run(id, parsed.data.email, passwordHash, parsed.data.displayName, now, now);

  consumeSetupToken();
  createSession(id, req, res);
  logSecurityEvent({
    eventType: 'owner_setup_completed',
    severity: 'info',
    actorEmail: parsed.data.email,
    req,
    details: 'Owner account created and setup token destroyed.',
  });

  res.status(201).json({
    owner: {
      id,
      email: parsed.data.email,
      displayName: parsed.data.displayName,
    },
  });
});

authRouter.post('/login', authLimiter, verifyCsrf, (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    return;
  }

  const row = db
    .prepare(
      `SELECT id, email, password_hash, display_name, totp_secret, totp_enabled,
              recovery_codes_json, failed_login_count, locked_until
       FROM owners WHERE email = ?`
    )
    .get(parsed.data.email) as
    | {
        id: string;
        email: string;
        password_hash: string;
        display_name: string;
        totp_secret: string | null;
        totp_enabled: number;
        recovery_codes_json: string;
        failed_login_count: number;
        locked_until: string | null;
      }
    | undefined;

  // Check per-account temporary lockout
  if (row?.locked_until && Date.parse(row.locked_until) > Date.now()) {
    const minsLeft = Math.max(1, Math.ceil((Date.parse(row.locked_until) - Date.now()) / 60_000));
    logSecurityEvent({
      eventType: 'login_blocked_lockout',
      severity: 'warning',
      actorEmail: row.email,
      req,
    });
    res.status(423).json({
      error: `Account temporarily locked due to repeated failed attempts. Try again in ${minsLeft} minute(s).`,
    });
    return;
  }

  // Always run scrypt verification to prevent email enumeration via response timing
  const valid = verifyPasswordTimingSafe(parsed.data.password, row ? row.password_hash : null);
  if (!row || !valid) {
    if (row) {
      const nextCount = (row.failed_login_count || 0) + 1;
      if (nextCount >= MAX_FAILED_LOGINS) {
        const lockUntil = new Date(Date.now() + ACCOUNT_LOCKOUT_MS).toISOString();
        db.prepare(`UPDATE owners SET failed_login_count = 0, locked_until = ? WHERE id = ?`).run(
          lockUntil,
          row.id
        );
        logSecurityEvent({
          eventType: 'account_locked',
          severity: 'critical',
          actorEmail: row.email,
          req,
          details: `Locked for 15 minutes after ${MAX_FAILED_LOGINS} failed login attempts.`,
        });
      } else {
        db.prepare(`UPDATE owners SET failed_login_count = ? WHERE id = ?`).run(nextCount, row.id);
        logSecurityEvent({
          eventType: 'login_failed',
          severity: 'warning',
          actorEmail: row.email,
          req,
          details: `Attempt ${nextCount}/${MAX_FAILED_LOGINS}`,
        });
      }
    } else {
      logSecurityEvent({
        eventType: 'login_failed_unknown',
        severity: 'warning',
        actorEmail: parsed.data.email,
        req,
      });
    }
    res.status(401).json({ error: 'Incorrect email or password.' });
    return;
  }

  // Check Two-Factor Authentication (TOTP or single-use recovery code) if enabled
  if (row.totp_enabled && row.totp_secret) {
    const code = parsed.data.totpCode.trim();
    if (!code) {
      res.status(200).json({ requiresTwoFactor: true });
      return;
    }

    const totpOk = verifyTotpCode(row.totp_secret, code, 1);
    let recoveryOk = false;

    if (!totpOk) {
      let hashes: string[] = [];
      try {
        hashes = JSON.parse(row.recovery_codes_json || '[]') as string[];
      } catch {
        hashes = [];
      }
      const candidateHash = hashRecoveryCode(code);
      const idx = hashes.indexOf(candidateHash);
      if (idx !== -1) {
        recoveryOk = true;
        hashes.splice(idx, 1);
        db.prepare(`UPDATE owners SET recovery_codes_json = ? WHERE id = ?`).run(
          JSON.stringify(hashes),
          row.id
        );
        logSecurityEvent({
          eventType: 'login_recovery_code_used',
          severity: 'warning',
          actorEmail: row.email,
          req,
          details: `${hashes.length} recovery code(s) remaining.`,
        });
      }
    }

    if (!totpOk && !recoveryOk) {
      logSecurityEvent({
        eventType: 'login_2fa_failed',
        severity: 'warning',
        actorEmail: row.email,
        req,
      });
      res.status(401).json({ error: 'Invalid 2FA verification code.' });
      return;
    }
  }

  // Reset lockout counters on successful login
  db.prepare(`UPDATE owners SET failed_login_count = 0, locked_until = NULL WHERE id = ?`).run(
    row.id
  );

  createSession(row.id, req, res);
  logSecurityEvent({
    eventType: 'login_success',
    severity: 'info',
    actorEmail: row.email,
    req,
    details: row.totp_enabled ? 'Signed in with password + 2FA.' : 'Signed in with password.',
  });

  res.json({
    owner: {
      id: row.id,
      email: row.email,
      displayName: row.display_name,
    },
  });
});

authRouter.post('/logout', verifyCsrf, (req, res) => {
  const owner = getOwnerFromRequest(req);
  clearSession(req, res);
  if (owner) {
    logSecurityEvent({ eventType: 'logout', severity: 'info', actorEmail: owner.email, req });
  }
  res.json({ ok: true });
});

authRouter.post('/forgot-password', authLimiter, verifyCsrf, async (req, res) => {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email.' });
    return;
  }

  const owner = db
    .prepare(`SELECT id, email, display_name FROM owners WHERE email = ?`)
    .get(parsed.data.email) as { id: string; email: string; display_name: string } | undefined;

  if (owner) {
    const rawToken = crypto.randomBytes(24).toString('base64url');
    const tokenHash = sha256Hex(rawToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS);

    db.prepare(`DELETE FROM password_resets WHERE owner_id = ?`).run(owner.id);
    db.prepare(
      `INSERT INTO password_resets (id, owner_id, expires_at, used_at, created_at)
       VALUES (?, ?, ?, NULL, ?)`
    ).run(tokenHash, owner.id, expiresAt.toISOString(), now.toISOString());

    logSecurityEvent({
      eventType: 'password_reset_requested',
      severity: 'warning',
      actorEmail: owner.email,
      req,
    });

    if (RESET_EMAIL_WEBHOOK_URL) {
      try {
        await fetch(RESET_EMAIL_WEBHOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: owner.email,
            subject: 'Portfolio Owner Password Reset',
            resetToken: rawToken,
            expiresAt: expiresAt.toISOString(),
          }),
        });
      } catch (err) {
        console.error('Failed to deliver reset token via webhook:', err);
      }
    } else {
      console.log('\n============================================================');
      console.log('  OWNER PASSWORD RESET REQUESTED');
      console.log(`  Account: ${owner.email}`);
      console.log(`  Reset Token (expires in 15 min): ${rawToken}`);
      console.log('============================================================\n');
    }
  }

  res.json({
    ok: true,
    message:
      'If an owner account matches that email, a single-use reset token has been dispatched (check your email or server console if email delivery is not configured).',
  });
});

authRouter.post('/reset-password', authLimiter, verifyCsrf, (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
    return;
  }

  const tokenHash = sha256Hex(parsed.data.token);
  const resetRow = db
    .prepare(`SELECT id, owner_id, expires_at, used_at FROM password_resets WHERE id = ?`)
    .get(tokenHash) as
    | { id: string; owner_id: string; expires_at: string; used_at: string | null }
    | undefined;

  if (!resetRow || resetRow.used_at || Date.parse(resetRow.expires_at) <= Date.now()) {
    logSecurityEvent({ eventType: 'password_reset_invalid_token', severity: 'warning', req });
    res.status(400).json({ error: 'This reset token is invalid or has expired.' });
    return;
  }

  const now = new Date().toISOString();
  const newHash = hashPassword(parsed.data.newPassword);

  db.prepare(
    `UPDATE owners SET password_hash = ?, failed_login_count = 0, locked_until = NULL, updated_at = ? WHERE id = ?`
  ).run(newHash, now, resetRow.owner_id);
  db.prepare(`UPDATE password_resets SET used_at = ? WHERE id = ?`).run(now, resetRow.id);
  db.prepare(`DELETE FROM sessions WHERE owner_id = ?`).run(resetRow.owner_id);

  logSecurityEvent({
    eventType: 'password_reset_completed',
    severity: 'info',
    req,
    details: 'Password reset and all previous sessions revoked.',
  });

  res.json({ ok: true, message: 'Password updated successfully. Please sign in with your new password.' });
});

authRouter.post('/change-password', requireOwner, verifyCsrf, (req, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
    return;
  }

  const ownerRow = db
    .prepare(`SELECT id, password_hash FROM owners WHERE id = ?`)
    .get(req.owner!.id) as { id: string; password_hash: string } | undefined;

  if (!ownerRow || !verifyPassword(parsed.data.currentPassword, ownerRow.password_hash)) {
    logSecurityEvent({
      eventType: 'password_change_failed',
      severity: 'warning',
      actorEmail: req.owner!.email,
      req,
    });
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  const now = new Date().toISOString();
  const newHash = hashPassword(parsed.data.newPassword);
  db.prepare(`UPDATE owners SET password_hash = ?, updated_at = ? WHERE id = ?`).run(
    newHash,
    now,
    ownerRow.id
  );
  db.prepare(`DELETE FROM sessions WHERE owner_id = ? AND id != ?`).run(
    ownerRow.id,
    req.owner!.sessionId
  );

  logSecurityEvent({
    eventType: 'password_changed',
    severity: 'info',
    actorEmail: req.owner!.email,
    req,
    details: 'Other active sessions revoked.',
  });

  res.json({ ok: true, message: 'Password changed. Other active sessions have been signed out.' });
});

// ─── Two-Factor Authentication (TOTP RFC 6238) ──────────────────────────────
authRouter.get('/2fa/status', requireOwner, (req, res) => {
  const row = db
    .prepare(`SELECT totp_enabled, recovery_codes_json FROM owners WHERE id = ?`)
    .get(req.owner!.id) as { totp_enabled: number; recovery_codes_json: string } | undefined;

  let recoveryCodesRemaining = 0;
  try {
    recoveryCodesRemaining = (JSON.parse(row?.recovery_codes_json || '[]') as string[]).length;
  } catch {
    recoveryCodesRemaining = 0;
  }

  res.json({
    enabled: Boolean(row?.totp_enabled),
    recoveryCodesRemaining,
  });
});

authRouter.post('/2fa/setup', requireOwner, verifyCsrf, (req, res) => {
  const secret = generateTotpSecret(20);
  db.prepare(`UPDATE owners SET totp_secret = ?, totp_enabled = 0, updated_at = ? WHERE id = ?`).run(
    secret,
    new Date().toISOString(),
    req.owner!.id
  );
  const otpauthUri = buildOtpAuthUri(req.owner!.email, secret);
  logSecurityEvent({
    eventType: '2fa_setup_initiated',
    severity: 'info',
    actorEmail: req.owner!.email,
    req,
  });
  res.json({ secret, otpauthUri });
});

authRouter.post('/2fa/enable', requireOwner, verifyCsrf, (req, res) => {
  const parsed = totpVerifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid code.' });
    return;
  }
  const row = db
    .prepare(`SELECT totp_secret FROM owners WHERE id = ?`)
    .get(req.owner!.id) as { totp_secret: string | null } | undefined;

  if (!row?.totp_secret) {
    res.status(400).json({ error: 'Start 2FA setup first before verifying.' });
    return;
  }
  if (!verifyTotpCode(row.totp_secret, parsed.data.code, 1)) {
    res.status(400).json({ error: 'That 6-digit code did not match. Check your device clock and try again.' });
    return;
  }

  const { plain, hashes } = generateRecoveryCodes(8);
  db.prepare(
    `UPDATE owners SET totp_enabled = 1, recovery_codes_json = ?, updated_at = ? WHERE id = ?`
  ).run(JSON.stringify(hashes), new Date().toISOString(), req.owner!.id);

  logSecurityEvent({
    eventType: '2fa_enabled',
    severity: 'info',
    actorEmail: req.owner!.email,
    req,
    details: 'TOTP authenticator enabled with 8 single-use recovery codes.',
  });

  res.json({
    ok: true,
    recoveryCodes: plain,
    message: 'Two-factor authentication is now enabled. Store your recovery codes somewhere safe.',
  });
});

authRouter.post('/2fa/disable', requireOwner, verifyCsrf, (req, res) => {
  const parsed = totpDisableSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Current password required.' });
    return;
  }
  const row = db
    .prepare(`SELECT password_hash FROM owners WHERE id = ?`)
    .get(req.owner!.id) as { password_hash: string } | undefined;

  if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash)) {
    res.status(401).json({ error: 'Incorrect password.' });
    return;
  }

  db.prepare(
    `UPDATE owners SET totp_enabled = 0, totp_secret = NULL, recovery_codes_json = '[]', updated_at = ? WHERE id = ?`
  ).run(new Date().toISOString(), req.owner!.id);

  logSecurityEvent({
    eventType: '2fa_disabled',
    severity: 'warning',
    actorEmail: req.owner!.email,
    req,
  });

  res.json({ ok: true, message: 'Two-factor authentication has been disabled.' });
});

// ─── Session Management ─────────────────────────────────────────────────────
authRouter.get('/sessions', requireOwner, (req, res) => {
  const rows = db
    .prepare(
      `SELECT id, user_agent, ip_address, created_at, last_seen_at, expires_at
       FROM sessions WHERE owner_id = ?
       ORDER BY last_seen_at DESC`
    )
    .all(req.owner!.id) as Array<{
    id: string;
    user_agent: string;
    ip_address: string;
    created_at: string;
    last_seen_at: string;
    expires_at: string;
  }>;

  res.json({
    sessions: rows.map((r) => ({
      id: r.id.slice(0, 12),
      userAgent: r.user_agent,
      ipAddress: r.ip_address,
      createdAt: r.created_at,
      lastSeenAt: r.last_seen_at,
      expiresAt: r.expires_at,
      isCurrent: r.id === req.owner!.sessionId,
    })),
  });
});

authRouter.post('/sessions/revoke-others', requireOwner, verifyCsrf, (req, res) => {
  db.prepare(`DELETE FROM sessions WHERE owner_id = ? AND id != ?`).run(
    req.owner!.id,
    req.owner!.sessionId
  );
  logSecurityEvent({
    eventType: 'sessions_revoked_others',
    severity: 'info',
    actorEmail: req.owner!.email,
    req,
  });
  res.json({ ok: true });
});

authRouter.delete('/sessions/:prefix', requireOwner, verifyCsrf, (req, res) => {
  const prefix = String(req.params.prefix ?? '');
  if (!/^[0-9a-f]{12}$/i.test(prefix)) {
    res.status(400).json({ error: 'Invalid session ID.' });
    return;
  }
  const currentPrefix = req.owner!.sessionId.slice(0, 12);
  if (prefix === currentPrefix) {
    res.status(400).json({ error: 'Use Sign Out to end your current session.' });
    return;
  }
  db.prepare(`DELETE FROM sessions WHERE owner_id = ? AND substr(id, 1, 12) = ?`).run(
    req.owner!.id,
    prefix
  );
  logSecurityEvent({
    eventType: 'session_revoked',
    severity: 'info',
    actorEmail: req.owner!.email,
    req,
    details: `Revoked session ${prefix}`,
  });
  res.json({ ok: true });
});
