import { Award, Download, Eye, FolderKanban, Mail, Users } from 'lucide-react';
import type { AdminOverviewResponse } from '../types';
import type { AdminTabId } from './AdminLayout';

interface OverviewTabProps {
  data: AdminOverviewResponse;
  onNavigate: (tab: AdminTabId) => void;
}

export function OverviewTab({ data, onNavigate }: OverviewTabProps) {
  const { analytics } = data;
  const maxDaily = Math.max(1, ...analytics.dailyViews.map((d) => d.count));

  const kpis = [
    { label: 'Total Views', value: analytics.totalViews, icon: Eye },
    { label: 'Views (7 Days)', value: analytics.views7d, icon: Users },
    { label: 'Unique (30 Days)', value: analytics.uniqueVisitors30d, icon: Users },
    { label: 'Certificate Previews', value: analytics.certPreviews, icon: Award },
    { label: 'Certificate Downloads', value: analytics.certDownloads, icon: Download },
    { label: 'Unread Messages', value: analytics.unreadMessages, icon: Mail },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#F5F0E8]/8 pb-6">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C9A45C]">
            Analytics &amp; Status
          </p>
          <h1 className="mt-1 font-serif text-4xl font-light text-[#F5F0E8]">
            Portfolio Overview
          </h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('achievements')}
            className="inline-flex items-center gap-2 bg-[#C9A45C] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#090909] transition-colors hover:bg-[#E8D9B5]"
          >
            <Award className="h-3.5 w-3.5" />
            Add Achievement
          </button>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="inline-flex items-center gap-2 border border-[#C9A45C]/45 px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#E8D9B5] transition-colors hover:border-[#C9A45C] hover:bg-[#C9A45C]/10"
          >
            <FolderKanban className="h-3.5 w-3.5" />
            Manage Projects
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="luxury-card p-6">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]">
                  {kpi.label}
                </p>
                <Icon className="h-4 w-4 text-[#C9A45C]/75" />
              </div>
              <p className="mt-4 font-serif text-4xl font-light text-[#E8D9B5]">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      {/* Content Readiness Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="luxury-card p-7">
          <p className="mb-5 font-mono text-[10px] uppercase tracking-[0.26em] text-[#C9A45C]">
            Content Inventory
          </p>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-[#F5F0E8]/8 pb-3">
              <span className="text-[#929292]">Hero Portrait</span>
              <span className={data.profile.portraitUrl ? 'text-[#C9A45C]' : 'text-[#E8D9B5]/60'}>
                {data.profile.portraitUrl ? 'Uploaded' : 'Placeholder Active'}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#F5F0E8]/8 pb-3">
              <span className="text-[#929292]">Published Skills</span>
              <span className="font-mono text-[#F5F0E8]">
                {data.skills.filter((s) => s.isPublished).length} / {data.skills.length}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#F5F0E8]/8 pb-3">
              <span className="text-[#929292]">Education Entries</span>
              <span className="font-mono text-[#F5F0E8]">
                {data.education.filter((e) => e.isPublished).length} / {data.education.length}
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-[#F5F0E8]/8 pb-3">
              <span className="text-[#929292]">Projects</span>
              <span className="font-mono text-[#F5F0E8]">
                {data.projects.filter((p) => p.isPublished).length} published / {data.projects.length} total
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#929292]">Achievements &amp; Certificates</span>
              <span className="font-mono text-[#F5F0E8]">
                {data.achievements.filter((a) => a.isPublished).length} published / {data.achievements.length} total
              </span>
            </div>
          </div>
        </div>

        {/* 7-Day Activity Chart */}
        <div className="luxury-card p-7">
          <p className="mb-5 font-mono text-[10px] uppercase tracking-[0.26em] text-[#C9A45C]">
            Recent Page Views (7 Days)
          </p>
          {analytics.dailyViews.length === 0 ? (
            <div className="flex h-36 items-center justify-center border border-[#F5F0E8]/8 text-xs text-[#929292]">
              Traffic will appear here as visitors browse your portfolio.
            </div>
          ) : (
            <div className="flex h-36 items-end gap-3 pt-4">
              {analytics.dailyViews.map((d) => {
                const heightPct = Math.max(8, Math.round((d.count / maxDaily) * 100));
                return (
                  <div key={d.day} className="flex flex-1 flex-col items-center gap-2">
                    <span className="font-mono text-[10px] text-[#E8D9B5]">{d.count}</span>
                    <div
                      style={{ height: `${heightPct}%` }}
                      className="w-full max-w-[36px] bg-gradient-to-t from-[#C9A45C]/40 to-[#C9A45C]"
                    />
                    <span className="font-mono text-[9px] text-[#929292]">{d.day.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
