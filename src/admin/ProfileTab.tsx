import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Camera, Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import type { AboutFact, ProfileData, UploadedFileResponse } from '../types';

interface ProfileTabProps {
  profile: ProfileData;
  onUpdated: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

export function ProfileTab({ profile, onUpdated, notify }: ProfileTabProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [heroLabel, setHeroLabel] = useState(profile.heroLabel);
  const [heroHeadline, setHeroHeadline] = useState(profile.heroHeadline);
  const [ownerName, setOwnerName] = useState(profile.ownerName);
  const [fullName, setFullName] = useState(profile.fullName);
  const [supportingText, setSupportingText] = useState(profile.supportingText);
  const [tagline, setTagline] = useState(profile.tagline);
  const [locationShort, setLocationShort] = useState(profile.locationShort);
  const [locationFull, setLocationFull] = useState(profile.locationFull);
  const [aboutEyebrow, setAboutEyebrow] = useState(profile.aboutEyebrow);
  const [aboutTitle, setAboutTitle] = useState(profile.aboutTitle);
  const [paragraphs, setParagraphs] = useState<string[]>(profile.aboutParagraphs);
  const [facts, setFacts] = useState<AboutFact[]>(profile.aboutFacts);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setHeroLabel(profile.heroLabel);
    setHeroHeadline(profile.heroHeadline);
    setOwnerName(profile.ownerName);
    setFullName(profile.fullName);
    setSupportingText(profile.supportingText);
    setTagline(profile.tagline);
    setLocationShort(profile.locationShort);
    setLocationFull(profile.locationFull);
    setAboutEyebrow(profile.aboutEyebrow);
    setAboutTitle(profile.aboutTitle);
    setParagraphs(profile.aboutParagraphs);
    setFacts(profile.aboutFacts);
  }, [profile]);

  const handlePortraitUpload = async (file: File) => {
    setUploading(true);
    try {
      await api.upload<UploadedFileResponse>('/api/admin/portrait', file);
      await onUpdated();
      notify('Hero portrait updated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Portrait upload failed.', true);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleRemovePortrait = async () => {
    setUploading(true);
    try {
      await api.delete('/api/admin/portrait');
      await onUpdated();
      notify('Portrait removed. Architectural placeholder restored.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to remove portrait.', true);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/api/admin/profile', {
        heroLabel,
        heroHeadline,
        ownerName,
        fullName,
        supportingText,
        tagline,
        locationShort,
        locationFull,
        aboutEyebrow,
        aboutTitle,
        aboutParagraphs: paragraphs.map((p) => p.trim()).filter(Boolean),
        aboutFacts: facts.filter((f) => f.label.trim() && f.value.trim()),
      });
      await onUpdated();
      notify('Identity & About section saved.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#F5F0E8]/8 pb-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C9A45C]">
          Brand Identity
        </p>
        <h1 className="mt-1 font-serif text-4xl font-light text-[#F5F0E8]">
          Identity, Portrait &amp; About Me
        </h1>
      </div>

      {/* Portrait Upload Card */}
      <div className="luxury-card flex flex-col gap-6 p-7 sm:flex-row sm:items-center">
        <div className="aspect-[3/4] w-36 shrink-0 overflow-hidden border border-[#C9A45C]/35 bg-[#121110]">
          {profile.portraitUrl ? (
            <img
              src={profile.portraitUrl}
              alt="Current owner portrait"
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center font-serif text-3xl text-[#C9A45C]/70">
              SC
            </div>
          )}
        </div>
        <div className="space-y-3">
          <h2 className="font-serif text-2xl text-[#F5F0E8]">Personal Hero Portrait</h2>
          <p className="max-w-lg text-xs leading-relaxed text-[#929292]">
            Upload a high-resolution vertical portrait (PNG, JPG, or WebP, max 5 MB). It will be
            positioned overlapping the oversized hero typography.
          </p>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handlePortraitUpload(f);
            }}
          />
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 bg-[#C9A45C] px-4 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#090909] transition-colors hover:bg-[#E8D9B5] disabled:opacity-60"
            >
              <Camera className="h-3.5 w-3.5" />
              {uploading ? 'Uploading...' : profile.portraitUrl ? 'Replace Portrait' : 'Upload Portrait'}
            </button>
            {profile.portraitUrl && (
              <button
                type="button"
                disabled={uploading}
                onClick={handleRemovePortrait}
                className="inline-flex items-center gap-2 border border-red-400/35 px-4 py-2.5 text-[10px] uppercase tracking-[0.2em] text-red-300 transition-colors hover:bg-red-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Text & Bio Form */}
      <form onSubmit={handleSave} className="luxury-card space-y-6 p-7">
        <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#C9A45C]">
          Hero Typography
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              Top Label
            </label>
            <input value={heroLabel} onChange={(e) => setHeroLabel(e.target.value)} className="luxury-input" />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              Oversized Background Word
            </label>
            <input value={heroHeadline} onChange={(e) => setHeroHeadline(e.target.value)} className="luxury-input" />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              Hero Heading Name
            </label>
            <input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="luxury-input" />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              Full Legal Name
            </label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="luxury-input" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              Supporting Text
            </label>
            <input value={supportingText} onChange={(e) => setSupportingText(e.target.value)} className="luxury-input" />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              Tagline
            </label>
            <input value={tagline} onChange={(e) => setTagline(e.target.value)} className="luxury-input" />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              Hero Corner Location
            </label>
            <input value={locationShort} onChange={(e) => setLocationShort(e.target.value)} className="luxury-input" />
          </div>
        </div>

        <div className="border-t border-[#F5F0E8]/8 pt-6 space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#C9A45C]">
            About Me Section
          </p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
                Eyebrow
              </label>
              <input value={aboutEyebrow} onChange={(e) => setAboutEyebrow(e.target.value)} className="luxury-input" />
            </div>
            <div>
              <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
                Location Full
              </label>
              <input value={locationFull} onChange={(e) => setLocationFull(e.target.value)} className="luxury-input" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
                About Title
              </label>
              <input value={aboutTitle} onChange={(e) => setAboutTitle(e.target.value)} className="luxury-input" />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
                Bio Paragraphs
              </label>
              <button
                type="button"
                onClick={() => setParagraphs((p) => [...p, ''])}
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#C9A45C] hover:text-[#E8D9B5]"
              >
                <Plus className="h-3 w-3" /> Add Paragraph
              </button>
            </div>
            {paragraphs.map((p, idx) => (
              <div key={idx} className="flex gap-2">
                <textarea
                  rows={3}
                  value={p}
                  onChange={(e) =>
                    setParagraphs((list) => list.map((item, i) => (i === idx ? e.target.value : item)))
                  }
                  className="luxury-input"
                />
                {paragraphs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setParagraphs((list) => list.filter((_, i) => i !== idx))}
                    className="border border-[#F5F0E8]/12 px-3 text-[#929292] hover:border-red-400/50 hover:text-red-300"
                    aria-label="Remove paragraph"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <label className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
                Verified Profile Facts
              </label>
              <button
                type="button"
                onClick={() => setFacts((f) => [...f, { label: '', value: '' }])}
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#C9A45C] hover:text-[#E8D9B5]"
              >
                <Plus className="h-3 w-3" /> Add Fact
              </button>
            </div>
            {facts.map((fact, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_2fr_auto]">
                <input
                  placeholder="Label"
                  value={fact.label}
                  onChange={(e) =>
                    setFacts((list) => list.map((f, i) => (i === idx ? { ...f, label: e.target.value } : f)))
                  }
                  className="luxury-input"
                />
                <input
                  placeholder="Value"
                  value={fact.value}
                  onChange={(e) =>
                    setFacts((list) => list.map((f, i) => (i === idx ? { ...f, value: e.target.value } : f)))
                  }
                  className="luxury-input"
                />
                <button
                  type="button"
                  onClick={() => setFacts((list) => list.filter((_, i) => i !== idx))}
                  className="border border-[#F5F0E8]/12 px-3 py-2 text-[#929292] hover:border-red-400/50 hover:text-red-300"
                  aria-label="Remove fact"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end border-t border-[#F5F0E8]/8 pt-6">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-[#C9A45C] px-6 py-3 text-[10px] font-medium uppercase tracking-[0.24em] text-[#090909] transition-colors hover:bg-[#E8D9B5] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
