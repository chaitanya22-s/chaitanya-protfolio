import { useRef, useState, type FormEvent } from 'react';
import { Eye, EyeOff, ImagePlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import type { ProjectItem, ProjectStatus, UploadedFileResponse } from '../types';

interface ProjectsTabProps {
  projects: ProjectItem[];
  onUpdated: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

export function ProjectsTab({ projects, onUpdated, notify }: ProjectsTabProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [techInput, setTechInput] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('In Progress');
  const [imageFileId, setImageFileId] = useState<string | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [isPublished, setIsPublished] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setTechInput('');
    setGithubUrl('');
    setLiveUrl('');
    setStatus('In Progress');
    setImageFileId(null);
    setImagePreviewUrl(null);
    setIsPublished(true);
    setSortOrder(0);
  };

  const startEdit = (p: ProjectItem) => {
    setEditingId(p.id);
    setTitle(p.title);
    setDescription(p.description);
    setTechInput(p.techStack.join(', '));
    setGithubUrl(p.githubUrl);
    setLiveUrl(p.liveUrl);
    setStatus(p.status);
    setImageFileId(p.imageFileId || null);
    setImagePreviewUrl(p.imageUrl);
    setIsPublished(Boolean(p.isPublished));
    setSortOrder(p.sortOrder);
  };

  const handleUploadImage = async (file: File) => {
    setUploading(true);
    try {
      const res = await api.upload<UploadedFileResponse>('/api/admin/uploads/project-image', file);
      setImageFileId(res.file.id);
      setImagePreviewUrl(res.file.url);
      notify('Project image uploaded.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Image upload failed.', true);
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
        techStack: techInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        imageFileId,
        githubUrl: githubUrl.trim(),
        liveUrl: liveUrl.trim(),
        status,
        sortOrder: Number(sortOrder) || 0,
        isPublished,
      };
      if (editingId) {
        await api.put(`/api/admin/projects/${editingId}`, payload);
        notify('Project updated.');
      } else {
        await api.post('/api/admin/projects', payload);
        notify('Project saved.');
      }
      reset();
      await onUpdated();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', true);
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (p: ProjectItem) => {
    try {
      await api.put(`/api/admin/projects/${p.id}`, {
        title: p.title,
        description: p.description,
        techStack: p.techStack,
        imageFileId: p.imageFileId || null,
        githubUrl: p.githubUrl,
        liveUrl: p.liveUrl,
        status: p.status,
        sortOrder: p.sortOrder,
        isPublished: !p.isPublished,
      });
      await onUpdated();
      notify(p.isPublished ? 'Project unpublished.' : 'Project published live.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', true);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Permanently delete this project?')) return;
    try {
      await api.delete(`/api/admin/projects/${id}`);
      await onUpdated();
      notify('Project deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#F5F0E8]/8 pb-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C9A45C]">
          Work Showcase
        </p>
        <h1 className="mt-1 font-serif text-4xl font-light text-[#F5F0E8]">Projects Manager</h1>
      </div>

      <form onSubmit={handleSubmit} className="luxury-card space-y-4 p-7">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#C9A45C]">
            {editingId ? 'Edit Project' : 'Add New Project'}
          </p>
          {editingId && (
            <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-xs text-[#929292] hover:text-[#F5F0E8]">
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input required placeholder="Project title" value={title} onChange={(e) => setTitle(e.target.value)} className="luxury-input" />
          <select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)} className="luxury-input">
            <option value="Planned" className="bg-[#141414]">Planned</option>
            <option value="In Progress" className="bg-[#141414]">In Progress</option>
            <option value="Completed" className="bg-[#141414]">Completed</option>
          </select>
        </div>

        <textarea
          required
          rows={3}
          placeholder="Describe what you built, the problem it solves, and your approach..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="luxury-input"
        />

        <input
          placeholder="Technology stack (comma-separated, e.g. Python, Power BI, SQL)"
          value={techInput}
          onChange={(e) => setTechInput(e.target.value)}
          className="luxury-input"
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input
            type="url"
            placeholder="GitHub repository URL (optional)"
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            className="luxury-input"
          />
          <input
            type="url"
            placeholder="Live demo URL (optional)"
            value={liveUrl}
            onChange={(e) => setLiveUrl(e.target.value)}
            className="luxury-input"
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-[#F5F0E8]/8 pt-4">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUploadImage(f);
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 border border-[#C9A45C]/40 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#E8D9B5] hover:border-[#C9A45C]"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#C9A45C]" />
            {uploading ? 'Uploading...' : imagePreviewUrl ? 'Change Cover Image' : 'Upload Cover Image'}
          </button>
          {imagePreviewUrl && (
            <div className="flex items-center gap-3">
              <img src={imagePreviewUrl} alt="Project preview" className="h-12 w-20 border border-[#C9A45C]/25 object-cover" />
              <button
                type="button"
                onClick={() => {
                  setImageFileId(null);
                  setImagePreviewUrl(null);
                }}
                className="text-xs text-red-300 hover:underline"
              >
                Remove
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-5">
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
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 bg-[#C9A45C] px-5 py-2.5 text-[10px] font-medium uppercase tracking-[0.22em] text-[#090909] hover:bg-[#E8D9B5] disabled:opacity-60"
          >
            <Plus className="h-3.5 w-3.5" />
            {editingId ? 'Update Project' : 'Save Project'}
          </button>
        </div>
      </form>

      {projects.length === 0 ? (
        <div className="luxury-card p-10 text-center text-sm text-[#929292]">
          No projects added yet. Visitors currently see the &ldquo;Projects Coming Soon&rdquo; editorial presentation.
        </div>
      ) : (
        <div className="space-y-4">
          {projects.map((p) => (
            <div key={p.id} className="luxury-card flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="flex items-center gap-4 min-w-0">
                {p.imageUrl && (
                  <img src={p.imageUrl} alt={p.title} className="h-16 w-24 shrink-0 border border-[#C9A45C]/25 object-cover" />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-2xl text-[#F5F0E8]">{p.title}</h3>
                    <span className="border border-[#C9A45C]/30 px-2 py-0.5 font-mono text-[9px] uppercase text-[#C9A45C]">
                      {p.status}
                    </span>
                    <span
                      className={`px-2 py-0.5 font-mono text-[9px] uppercase ${
                        p.isPublished
                          ? 'bg-[#C9A45C]/15 text-[#E8D9B5]'
                          : 'border border-[#F5F0E8]/15 text-[#929292]'
                      }`}
                    >
                      {p.isPublished ? 'Published' : 'Draft'}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-1 text-xs text-[#929292]">{p.description}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => togglePublish(p)} className="border border-[#F5F0E8]/12 p-2 text-[#929292] hover:border-[#C9A45C] hover:text-[#E8D9B5]" title="Toggle publish">
                  {p.isPublished ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <button type="button" onClick={() => startEdit(p)} className="border border-[#F5F0E8]/12 p-2 text-[#929292] hover:border-[#C9A45C] hover:text-[#E8D9B5]">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => remove(p.id)} className="border border-[#F5F0E8]/12 p-2 text-[#929292] hover:border-red-400/50 hover:text-red-300">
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
