import { Check, Mail, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { formatDate } from '../lib/utils';
import type { ContactMessage } from '../types';

interface MessagesTabProps {
  messages: ContactMessage[];
  onUpdated: () => Promise<void>;
  notify: (msg: string, isError?: boolean) => void;
}

export function MessagesTab({ messages, onUpdated, notify }: MessagesTabProps) {
  const toggleRead = async (m: ContactMessage) => {
    try {
      await api.patch(`/api/admin/messages/${m.id}/read`, { isRead: !m.isRead });
      await onUpdated();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update message.', true);
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this message permanently?')) return;
    try {
      await api.delete(`/api/admin/messages/${id}`);
      await onUpdated();
      notify('Message deleted.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', true);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#F5F0E8]/8 pb-6">
        <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C9A45C]">
          Correspondence
        </p>
        <h1 className="mt-1 font-serif text-4xl font-light text-[#F5F0E8]">Messages Inbox</h1>
      </div>

      {messages.length === 0 ? (
        <div className="luxury-card flex flex-col items-center gap-3 p-14 text-center text-[#929292]">
          <Mail className="h-8 w-8 stroke-[1.3] text-[#C9A45C]/50" />
          <p className="text-sm">No visitor messages yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {messages.map((m) => (
            <article
              key={m.id}
              className={`luxury-card p-6 ${!m.isRead ? 'border-[#C9A45C]/45' : ''}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {!m.isRead && (
                      <span className="h-2 w-2 rounded-full bg-[#C9A45C]" aria-label="Unread" />
                    )}
                    <h3 className="font-serif text-2xl text-[#F5F0E8]">{m.subject}</h3>
                  </div>
                  <p className="mt-1 text-xs text-[#E8D9B5]/85">
                    From <span className="font-medium">{m.name}</span> &middot;{' '}
                    <a href={`mailto:${m.email}`} className="text-[#C9A45C] hover:underline">
                      {m.email}
                    </a>{' '}
                    &middot; <span className="text-[#929292]">{formatDate(m.createdAt)}</span>
                  </p>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => toggleRead(m)}
                    className="inline-flex items-center gap-1.5 border border-[#C9A45C]/30 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#E8D9B5] hover:border-[#C9A45C]"
                  >
                    <Check className="h-3 w-3" />
                    {m.isRead ? 'Mark Unread' : 'Mark Read'}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(m.id)}
                    aria-label="Delete message"
                    className="border border-[#F5F0E8]/12 p-1.5 text-[#929292] hover:border-red-400/50 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <p className="mt-4 whitespace-pre-wrap border-t border-[#F5F0E8]/8 pt-4 text-sm font-light leading-relaxed text-[#C8C2B8]">
                {m.message}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
