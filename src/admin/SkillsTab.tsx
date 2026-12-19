import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import { SKILL_CATEGORIES, type SkillCategory, type SkillItem } from '../types';

interface SkillsTabProps {
  skills: SkillItem[];
  onUpdated: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

export function SkillsTab({ skills, onUpdated, notify }: SkillsTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SkillCategory>('Programming');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState(skills.length);
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory('Programming');
    setDescription('');
    setSortOrder(skills.length);
    setIsPublished(true);
  };

  const startEdit = (s: SkillItem) => {
    setEditingId(s.id);
    setName(s.name);
    setCategory(s.category);
    setDescription(s.description);
    setSortOrder(s.sortOrder);
    setIsPublished(Boolean(s.isPublished));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { name, category, description, sortOrder: Number(sortOrder) || 0, isPublished };
      if (editingId) {
        await api.put(`/api/admin/skills/${editingId}`, payload);
        notify('Skill updated.');
      } else {
        await api.post('/api/admin/skills', payload);
        notify('Skill added.');
      }
      resetForm();
      await onUpdated();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save skill.', true);
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (s: SkillItem) => {
    try {
      await api.put(`/api/admin/skills/${s.id}`, {
        name: s.name,
        category: s.category,
        description: s.description,
        sortOrder: s.sortOrder,
        isPublished: !s.isPublished,
      });
      await onUpdated();
      notify(s.isPublished ? 'Skill hidden.' : 'Skill published.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update skill.', true);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this skill?')) return;
    try {
      await api.delete(`/api/admin/skills/${id}`);
      await onUpdated();
      notify('Skill deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#F5F0E8]/8 pb-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C9A45C]">
          Capabilities Manager
        </p>
        <h1 className="mt-1 font-serif text-4xl font-light text-[#F5F0E8]">Technical &amp; Soft Skills</h1>
      </div>

      <form onSubmit={handleSubmit} className="luxury-card space-y-4 p-7">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#C9A45C]">
            {editingId ? 'Edit Skill' : 'Add New Skill'}
          </p>
          {editingId && (
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 text-xs text-[#929292] hover:text-[#F5F0E8]">
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <input
            required
            placeholder="Skill name (e.g. Python)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="luxury-input"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as SkillCategory)}
            className="luxury-input"
          >
            {SKILL_CATEGORIES.map((c) => (
              <option key={c} value={c} className="bg-[#141414]">
                {c}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            placeholder="Sort order"
            className="luxury-input"
          />
        </div>
        <input
          placeholder="Brief description (optional — no fake percentages)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="luxury-input"
        />
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <label className="inline-flex items-center gap-2 text-xs text-[#E8D9B5]">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="accent-[#C9A45C]"
            />
            Published on live portfolio
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-[#C9A45C] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#090909] hover:bg-[#E8D9B5] disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? 'Update Skill' : 'Add Skill'}
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {skills.map((s) => (
          <div key={s.id} className="luxury-card flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-serif text-xl text-[#F5F0E8]">{s.name}</span>
                <span className="border border-[#C9A45C]/30 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.16em] text-[#C9A45C]">
                  {s.category}
                </span>
                {!s.isPublished && (
                  <span className="border border-[#F5F0E8]/15 px-2 py-0.5 font-mono text-[9px] uppercase text-[#929292]">
                    Hidden
                  </span>
                )}
              </div>
              {s.description && <p className="mt-1 text-xs text-[#929292]">{s.description}</p>}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => togglePublish(s)}
                aria-label={s.isPublished ? 'Hide skill' : 'Publish skill'}
                className="border border-[#F5F0E8]/12 p-2 text-[#929292] hover:border-[#C9A45C] hover:text-[#E8D9B5]"
              >
                {s.isPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => startEdit(s)}
                aria-label="Edit skill"
                className="border border-[#F5F0E8]/12 p-2 text-[#929292] hover:border-[#C9A45C] hover:text-[#E8D9B5]"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(s.id)}
                aria-label="Delete skill"
                className="border border-[#F5F0E8]/12 p-2 text-[#929292] hover:border-red-400/50 hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
