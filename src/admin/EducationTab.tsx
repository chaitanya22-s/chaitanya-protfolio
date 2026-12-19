import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import type { EducationItem } from '../types';

interface EducationTabProps {
  education: EducationItem[];
  onUpdated: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

export function EducationTab({ education, onUpdated, notify }: EducationTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [degree, setDegree] = useState('');
  const [field, setField] = useState('');
  const [institution, setInstitution] = useState('');
  const [periodOrStatus, setPeriodOrStatus] = useState('');
  const [scoreLabel, setScoreLabel] = useState('');
  const [scoreValue, setScoreValue] = useState('');
  const [details, setDetails] = useState('');
  const [sortOrder, setSortOrder] = useState(education.length);
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setEditingId(null);
    setDegree('');
    setField('');
    setInstitution('');
    setPeriodOrStatus('');
    setScoreLabel('');
    setScoreValue('');
    setDetails('');
    setSortOrder(education.length);
    setIsPublished(true);
  };

  const edit = (e: EducationItem) => {
    setEditingId(e.id);
    setDegree(e.degree);
    setField(e.field);
    setInstitution(e.institution);
    setPeriodOrStatus(e.periodOrStatus);
    setScoreLabel(e.scoreLabel);
    setScoreValue(e.scoreValue);
    setDetails(e.details);
    setSortOrder(e.sortOrder);
    setIsPublished(Boolean(e.isPublished));
  };

  const handleSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    setSaving(true);
    try {
      const payload = {
        degree,
        field,
        institution,
        periodOrStatus,
        scoreLabel,
        scoreValue,
        details,
        sortOrder: Number(sortOrder) || 0,
        isPublished,
      };
      if (editingId) {
        await api.put(`/api/admin/education/${editingId}`, payload);
        notify('Education entry updated.');
      } else {
        await api.post('/api/admin/education', payload);
        notify('Education entry added.');
      }
      reset();
      await onUpdated();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', true);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this education entry?')) return;
    try {
      await api.delete(`/api/admin/education/${id}`);
      await onUpdated();
      notify('Education entry removed.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#F5F0E8]/8 pb-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C9A45C]">
          Academic Timeline
        </p>
        <h1 className="mt-1 font-serif text-4xl font-light text-[#F5F0E8]">Education</h1>
      </div>

      <form onSubmit={handleSubmit} className="luxury-card space-y-4 p-7">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#C9A45C]">
            {editingId ? 'Edit Entry' : 'Add Education Entry'}
          </p>
          {editingId && (
            <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-xs text-[#929292] hover:text-[#F5F0E8]">
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input required placeholder="Degree (e.g. B.Tech)" value={degree} onChange={(e) => setDegree(e.target.value)} className="luxury-input" />
          <input placeholder="Field / Stream" value={field} onChange={(e) => setField(e.target.value)} className="luxury-input" />
          <input required placeholder="Institution" value={institution} onChange={(e) => setInstitution(e.target.value)} className="luxury-input" />
          <input required placeholder="Status / Period (e.g. Second Year — Pursuing)" value={periodOrStatus} onChange={(e) => setPeriodOrStatus(e.target.value)} className="luxury-input" />
          <input placeholder="Score Label (e.g. First Year CGPA)" value={scoreLabel} onChange={(e) => setScoreLabel(e.target.value)} className="luxury-input" />
          <input placeholder="Score Value (e.g. 7.1)" value={scoreValue} onChange={(e) => setScoreValue(e.target.value)} className="luxury-input" />
        </div>
        <textarea rows={2} placeholder="Short description (optional)" value={details} onChange={(e) => setDetails(e.target.value)} className="luxury-input" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-5">
            <label className="inline-flex items-center gap-2 text-xs text-[#E8D9B5]">
              <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} className="accent-[#C9A45C]" />
              Published
            </label>
            <input
              type="number"
              min={0}
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              className="luxury-input w-24 py-1.5 text-xs"
              aria-label="Sort order"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-[#C9A45C] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#090909] hover:bg-[#E8D9B5] disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? 'Update Entry' : 'Add Entry'}
          </button>
        </div>
      </form>

      <div className="space-y-4">
        {education.map((e) => (
          <div key={e.id} className="luxury-card flex flex-wrap items-start justify-between gap-4 p-6">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#C9A45C]">
                {e.periodOrStatus} {!e.isPublished && '· Hidden'}
              </p>
              <h3 className="mt-1 font-serif text-2xl text-[#F5F0E8]">
                {e.degree} {e.field && <span className="text-lg text-[#E8D9B5]">— {e.field}</span>}
              </h3>
              <p className="text-sm text-[#929292]">{e.institution}</p>
              {e.scoreValue && (
                <p className="mt-2 font-mono text-xs text-[#E8D9B5]">
                  {e.scoreLabel}: {e.scoreValue}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => edit(e)} className="border border-[#F5F0E8]/12 p-2 text-[#929292] hover:border-[#C9A45C] hover:text-[#E8D9B5]">
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => remove(e.id)} className="border border-[#F5F0E8]/12 p-2 text-[#929292] hover:border-red-400/50 hover:text-red-300">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
