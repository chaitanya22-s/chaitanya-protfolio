import { useEffect, useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import { api } from '../lib/api';
import type { ProfileData, SectionVisibility } from '../types';

interface ContactTabProps {
  profile: ProfileData;
  onUpdated: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

export function ContactTab({ profile, onUpdated, notify }: ContactTabProps) {
  const [contactEmail, setContactEmail] = useState(profile.contactEmail);
  const [contactPhone, setContactPhone] = useState(profile.contactPhone);
  const [whatsappNumber, setWhatsappNumber] = useState(profile.whatsappNumber || '');
  const [locationFull, setLocationFull] = useState(profile.locationFull);
  const [locationShort, setLocationShort] = useState(profile.locationShort);
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl);
  const [githubUrl, setGithubUrl] = useState(profile.githubUrl);
  const [visibility, setVisibility] = useState<SectionVisibility>(profile.sectionVisibility);
  const [savingContact, setSavingContact] = useState(false);
  const [savingVis, setSavingVis] = useState(false);

  useEffect(() => {
    setContactEmail(profile.contactEmail);
    setContactPhone(profile.contactPhone);
    setWhatsappNumber(profile.whatsappNumber || '');
    setLocationFull(profile.locationFull);
    setLocationShort(profile.locationShort);
    setLinkedinUrl(profile.linkedinUrl);
    setGithubUrl(profile.githubUrl);
    setVisibility(profile.sectionVisibility);
  }, [profile]);

  const saveContact = async (e: FormEvent) => {
    e.preventDefault();
    setSavingContact(true);
    try {
      await api.put('/api/admin/contact-settings', {
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        whatsappNumber: whatsappNumber.trim(),
        locationFull: locationFull.trim(),
        locationShort: locationShort.trim(),
        linkedinUrl: linkedinUrl.trim(),
        githubUrl: githubUrl.trim(),
      });
      await onUpdated();
      notify('Contact information & social links updated.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', true);
    } finally {
      setSavingContact(false);
    }
  };

  const saveVisibility = async () => {
    setSavingVis(true);
    try {
      await api.put('/api/admin/visibility', visibility);
      await onUpdated();
      notify('Section visibility updated on live portfolio.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', true);
    } finally {
      setSavingVis(false);
    }
  };

  const sectionLabels: Array<{ key: keyof SectionVisibility; label: string; desc: string }> = [
    { key: 'about', label: 'About Me', desc: 'Personal introduction & verified profile ledger.' },
    { key: 'skills', label: 'Technical Skills', desc: 'Interactive skill cards & category filter.' },
    { key: 'education', label: 'Education', desc: 'Vertical academic timeline.' },
    { key: 'projects', label: 'Projects', desc: 'Project showcase or Coming Soon state.' },
    { key: 'achievements', label: 'My Journey & Achievements', desc: 'Milestones & certificates showcase.' },
    { key: 'contact', label: 'Contact Section', desc: 'Email, phone, socials & message form.' },
  ];

  return (
    <div className="space-y-8">
      <div className="border-b border-[#F5F0E8]/8 pb-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C9A45C]">
          Configuration
        </p>
        <h1 className="mt-1 font-serif text-4xl font-light text-[#F5F0E8]">
          Contact Details &amp; Section Visibility
        </h1>
      </div>

      <form onSubmit={saveContact} className="luxury-card space-y-5 p-7">
        <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#C9A45C]">
          Contact &amp; Social Profiles
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              Email
            </label>
            <input required type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} className="luxury-input" />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              Phone
            </label>
            <input required value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="luxury-input" />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              WhatsApp Number (country code + digits, leave blank to hide)
            </label>
            <input
              placeholder="919440666983"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              className="luxury-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              Full Location
            </label>
            <input required value={locationFull} onChange={(e) => setLocationFull(e.target.value)} className="luxury-input" />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              Hero Corner Location
            </label>
            <input required value={locationShort} onChange={(e) => setLocationShort(e.target.value)} className="luxury-input" />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              LinkedIn Profile URL (leave blank to hide)
            </label>
            <input type="url" placeholder="https://www.linkedin.com/in/..." value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} className="luxury-input" />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
              GitHub Profile URL (leave blank to hide)
            </label>
            <input type="url" placeholder="https://github.com/..." value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} className="luxury-input" />
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={savingContact}
            className="inline-flex items-center gap-2 bg-[#C9A45C] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#090909] hover:bg-[#E8D9B5] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {savingContact ? 'Saving...' : 'Save Contact Settings'}
          </button>
        </div>
      </form>

      <div className="luxury-card space-y-5 p-7">
        <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#C9A45C]">
          Publish / Unpublish Portfolio Sections
        </p>
        <div className="divide-y divide-[#F5F0E8]/8">
          {sectionLabels.map((sec) => (
            <label key={sec.key} className="flex cursor-pointer items-center justify-between gap-4 py-4">
              <div>
                <p className="font-serif text-xl text-[#F5F0E8]">{sec.label}</p>
                <p className="text-xs text-[#929292]">{sec.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={Boolean(visibility[sec.key])}
                onChange={(e) =>
                  setVisibility((prev) => ({ ...prev, [sec.key]: e.target.checked }))
                }
                className="h-4 w-4 accent-[#C9A45C]"
              />
            </label>
          ))}
        </div>
        <div className="flex justify-end pt-2">
          <button
            type="button"
            disabled={savingVis}
            onClick={saveVisibility}
            className="inline-flex items-center gap-2 border border-[#C9A45C] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#E8D9B5] hover:bg-[#C9A45C] hover:text-[#090909] disabled:opacity-60"
          >
            {savingVis ? 'Updating...' : 'Apply Section Visibility'}
          </button>
        </div>
      </div>
    </div>
  );
}
