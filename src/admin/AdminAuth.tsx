import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import type { OwnerInfo } from '../types';

type AuthMode = 'login' | 'setup' | 'forgot' | 'reset';

interface AdminAuthProps {
  hasOwner: boolean;
  onAuthenticated: (owner: OwnerInfo) => void;
}

export function AdminAuth({ hasOwner, onAuthenticated }: AdminAuthProps) {
  const [mode, setMode] = useState<AuthMode>(hasOwner ? 'login' : 'setup');
  const [setupToken, setSetupToken] = useState('');
  const [displayName, setDisplayName] = useState('Lakshmi Ramana Sai Chaitanya');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setRequiresTwoFactor(false);
    setTotpCode('');
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === 'setup') {
        const res = await api.post<{ owner: OwnerInfo }>('/api/auth/setup', {
          setupToken: setupToken.trim(),
          email: email.trim(),
          displayName: displayName.trim(),
          password,
        });
        onAuthenticated(res.owner);
      } else if (mode === 'login') {
        const res = await api.post<{ owner?: OwnerInfo; requiresTwoFactor?: boolean }>(
          '/api/auth/login',
          {
            email: email.trim(),
            password,
            totpCode: requiresTwoFactor ? totpCode.trim() : '',
          }
        );
        if (res.requiresTwoFactor) {
          setRequiresTwoFactor(true);
          setNotice('Enter the 6-digit code from your authenticator app (or a recovery code).');
          return;
        }
        if (res.owner) {
          onAuthenticated(res.owner);
        }
      } else if (mode === 'forgot') {
        const res = await api.post<{ ok: boolean; message: string }>('/api/auth/forgot-password', {
          email: email.trim(),
        });
        setNotice(res.message);
        setMode('reset');
      } else if (mode === 'reset') {
        const res = await api.post<{ ok: boolean; message: string }>('/api/auth/reset-password', {
          token: resetToken.trim(),
          newPassword,
        });
        setNotice(res.message);
        setPassword('');
        setResetToken('');
        setNewPassword('');
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#090909] px-6 py-16 text-[#F5F0E8]">
      <div className="ambient-spotlight pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className="film-grain" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-md">
        <Link
          to="/"
          className="mb-8 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.26em] text-[#929292] transition-colors hover:text-[#E8D9B5]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Portfolio
        </Link>

        <div className="luxury-card relative p-8 sm:p-10">
          <span className="pointer-events-none absolute left-0 top-0 h-px w-20 bg-[#C9A45C]" />
          <span className="pointer-events-none absolute left-0 top-0 h-20 w-px bg-[#C9A45C]" />

          <div className="mb-8 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center border border-[#C9A45C]/40 bg-[#C9A45C]/5 text-[#C9A45C]">
              {mode === 'setup' ? (
                <ShieldCheck className="h-5 w-5" />
              ) : mode === 'forgot' || mode === 'reset' ? (
                <KeyRound className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </div>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C9A45C]">
                Private Control Room
              </p>
              <h1 className="font-serif text-3xl font-light text-[#F5F0E8]">
                {mode === 'setup'
                  ? 'Owner Setup'
                  : mode === 'forgot'
                  ? 'Reset Password'
                  : mode === 'reset'
                  ? 'Enter Reset Token'
                  : 'Owner Sign In'}
              </h1>
            </div>
          </div>

          {mode === 'setup' && (
            <div className="mb-6 border border-[#C9A45C]/25 bg-[#C9A45C]/5 p-4 text-xs leading-relaxed text-[#E8D9B5]/90">
              No owner account exists yet. Enter the one-time setup token displayed in the server
              terminal (or saved at <code className="font-mono text-[#C9A45C]">server/data/.setup-token</code>)
              to register your private account. Once created, setup locks permanently.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'setup' && (
              <>
                <div>
                  <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]">
                    One-Time Setup Token
                  </label>
                  <input
                    type="text"
                    required
                    value={setupToken}
                    onChange={(e) => setSetupToken(e.target.value)}
                    placeholder="Paste token from server console"
                    className="luxury-input font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="luxury-input"
                  />
                </div>
              </>
            )}

            {(mode === 'login' || mode === 'setup' || mode === 'forgot') && (
              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]">
                  Owner Email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@example.com"
                  className="luxury-input"
                />
              </div>
            )}

            {(mode === 'login' || mode === 'setup') && !requiresTwoFactor && (
              <div>
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'setup' ? 'Min 10 chars, letters + numbers' : '••••••••••'}
                    className="luxury-input pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#929292] hover:text-[#E8D9B5]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'login' && requiresTwoFactor && (
              <div className="space-y-2">
                <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.22em] text-[#C9A45C]">
                  2FA Authenticator or Recovery Code
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  autoComplete="one-time-code"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="123456 or XXXXX-XXXXX"
                  className="luxury-input font-mono text-center text-base tracking-[0.2em]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setRequiresTwoFactor(false);
                    setTotpCode('');
                    setNotice(null);
                  }}
                  className="text-[11px] text-[#929292] hover:text-[#E8D9B5]"
                >
                  ← Change email or password
                </button>
              </div>
            )}

            {mode === 'reset' && (
              <>
                <div>
                  <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]">
                    Reset Token
                  </label>
                  <input
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Single-use token from email/server log"
                    className="luxury-input font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]">
                    New Password
                  </label>
                  <input
                    type="password"
                    required
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 10 chars, letters + numbers"
                    className="luxury-input"
                  />
                </div>
              </>
            )}

            {error && (
              <div
                role="alert"
                className="border border-red-500/35 bg-red-950/25 px-4 py-3 text-xs text-red-200"
              >
                {error}
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="border border-[#C9A45C]/40 bg-[#C9A45C]/10 px-4 py-3 text-xs text-[#E8D9B5]"
              >
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full bg-[#C9A45C] py-3.5 text-[11px] font-medium uppercase tracking-[0.26em] text-[#090909] transition-colors hover:bg-[#E8D9B5] disabled:opacity-60"
            >
              {loading
                ? 'Please wait...'
                : mode === 'setup'
                ? 'Create Owner Account'
                : mode === 'forgot'
                ? 'Request Reset Token'
                : mode === 'reset'
                ? 'Update Password'
                : requiresTwoFactor
                ? 'Verify & Sign In'
                : 'Sign In Securely'}
            </button>
          </form>

          {hasOwner && (
            <div className="mt-6 flex items-center justify-between border-t border-[#F5F0E8]/8 pt-5 text-[11px] text-[#929292]">
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="transition-colors hover:text-[#C9A45C]"
                >
                  Forgot password?
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="transition-colors hover:text-[#C9A45C]"
                >
                  Back to sign in
                </button>
              )}
              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  className="transition-colors hover:text-[#C9A45C]"
                >
                  Have a token?
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
