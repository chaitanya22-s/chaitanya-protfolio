import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  ExternalLink,
  FolderKanban,
  GraduationCap,
  LogOut,
  Mail,
  Menu,
  Shield,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import type { OwnerInfo } from '../types';

export type AdminTabId =
  | 'overview'
  | 'profile'
  | 'skills'
  | 'education'
  | 'projects'
  | 'achievements'
  | 'contact'
  | 'messages'
  | 'security';

interface AdminLayoutProps {
  owner: OwnerInfo;
  activeTab: AdminTabId;
  onSelectTab: (tab: AdminTabId) => void;
  unreadMessages: number;
  onLogout: () => void;
  children: ReactNode;
}

const navItems: Array<{ id: AdminTabId; label: string; icon: typeof BarChart3 }> = [
  { id: 'overview', label: 'Overview', icon: BarChart3 },
  { id: 'profile', label: 'Identity & Portrait', icon: UserRound },
  { id: 'skills', label: 'Skills', icon: Sparkles },
  { id: 'education', label: 'Education', icon: GraduationCap },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'achievements', label: 'Achievements', icon: Award },
  { id: 'contact', label: 'Contact & Sections', icon: SlidersHorizontal },
  { id: 'messages', label: 'Messages Inbox', icon: Mail },
  { id: 'security', label: 'Security', icon: Shield },
];

export function AdminLayout({
  owner,
  activeTab,
  onSelectTab,
  unreadMessages,
  onLogout,
  children,
}: AdminLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const select = (tab: AdminTabId) => {
    onSelectTab(tab);
    setSidebarOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0C0C0B] border-r border-[#C9A45C]/15">
      <div>
        <div className="border-b border-[#F5F0E8]/8 px-6 py-6">
          <p className="font-serif text-2xl tracking-[0.16em] text-[#E8D9B5]">
            SC<span className="text-[#C9A45C]">.</span>
          </p>
          <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.28em] text-[#C9A45C]">
            Owner Dashboard
          </p>
        </div>

        <nav className="space-y-1 p-4" aria-label="Dashboard sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => select(item.id)}
                className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs tracking-[0.06em] transition-all ${
                  active
                    ? 'border border-[#C9A45C]/45 bg-[#C9A45C]/12 text-[#E8D9B5]'
                    : 'border border-transparent text-[#929292] hover:bg-[#F5F0E8]/[0.03] hover:text-[#F5F0E8]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className={`h-4 w-4 ${active ? 'text-[#C9A45C]' : 'text-[#929292]'}`} />
                  {item.label}
                </span>
                {item.id === 'messages' && unreadMessages > 0 && (
                  <span className="bg-[#C9A45C] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#090909]">
                    {unreadMessages}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#F5F0E8]/8 p-5 space-y-3">
        <div className="px-1">
          <p className="truncate text-xs font-medium text-[#E8D9B5]">{owner.displayName}</p>
          <p className="truncate font-mono text-[10px] text-[#929292]">{owner.email}</p>
        </div>
        <div className="flex flex-col gap-2">
          <Link
            to="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 border border-[#C9A45C]/30 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#E8D9B5] transition-colors hover:border-[#C9A45C] hover:bg-[#C9A45C]/10"
          >
            View Live Site
            <ExternalLink className="h-3 w-3" />
          </Link>
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center justify-center gap-2 border border-[#F5F0E8]/12 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292] transition-colors hover:border-red-400/50 hover:text-red-300"
          >
            <LogOut className="h-3 w-3" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090909] text-[#F5F0E8]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebarContent}</aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#C9A45C]/15 bg-[#0C0C0B]/95 px-5 py-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="flex h-9 w-9 items-center justify-center border border-[#C9A45C]/30 text-[#E8D9B5]"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="font-serif text-xl tracking-[0.14em] text-[#E8D9B5]">
            SC<span className="text-[#C9A45C]">.</span> Admin
          </span>
        </div>
        <Link
          to="/"
          className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#C9A45C]"
        >
          Live Site
        </Link>
      </header>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="relative z-10 w-64 max-w-[82vw]">{sidebarContent}</div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="flex-1 bg-[#090909]/80 backdrop-blur-sm"
          >
            <X className="ml-auto mr-5 mt-5 h-6 w-6 text-[#F5F0E8]" />
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 lg:px-12 lg:py-12">{children}</div>
      </main>
    </div>
  );
}
