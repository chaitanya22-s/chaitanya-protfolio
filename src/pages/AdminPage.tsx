import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ServerOff } from 'lucide-react';
import { AchievementsTab } from '../admin/AchievementsTab';
import { AdminAuth } from '../admin/AdminAuth';
import { AdminLayout, type AdminTabId } from '../admin/AdminLayout';
import { ContactTab } from '../admin/ContactTab';
import { EducationTab } from '../admin/EducationTab';
import { MessagesTab } from '../admin/MessagesTab';
import { OverviewTab } from '../admin/OverviewTab';
import { ProfileTab } from '../admin/ProfileTab';
import { ProjectsTab } from '../admin/ProjectsTab';
import { SecurityTab } from '../admin/SecurityTab';
import { SkillsTab } from '../admin/SkillsTab';
import { ApiError, api } from '../lib/api';
import type { AdminOverviewResponse, AuthStatusResponse, OwnerInfo } from '../types';

export function AdminPage() {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [backendOffline, setBackendOffline] = useState(false);
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [toast, setToast] = useState<{ msg: string; isError: boolean } | null>(null);
  const [loading, setLoading] = useState(true);

  const notify = useCallback((msg: string, isError = false) => {
    setToast({ msg, isError });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 4200);
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      const res = await api.get<AdminOverviewResponse>('/api/admin/overview');
      setOverview(res);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthStatus((prev) =>
          prev ? { ...prev, authenticated: false, owner: null } : { hasOwner: true, authenticated: false, owner: null }
        );
        setOverview(null);
      } else {
        notify(err instanceof Error ? err.message : 'Unable to load dashboard.', true);
      }
    }
  }, [notify]);

  useEffect(() => {
    api
      .get<AuthStatusResponse>('/api/auth/status')
      .then(async (status) => {
        setAuthStatus(status);
        if (status.authenticated) {
          await loadOverview();
        }
      })
      .catch(() => {
        setBackendOffline(true);
        setAuthStatus({ hasOwner: true, authenticated: false, owner: null });
      })
      .finally(() => setLoading(false));
  }, [loadOverview]);

  const handleAuthenticated = async (owner: OwnerInfo) => {
    setAuthStatus({ hasOwner: true, authenticated: true, owner });
    await loadOverview();
  };

  const handleLogout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch {
      // Clear UI state regardless
    }
    setAuthStatus({ hasOwner: true, authenticated: false, owner: null });
    setOverview(null);
  };

  if (loading || !authStatus) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090909] font-mono text-[11px] uppercase tracking-[0.3em] text-[#C9A45C]">
        Verifying Session...
      </div>
    );
  }

  if (backendOffline) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#090909] px-6 py-16 text-center text-[#F5F0E8]">
        <div className="ambient-spotlight pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="luxury-card relative z-10 max-w-lg space-y-5 p-9 sm:p-11">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#C9A45C]/40 bg-[#C9A45C]/5 text-[#C9A45C]">
            <ServerOff className="h-6 w-6 stroke-[1.5]" />
          </div>
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#C9A45C]">
            Backend Required
          </p>
          <h1 className="font-serif text-3xl font-light text-[#F5F0E8]">
            Owner Backend Not Connected
          </h1>
          <p className="text-xs leading-relaxed text-[#929292]">
            This host is currently serving only the static frontend, so owner sign-in, setup tokens,
            password resets, and uploads cannot run here.
          </p>
          <div className="border border-[#C9A45C]/25 bg-[#090909]/70 p-4 text-left text-xs leading-relaxed text-[#E8D9B5]/90 space-y-2">
            <p>
              <strong className="text-[#C9A45C]">Localhost:</strong> Open{' '}
              <code className="font-mono">http://localhost:3001/admin</code> to complete setup or
              sign in.
            </p>
            <p>
              <strong className="text-[#C9A45C]">Online Hosting:</strong> Deploy this repo as a
              Node.js web service (e.g. Render using <code className="font-mono">render.yaml</code>)
              so <code className="font-mono">/api/*</code> is active.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/"
              className="inline-flex items-center gap-2 border border-[#F5F0E8]/15 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#E8D9B5] hover:border-[#C9A45C]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Portfolio
            </Link>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="bg-[#C9A45C] px-5 py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-[#090909] hover:bg-[#E8D9B5]"
            >
              Retry Connection
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!authStatus.authenticated || !authStatus.owner) {
    return (
      <AdminAuth
        hasOwner={authStatus.hasOwner}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (!overview) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#090909] font-mono text-[11px] uppercase tracking-[0.3em] text-[#E8D9B5]">
        Loading Control Room...
      </div>
    );
  }

  return (
    <AdminLayout
      owner={authStatus.owner}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      unreadMessages={overview.analytics.unreadMessages}
      onLogout={handleLogout}
    >
      {toast && (
        <div
          role="status"
          className={`fixed bottom-6 right-6 z-50 border px-5 py-3 text-xs shadow-2xl backdrop-blur-md ${
            toast.isError
              ? 'border-red-500/45 bg-red-950/90 text-red-100'
              : 'border-[#C9A45C]/50 bg-[#141412]/95 text-[#E8D9B5]'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {activeTab === 'overview' && <OverviewTab data={overview} onNavigate={setActiveTab} />}
      {activeTab === 'profile' && (
        <ProfileTab profile={overview.profile} onUpdated={loadOverview} notify={notify} />
      )}
      {activeTab === 'skills' && (
        <SkillsTab skills={overview.skills} onUpdated={loadOverview} notify={notify} />
      )}
      {activeTab === 'education' && (
        <EducationTab education={overview.education} onUpdated={loadOverview} notify={notify} />
      )}
      {activeTab === 'projects' && (
        <ProjectsTab projects={overview.projects} onUpdated={loadOverview} notify={notify} />
      )}
      {activeTab === 'achievements' && (
        <AchievementsTab
          achievements={overview.achievements}
          onUpdated={loadOverview}
          notify={notify}
        />
      )}
      {activeTab === 'contact' && (
        <ContactTab profile={overview.profile} onUpdated={loadOverview} notify={notify} />
      )}
      {activeTab === 'messages' && (
        <MessagesTab messages={overview.messages} onUpdated={loadOverview} notify={notify} />
      )}
      {activeTab === 'security' && <SecurityTab notify={notify} />}
    </AdminLayout>
  );
}
