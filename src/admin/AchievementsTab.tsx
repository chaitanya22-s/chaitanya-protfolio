import { useRef, useState, type FormEvent } from 'react';
import { Download, Eye, EyeOff, FileUp, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { formatBytes } from '../lib/utils';
import {
  ACHIEVEMENT_CATEGORIES,
  type AchievementCategory,
  type AchievementItem,
  type UploadedFileResponse,
} from '../types';

interface AchievementsTabProps {
  achievements: AchievementItem[];
  onUpdated: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

export function AchievementsTab({ achievements, onUpdated, notify }: AchievementsTabProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [achievementDate, setAchievementDate] = useState('');
  const [organization, setOrganization] = useState('');
  const [category, setCategory] = useState<AchievementCategory>('Certifications');
  const [verificationUrl, setVerificationUrl] = useState('');
  const [allowDownload, setAllowDownload] = useState(false);
  const [isPublished, setIsPublished] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);
  const [certFileId, setCertFileId] = useState<string | null>(null);
  const [certLabel, setCertLabel] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setAchievementDate('');
    setOrganization('');
    setCategory('Certifications');
    setVerificationUrl('');
    setAllowDownload(false);
    setIsPublished(true);
    setSortOrder(0);
    setCertFileId(null);
    setCertLabel(null);
  };

  const startEdit = (a: AchievementItem) => {
    setEditingId(a.id);
    setTitle(a.title);
    setDescription(a.description);
    setAchievementDate(a.achievementDate);
    setOrganization(a.organization);
    setCategory(a.category);
    setVerificationUrl(a.verificationUrl);
    setAllowDownload(a.allowDownload);
    setIsPublished(Boolean(a.isPublished));
    setSortOrder(a.sortOrder);
    setCertFileId(a.certificateFileId || null);
    setCertLabel(
      a.certificateName
        ? `${a.certificateName}${a.certificateSize ? ` (${formatBytes(a.certificateSize)})` : ''}`
        : null
    );
  };

  const handleCertUpload = async (file: File) => {
    setUploading(true);
    try {
      const res = await api.upload<UploadedFileResponse>('/api/admin/uploads/certificate', file);
      setCertFileId(res.file.id);
      setCertLabel(`${res.file.originalName} (${formatBytes(res.file.byteSize)})`);
      notify('Certificate uploaded securely.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Certificate upload failed.', true);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        achievementDate: achievementDate.trim(),
        organization: organization.trim(),
        category,
        certificateFileId: certFileId,
        allowDownload,
        verificationUrl: verificationUrl.trim(),
        sortOrder: Number(sortOrder) || 0,
        isPublished,
      };
      if (editingId) {
        await api.put(`/api/admin/achievements/${editingId}`, payload);
        notify('Achievement updated.');
      } else {
        await api.post('/api/admin/achievements', payload);
        notify('Achievement added to your journey.');
      }
      reset();
      await onUpdated();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', true);
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (a: AchievementItem) => {
    try {
      await api.put(`/api/admin/achievements/${a.id}`, {
        title: a.title,
        description: a.description,
        achievementDate: a.achievementDate,
        organization: a.organization,
        category: a.category,
        certificateFileId: a.certificateFileId || null,
        allowDownload: a.allowDownload,
        verificationUrl: a.verificationUrl,
        sortOrder: a.sortOrder,
        isPublished: !a.isPublished,
      });
      await onUpdated();
      notify(a.isPublished ? 'Achievement hidden.' : 'Achievement published live.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', true);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this achievement and any unused certificate file?')) return;
    try {
      await api.delete(`/api/admin/achievements/${id}`);
      await onUpdated();
      notify('Achievement deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#F5F0E8]/8 pb-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C9A45C]">
          My Journey &amp; Achievements
        </p>
        <h1 className="mt-1 font-serif text-4xl font-light text-[#F5F0E8]">
          Achievements &amp; Certificates
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="luxury-card space-y-4 p-7">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#C9A45C]">
            {editingId ? 'Edit Achievement' : 'Add New Achievement'}
          </p>
          {editingId && (
            <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-xs text-[#929292] hover:text-[#F5F0E8]">
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input required placeholder="Achievement title" value={title} onChange={(e) => setTitle(e.target.value)} className="luxury-input" />
          <select value={category} onChange={(e) => setCategory(e.target.value as AchievementCategory)} className="luxury-input">
            {ACHIEVEMENT_CATEGORIES.map((c) => (
              <option key={c} value={c} className="bg-[#141414]">
                {c}
              </option>
            ))}
          </select>
          <input required placeholder="Organization or institution" value={organization} onChange={(e) => setOrganization(e.target.value)} className="luxury-input" />
          <input required placeholder="Date (e.g. Dec 2026)" value={achievementDate} onChange={(e) => setAchievementDate(e.target.value)} className="luxury-input" />
        </div>

        <textarea
          rows={3}
          placeholder="Description of the achievement, workshop, hackathon, or certification..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="luxury-input"
        />

        <input
          type="url"
          placeholder="Optional external verification URL (https://...)"
          value={verificationUrl}
          onChange={(e) => setVerificationUrl(e.target.value)}
          className="luxury-input"
        />

        {/* Certificate Image / PDF Upload */}
        <div className="flex flex-wrap items-center gap-4 border-t border-[#F5F0E8]/8 pt-4">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleCertUpload(f);
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 border border-[#C9A45C]/40 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#E8D9B5] hover:border-[#C9A45C]"
          >
            <FileUp className="h-3.5 w-3.5 text-[#C9A45C]" />
            {uploading ? 'Uploading...' : certFileId ? 'Replace Certificate' : 'Upload Certificate (Image / PDF)'}
          </button>
          {certLabel && (
            <div className="flex items-center gap-3 text-xs text-[#E8D9B5]">
              <span>{certLabel}</span>
              <button
                type="button"
                onClick={() => {
                  setCertFileId(null);
                  setCertLabel(null);
                }}
                className="text-red-300 hover:underline"
              >
                Remove
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#F5F0E8]/8 pt-4">
          <div className="flex flex-wrap gap-6">
            <label className="inline-flex items-center gap-2 text-xs text-[#E8D9B5]">
              <input type="checkbox" checked={allowDownload} onChange={(e) => setAllowDownload(e.target.checked)} className="accent-[#C9A45C]" />
              Allow visitors to download certificate
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-[#E8D9B5]">
              <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="accent-[#C9A45C]" />
              Publish on live site
            </label>
            <input
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="luxury-input w-24 py-1.5 text-xs"
              aria-label="Sort order"
              placeholder="Order"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-[#C9A45C] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#090909] hover:bg-[#E8D9B5] disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? 'Update Achievement' : 'Save Achievement'}
          </button>
        </div>
      </form>

      {achievements.length === 0 ? (
        <div className="luxury-card p-10 text-center text-sm text-[#929292]">
          No achievements added yet. Visitors currently see an elegant empty state under &ldquo;My Journey &amp; Achievements.&rdquo;
        </div>
      ) : (
        <div className="space-y-4">
          {achievements.map((a) => (
            <div key={a.id} className="luxury-card flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="border border-[#C9A45C]/30 px-2 py-0.5 font-mono text-[9px] uppercase text-[#C9A45C]">
                    {a.category}
                  </span>
                  <span className="font-mono text-[10px] text-[#929292]">{a.achievementDate}</span>
                  {a.certificateUrl && (
                    <span className="inline-flex items-center gap-1 font-mono text-[9px] uppercase text-[#E8D9B5]">
                      {a.allowDownload ? (
                        <>
                          <Download className="h-3 w-3 text-[#C9A45C]" /> Download On
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3 text-[#929292]" /> View Only
                        </>
                      )}
                    </span>
                  )}
                  {!a.isPublished && (
                    <span className="border border-[#F5F0E8]/15 px-2 py-0.5 font-mono text-[9px] uppercase text-[#929292]">
                      Hidden
                    </span>
                  )}
                </div>
                <h3 className="font-serif text-2xl text-[#F5F0E8]">{a.title}</h3>
                <p className="text-xs text-[#929292]">{a.organization}</p>
              </div>
              <div className="flex gap-2">
                {a.certificateUrl && (
                  <a
                    href={a.certificateUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-[#C9A45C]/35 px-3 py-2 font-mono text-[9px] uppercase tracking-[0.18em] text-[#E8D9B5] hover:border-[#C9A45C]"
                  >
                    Open File
                  </a>
                )}
                <button type="button" onClick={() => togglePublish(a)} className="border border-[#F5F0E8]/12 p-2 text-[#929292] hover:border-[#C9A45C] hover:text-[#E8D9B5]">
                  {a.isPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <button type="button" onClick={() => startEdit(a)} className="border border-[#F5F0E8]/12 p-2 text-[#929292] hover:border-[#C9A45C] hover:text-[#E8D9B5]">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => remove(a.id)} className="border border-[#F5F0E8]/12 p-2 text-[#929292] hover:border-red-400/50 hover:text-red-300">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
