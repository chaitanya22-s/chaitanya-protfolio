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
import { requireSupabase } from '../supabase.js';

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

authRouter.get('/status', async (req, res, next) => {
  try {
    const [exists, owner] = await Promise.all([hasOwnerAccount(), getOwnerFromRequest(req)]);
    res.json({
      hasOwner: exists,
      authenticated: Boolean(owner),
      owner: owner
        ? {
            id: owner.id,
            email: owner.email,
            displayName: owner.displayName,
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/setup', authLimiter, verifyCsrf, async (req, res, next) => {
  try {
    if (await hasOwnerAccount()) {
      logSecurityEvent({ eventType: 'setup_attempt_locked', severity: 'warning', req });
      res.status(403).json({ error: 'Owner account has already been configured.' });
      return;
    }

    const parsed = setupOwnerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid setup input.' });
      return;
    }

    if (!(await verifySetupToken(parsed.data.setupToken))) {
      logSecurityEvent({
        eventType: 'setup_token_invalid',
        severity: 'warning',
        actorEmail: parsed.data.email,
        req,
      });
      res.status(403).json({
        error: 'Invalid one-time setup token. Check Render Logs or your ADMIN_SETUP_TOKEN environment variable.',
      });
      return;
    }

    const sb = requireSupabase();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const passwordHash = hashPassword(parsed.data.password);

    const { error } = await sb.from('owners').insert({
      id,
      email: parsed.data.email,
      password_hash: passwordHash,
      display_name: parsed.data.displayName,
      totp_enabled: false,
      recovery_codes_json: [],
      failed_login_count: 0,
      locked_until: null,
      created_at: now,
      updated_at: now,
    });

    if (error) {
      res.status(409).json({ error: error.message });
      return;
    }

    consumeSetupToken();
    await createSession(id, req, res);
    logSecurityEvent({
      eventType: 'owner_setup_completed',
      severity: 'info',
      actorEmail: parsed.data.email,
      req,
      details: 'Owner account created in Supabase and setup token destroyed.',
    });

    res.status(201).json({
      owner: {
        id,
        email: parsed.data.email,
        displayName: parsed.data.displayName,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authLimiter, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
      return;
    }

    const sb = requireSupabase();
    const { data: row, error } = await sb
      .from('owners')
      .select(
        'id, email, password_hash, display_name, totp_secret, totp_enabled, recovery_codes_json, failed_login_count, locked_until'
      )
      .eq('email', parsed.data.email)
      .maybeSingle();

    if (error) throw new Error(error.message);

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

    const valid = verifyPasswordTimingSafe(parsed.data.password, row ? row.password_hash : null);
    if (!row || !valid) {
      if (row) {
        const nextCount = (row.failed_login_count || 0) + 1;
        if (nextCount >= MAX_FAILED_LOGINS) {
          const lockUntil = new Date(Date.now() + ACCOUNT_LOCKOUT_MS).toISOString();
          await sb
            .from('owners')
            .update({ failed_login_count: 0, locked_until: lockUntil })
            .eq('id', row.id);
          logSecurityEvent({
            eventType: 'account_locked',
            severity: 'critical',
            actorEmail: row.email,
            req,
            details: `Locked for 15 minutes after ${MAX_FAILED_LOGINS} failed login attempts.`,
          });
        } else {
          await sb.from('owners').update({ failed_login_count: nextCount }).eq('id', row.id);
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

    if (row.totp_enabled && row.totp_secret) {
      const code = parsed.data.totpCode.trim();
      if (!code) {
        res.status(200).json({ requiresTwoFactor: true });
        return;
      }

      const totpOk = verifyTotpCode(row.totp_secret, code, 1);
      let recoveryOk = false;

      if (!totpOk) {
        const hashes = Array.isArray(row.recovery_codes_json)
          ? [...(row.recovery_codes_json as string[])]
          : [];
        const candidateHash = hashRecoveryCode(code);
        const idx = hashes.indexOf(candidateHash);
        if (idx !== -1) {
          recoveryOk = true;
          hashes.splice(idx, 1);
          await sb.from('owners').update({ recovery_codes_json: hashes }).eq('id', row.id);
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

    await sb
      .from('owners')
      .update({ failed_login_count: 0, locked_until: null })
      .eq('id', row.id);

    await createSession(row.id, req, res);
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
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', verifyCsrf, async (req, res, next) => {
  try {
    const owner = await getOwnerFromRequest(req);
    await clearSession(req, res);
    if (owner) {
      logSecurityEvent({ eventType: 'logout', severity: 'info', actorEmail: owner.email, req });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/forgot-password', authLimiter, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid email.' });
      return;
    }

    const sb = requireSupabase();
    const { data: owner } = await sb
      .from('owners')
      .select('id, email, display_name')
      .eq('email', parsed.data.email)
      .maybeSingle();

    if (owner) {
      const rawToken = crypto.randomBytes(24).toString('base64url');
      const tokenHash = sha256Hex(rawToken);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS);

      await sb.from('password_resets').delete().eq('owner_id', owner.id);
      await sb.from('password_resets').insert({
        id: tokenHash,
        owner_id: owner.id,
        expires_at: expiresAt.toISOString(),
        used_at: null,
        created_at: now.toISOString(),
      });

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
        'If an owner account matches that email, a single-use reset token has been dispatched (check your email or server logs if email delivery is not configured).',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', authLimiter, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request.' });
      return;
    }

    const sb = requireSupabase();
    const tokenHash = sha256Hex(parsed.data.token);
    const { data: resetRow } = await sb
      .from('password_resets')
      .select('id, owner_id, expires_at, used_at')
      .eq('id', tokenHash)
      .maybeSingle();

    if (!resetRow || resetRow.used_at || Date.parse(resetRow.expires_at) <= Date.now()) {
      logSecurityEvent({ eventType: 'password_reset_invalid_token', severity: 'warning', req });
      res.status(400).json({ error: 'This reset token is invalid or has expired.' });
      return;
    }

    const now = new Date().toISOString();
    const newHash = hashPassword(parsed.data.newPassword);

    await Promise.all([
      sb
        .from('owners')
        .update({ password_hash: newHash, failed_login_count: 0, locked_until: null, updated_at: now })
        .eq('id', resetRow.owner_id),
      sb.from('password_resets').update({ used_at: now }).eq('id', resetRow.id),
      sb.from('sessions').delete().eq('owner_id', resetRow.owner_id),
    ]);

    logSecurityEvent({
      eventType: 'password_reset_completed',
      severity: 'info',
      req,
      details: 'Password reset and all previous sessions revoked.',
    });

    res.json({ ok: true, message: 'Password updated successfully. Please sign in with your new password.' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/change-password', requireOwner, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password input.' });
      return;
    }

    const sb = requireSupabase();
    const { data: ownerRow } = await sb
      .from('owners')
      .select('id, password_hash')
      .eq('id', req.owner!.id)
      .maybeSingle();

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

    await Promise.all([
      sb.from('owners').update({ password_hash: newHash, updated_at: now }).eq('id', ownerRow.id),
      sb.from('sessions').delete().eq('owner_id', ownerRow.id).neq('id', req.owner!.sessionId),
    ]);

    logSecurityEvent({
      eventType: 'password_changed',
      severity: 'info',
      actorEmail: req.owner!.email,
      req,
      details: 'Other active sessions revoked.',
    });

    res.json({ ok: true, message: 'Password changed. Other active sessions have been signed out.' });
  } catch (err) {
    next(err);
  }
});

// ─── Two-Factor Authentication (TOTP RFC 6238) ──────────────────────────────
authRouter.get('/2fa/status', requireOwner, async (req, res, next) => {
  try {
    const sb = requireSupabase();
    const { data: row } = await sb
      .from('owners')
      .select('totp_enabled, recovery_codes_json')
      .eq('id', req.owner!.id)
      .maybeSingle();

    const recoveryCodesRemaining = Array.isArray(row?.recovery_codes_json)
      ? row.recovery_codes_json.length
      : 0;

    res.json({
      enabled: Boolean(row?.totp_enabled),
      recoveryCodesRemaining,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/2fa/setup', requireOwner, verifyCsrf, async (req, res, next) => {
  try {
    const sb = requireSupabase();
    const secret = generateTotpSecret(20);
    await sb
      .from('owners')
      .update({ totp_secret: secret, totp_enabled: false, updated_at: new Date().toISOString() })
      .eq('id', req.owner!.id);

    const otpauthUri = buildOtpAuthUri(req.owner!.email, secret);
    logSecurityEvent({
      eventType: '2fa_setup_initiated',
      severity: 'info',
      actorEmail: req.owner!.email,
      req,
    });
    res.json({ secret, otpauthUri });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/2fa/enable', requireOwner, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = totpVerifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid code.' });
      return;
    }

    const sb = requireSupabase();
    const { data: row } = await sb
      .from('owners')
      .select('totp_secret')
      .eq('id', req.owner!.id)
      .maybeSingle();

    if (!row?.totp_secret) {
      res.status(400).json({ error: 'Start 2FA setup first before verifying.' });
      return;
    }
    if (!verifyTotpCode(row.totp_secret, parsed.data.code, 1)) {
      res.status(400).json({
        error: 'That 6-digit code did not match. Check your device clock and try again.',
      });
      return;
    }

    const { plain, hashes } = generateRecoveryCodes(8);
    await sb
      .from('owners')
      .update({ totp_enabled: true, recovery_codes_json: hashes, updated_at: new Date().toISOString() })
      .eq('id', req.owner!.id);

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
  } catch (err) {
    next(err);
  }
});

authRouter.post('/2fa/disable', requireOwner, verifyCsrf, async (req, res, next) => {
  try {
    const parsed = totpDisableSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Current password required.' });
      return;
    }

    const sb = requireSupabase();
    const { data: row } = await sb
      .from('owners')
      .select('password_hash')
      .eq('id', req.owner!.id)
      .maybeSingle();

    if (!row || !verifyPassword(parsed.data.currentPassword, row.password_hash)) {
      res.status(401).json({ error: 'Incorrect password.' });
      return;
    }

    await sb
      .from('owners')
      .update({
        totp_enabled: false,
        totp_secret: null,
        recovery_codes_json: [],
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.owner!.id);

    logSecurityEvent({
      eventType: '2fa_disabled',
      severity: 'warning',
      actorEmail: req.owner!.email,
      req,
    });

    res.json({ ok: true, message: 'Two-factor authentication has been disabled.' });
  } catch (err) {
    next(err);
  }
});

// ─── Session Management ─────────────────────────────────────────────────────
authRouter.get('/sessions', requireOwner, async (req, res, next) => {
  try {
    const sb = requireSupabase();
    const { data: rows, error } = await sb
      .from('sessions')
      .select('id, user_agent, ip_address, created_at, last_seen_at, expires_at')
      .eq('owner_id', req.owner!.id)
      .order('last_seen_at', { ascending: false });

    if (error) throw new Error(error.message);

    res.json({
      sessions: (rows || []).map((r) => ({
        id: String(r.id).slice(0, 12),
        userAgent: r.user_agent,
        ipAddress: r.ip_address,
        createdAt: r.created_at,
        lastSeenAt: r.last_seen_at,
        expiresAt: r.expires_at,
        isCurrent: r.id === req.owner!.sessionId,
      })),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/sessions/revoke-others', requireOwner, verifyCsrf, async (req, res, next) => {
  try {
    const sb = requireSupabase();
    await sb
      .from('sessions')
      .delete()
      .eq('owner_id', req.owner!.id)
      .neq('id', req.owner!.sessionId);

    logSecurityEvent({
      eventType: 'sessions_revoked_others',
      severity: 'info',
      actorEmail: req.owner!.email,
      req,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

authRouter.delete('/sessions/:prefix', requireOwner, verifyCsrf, async (req, res, next) => {
  try {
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

    const sb = requireSupabase();
    const { data: rows } = await sb
      .from('sessions')
      .select('id')
      .eq('owner_id', req.owner!.id)
      .like('id', `${prefix}%`);

    if (rows && rows.length > 0) {
      await sb.from('sessions').delete().in('id', rows.map((r) => r.id));
    }

    logSecurityEvent({
      eventType: 'session_revoked',
      severity: 'info',
      actorEmail: req.owner!.email,
      req,
      details: `Revoked session ${prefix}`,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
