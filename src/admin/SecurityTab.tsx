import { useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  Check,
  Copy,
  Database,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/utils';
import type { SessionInfo } from '../types';

interface SupabaseStatus {
  configured: boolean;
  hasUrl: boolean;
  hasPublishableKey: boolean;
  hasSecretKey: boolean;
  mode: string;
  verification: { ok: boolean; message: string };
}

interface TwoFactorStatus {
  enabled: boolean;
  recoveryCodesRemaining: number;
}

interface AuditLogItem {
  id: number;
  eventType: string;
  severity: 'info' | 'warning' | 'critical';
  actorEmail: string;
  ipAddress: string;
  userAgent: string;
  details: string;
  createdAt: string;
}

export function SecurityTab({ notify }: { notify: (msg: string, isError?: boolean) => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [supaStatus, setSupaStatus] = useState<SupabaseStatus | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  // 2FA state
  const [twoFa, setTwoFa] = useState<TwoFactorStatus | null>(null);
  const [setupSecret, setSetupSecret] = useState<string | null>(null);
  const [setupUri, setSetupUri] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [twoFaBusy, setTwoFaBusy] = useState(false);

  const loadAll = async () => {
    try {
      const [sessRes, twoFaRes, logsRes] = await Promise.all([
        api.get<{ sessions: SessionInfo[] }>('/api/auth/sessions'),
        api.get<TwoFactorStatus>('/api/auth/2fa/status'),
        api.get<{ logs: AuditLogItem[] }>('/api/admin/audit-logs'),
      ]);
      setSessions(sessRes.sessions);
      setTwoFa(twoFaRes);
      setAuditLogs(logsRes.logs);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to refresh security details.', true);
    }
  };

  useEffect(() => {
    void loadAll();
    api
      .get<SupabaseStatus>('/api/admin/supabase-status')
      .then(setSupaStatus)
      .catch(() => {});
  }, []);

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notify('New passwords do not match.', true);
      return;
    }
    setSaving(true);
    try {
      const res = await api.post<{ ok: boolean; message: string }>('/api/auth/change-password', {
        currentPassword,
        newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify(res.message);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Password change failed.', true);
    } finally {
      setSaving(false);
    }
  };

  const start2faSetup = async () => {
    setTwoFaBusy(true);
    setRecoveryCodes(null);
    try {
      const res = await api.post<{ secret: string; otpauthUri: string }>('/api/auth/2fa/setup');
      setSetupSecret(res.secret);
      setSetupUri(res.otpauthUri);
      setVerifyCode('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to start 2FA setup.', true);
    } finally {
      setTwoFaBusy(false);
    }
  };

  const enable2fa = async (e: FormEvent) => {
    e.preventDefault();
    setTwoFaBusy(true);
    try {
      const res = await api.post<{ ok: boolean; recoveryCodes: string[]; message: string }>(
        '/api/auth/2fa/enable',
        { code: verifyCode.trim() }
      );
      setRecoveryCodes(res.recoveryCodes);
      setSetupSecret(null);
      setSetupUri(null);
      setVerifyCode('');
      notify(res.message);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : '2FA verification failed.', true);
    } finally {
      setTwoFaBusy(false);
    }
  };

  const disable2fa = async (e: FormEvent) => {
    e.preventDefault();
    setTwoFaBusy(true);
    try {
      const res = await api.post<{ ok: boolean; message: string }>('/api/auth/2fa/disable', {
        currentPassword: disablePassword,
      });
      setDisablePassword('');
      setRecoveryCodes(null);
      notify(res.message);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not disable 2FA.', true);
    } finally {
      setTwoFaBusy(false);
    }
  };

  const copySecret = async () => {
    if (!setupSecret) return;
    try {
      await navigator.clipboard.writeText(setupSecret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      // Ignore
    }
  };

  const revokeOthers = async () => {
    try {
      await api.post('/api/auth/sessions/revoke-others');
      notify('All other active sessions signed out.');
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to revoke sessions.', true);
    }
  };

  const revokeSession = async (prefix: string) => {
    try {
      await api.delete(`/api/auth/sessions/${prefix}`);
      notify(`Session ${prefix} revoked.`);
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to revoke session.', true);
    }
  };

  const protections = [
    { label: 'scrypt Password Hashing', active: true },
    { label: 'Timing-Safe Login', active: true },
    { label: 'Brute-Force Account Lockout', active: true },
    { label: 'CSRF + Fetch-Site Guard', active: true },
    { label: 'HttpOnly + Idle Timeout (2h)', active: true },
    { label: 'Magic-Byte Upload Validation', active: true },
    { label: 'Prototype Pollution Blocker', active: true },
    { label: 'Two-Factor Auth (TOTP)', active: Boolean(twoFa?.enabled) },
  ];

  return (
    <div className="space-y-8">
      <div className="border-b border-[#F5F0E8]/8 pb-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C9A45C]">
          Access Protection
        </p>
        <h1 className="mt-1 font-serif text-4xl font-light text-[#F5F0E8]">
          Security, 2FA &amp; Audit Log
        </h1>
      </div>

      {/* Active Security Posture */}
      <div className="luxury-card p-7">
        <div className="mb-4 flex items-center gap-2.5 text-[#C9A45C]">
          <ShieldCheck className="h-4 w-4" />
          <p className="font-mono text-[10px] uppercase tracking-[0.24em]">
            Security Posture Checklist
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {protections.map((p) => (
            <div
              key={p.label}
              className={`flex items-center gap-2 border px-3 py-2 text-[11px] ${
                p.active
                  ? 'border-[#C9A45C]/30 bg-[#C9A45C]/5 text-[#E8D9B5]'
                  : 'border-amber-400/35 bg-amber-950/15 text-amber-200'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  p.active ? 'bg-[#C9A45C]' : 'bg-amber-400'
                }`}
              />
              {p.label}
            </div>
          ))}
        </div>
      </div>

      {/* Two-Factor Authentication (TOTP) */}
      <div className="luxury-card space-y-5 p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[#C9A45C]">
            <Smartphone className="h-4 w-4" />
            <p className="font-mono text-[10px] uppercase tracking-[0.24em]">
              Two-Factor Authentication (Authenticator App)
            </p>
          </div>
          <span
            className={`border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.2em] ${
              twoFa?.enabled
                ? 'border-[#25D366]/45 bg-[#25D366]/10 text-[#B7F4CC]'
                : 'border-amber-400/40 bg-amber-950/20 text-amber-200'
            }`}
          >
            {twoFa?.enabled ? `Enabled · ${twoFa.recoveryCodesRemaining} recovery left` : 'Disabled'}
          </span>
        </div>

        {recoveryCodes && (
          <div className="border border-[#C9A45C]/50 bg-[#C9A45C]/10 p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#E8D9B5]">
              <ShieldAlert className="h-4 w-4 text-[#C9A45C]" />
              Save these single-use recovery codes now — they will not be shown again:
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {recoveryCodes.map((code) => (
                <code
                  key={code}
                  className="border border-[#C9A45C]/30 bg-[#090909] px-2.5 py-1.5 text-center font-mono text-xs text-[#E8D9B5]"
                >
                  {code}
                </code>
              ))}
            </div>
          </div>
        )}

        {!twoFa?.enabled && !setupSecret && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-xl text-xs leading-relaxed text-[#929292]">
              Protect your owner portal with Google Authenticator, Authy, 1Password, or Microsoft
              Authenticator. Adds a rotating 6-digit code check on every sign-in.
            </p>
            <button
              type="button"
              disabled={twoFaBusy}
              onClick={start2faSetup}
              className="bg-[#C9A45C] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#090909] hover:bg-[#E8D9B5] disabled:opacity-60"
            >
              Enable 2FA
            </button>
          </div>
        )}

        {!twoFa?.enabled && setupSecret && (
          <form onSubmit={enable2fa} className="space-y-4 border-t border-[#F5F0E8]/8 pt-4">
            <p className="text-xs leading-relaxed text-[#C8C2B8]">
              Add this setup key manually to your authenticator app (Time-based / TOTP, 6 digits,
              30-second period), then enter the 6-digit code it generates:
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <code className="border border-[#C9A45C]/40 bg-[#090909] px-4 py-2 font-mono text-xs tracking-[0.16em] text-[#E8D9B5]">
                {setupSecret}
              </code>
              <button
                type="button"
                onClick={copySecret}
                className="inline-flex items-center gap-1.5 border border-[#F5F0E8]/15 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#E8D9B5] hover:border-[#C9A45C]"
              >
                {copiedSecret ? <Check className="h-3 w-3 text-[#C9A45C]" /> : <Copy className="h-3 w-3" />}
                {copiedSecret ? 'Copied' : 'Copy Key'}
              </button>
              {setupUri && (
                <a
                  href={setupUri}
                  className="border border-[#C9A45C]/35 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#C9A45C] hover:border-[#C9A45C]"
                >
                  Open in App
                </a>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <input
                type="text"
                required
                pattern="\d{6}"
                maxLength={6}
                placeholder="6-digit code"
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ''))}
                className="luxury-input w-44 text-center font-mono tracking-[0.25em]"
              />
              <button
                type="submit"
                disabled={twoFaBusy}
                className="bg-[#C9A45C] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#090909] hover:bg-[#E8D9B5] disabled:opacity-60"
              >
                Verify &amp; Activate
              </button>
              <button
                type="button"
                onClick={() => {
                  setSetupSecret(null);
                  setSetupUri(null);
                }}
                className="px-3 py-2 text-xs text-[#929292] hover:text-[#F5F0E8]"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {twoFa?.enabled && (
          <form
            onSubmit={disable2fa}
            className="flex flex-wrap items-center gap-3 border-t border-[#F5F0E8]/8 pt-4"
          >
            <input
              type="password"
              required
              placeholder="Confirm current password to disable 2FA"
              value={disablePassword}
              onChange={(e) => setDisablePassword(e.target.value)}
              className="luxury-input max-w-xs"
            />
            <button
              type="submit"
              disabled={twoFaBusy}
              className="border border-red-400/40 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-red-300 hover:bg-red-950/30"
            >
              Disable 2FA
            </button>
          </form>
        )}
      </div>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="luxury-card space-y-4 p-7">
        <div className="flex items-center gap-2.5 text-[#C9A45C]">
          <KeyRound className="h-4 w-4" />
          <p className="font-mono text-[10px] uppercase tracking-[0.24em]">Change Password</p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <input
            type="password"
            required
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="luxury-input"
          />
          <input
            type="password"
            required
            placeholder="New password (min 10 chars)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="luxury-input"
          />
          <input
            type="password"
            required
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="luxury-input"
          />
        </div>
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="bg-[#C9A45C] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#090909] hover:bg-[#E8D9B5] disabled:opacity-60"
          >
            {saving ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      {/* Active Sessions */}
      <div className="luxury-card space-y-5 p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-[#C9A45C]">
            <ShieldCheck className="h-4 w-4" />
            <p className="font-mono text-[10px] uppercase tracking-[0.24em]">Active Sessions</p>
          </div>
          {sessions.length > 1 && (
            <button
              type="button"
              onClick={revokeOthers}
              className="border border-red-400/35 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-red-300 hover:bg-red-950/30"
            >
              Sign Out Other Devices
            </button>
          )}
        </div>

        <div className="divide-y divide-[#F5F0E8]/8">
          {sessions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs">
              <div>
                <p className="text-[#F5F0E8]">
                  {s.isCurrent ? (
                    <span className="mr-2 border border-[#C9A45C]/45 bg-[#C9A45C]/10 px-2 py-0.5 font-mono text-[9px] uppercase text-[#C9A45C]">
                      Current Session
                    </span>
                  ) : null}
                  {s.userAgent || 'Browser Session'}
                </p>
                <p className="mt-1 font-mono text-[10px] text-[#929292]">
                  IP: {s.ipAddress || 'unknown'} &middot; Last active: {formatDate(s.lastSeenAt)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-[10px] text-[#929292]">ID: {s.id}</span>
                {!s.isCurrent && (
                  <button
                    type="button"
                    onClick={() => revokeSession(s.id)}
                    aria-label={`Revoke session ${s.id}`}
                    className="border border-[#F5F0E8]/12 p-1.5 text-[#929292] hover:border-red-400/50 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Security Audit Log */}
      <div className="luxury-card space-y-4 p-7">
        <div className="flex items-center gap-2.5 text-[#C9A45C]">
          <Activity className="h-4 w-4" />
          <p className="font-mono text-[10px] uppercase tracking-[0.24em]">
            Security Audit Log (Latest {auditLogs.length})
          </p>
        </div>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-[#929292]">No security events recorded yet.</p>
        ) : (
          <div className="max-h-72 overflow-y-auto divide-y divide-[#F5F0E8]/8 pr-1">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                      log.severity === 'critical'
                        ? 'border-red-500/50 text-red-300'
                        : log.severity === 'warning'
                        ? 'border-amber-400/45 text-amber-200'
                        : 'border-[#C9A45C]/30 text-[#C9A45C]'
                    }`}
                  >
                    {log.severity}
                  </span>
                  <span className="font-mono text-[#F5F0E8]">{log.eventType}</span>
                  {log.details && <span className="text-[#929292]">— {log.details}</span>}
                </div>
                <span className="font-mono text-[10px] text-[#929292]">
                  {log.ipAddress || 'local'} &middot; {formatDate(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Server-side Supabase Connection Status (no keys ever exposed) */}
      <div className="luxury-card space-y-4 p-7">
        <div className="flex items-center gap-2.5 text-[#C9A45C]">
          <Database className="h-4 w-4" />
          <p className="font-mono text-[10px] uppercase tracking-[0.24em]">
            Backend Database &amp; Supabase Sync
          </p>
        </div>
        {supaStatus ? (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap gap-3">
              <span className="border border-[#C9A45C]/30 px-2.5 py-1 font-mono text-[10px] uppercase text-[#E8D9B5]">
                Mode: {supaStatus.mode}
              </span>
              <span
                className={`border px-2.5 py-1 font-mono text-[10px] uppercase ${
                  supaStatus.hasUrl
                    ? 'border-[#25D366]/40 text-[#B7F4CC]'
                    : 'border-amber-400/40 text-amber-200'
                }`}
              >
                URL: {supaStatus.hasUrl ? 'Set' : 'Missing'}
              </span>
              <span
                className={`border px-2.5 py-1 font-mono text-[10px] uppercase ${
                  supaStatus.hasSecretKey
                    ? 'border-[#25D366]/40 text-[#B7F4CC]'
                    : 'border-amber-400/40 text-amber-200'
                }`}
              >
                Server Keys: {supaStatus.hasSecretKey ? 'Loaded (Protected)' : 'Not Set'}
              </span>
            </div>
            <p className="leading-relaxed text-[#929292]">{supaStatus.verification.message}</p>
          </div>
        ) : (
          <p className="text-xs text-[#929292]">Checking backend database status...</p>
        )}
      </div>
    </div>
  );
}
