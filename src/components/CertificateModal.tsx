import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, ExternalLink, Lock, X } from 'lucide-react';
import { formatBytes, safeExternalUrl } from '../lib/utils';
import type { AchievementItem } from '../types';

interface CertificateModalProps {
  item: AchievementItem | null;
  onClose: () => void;
}

export function CertificateModal({ item, onClose }: CertificateModalProps) {
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [item, onClose]);

  const verifyUrl = safeExternalUrl(item?.verificationUrl);

  return (
    <AnimatePresence>
      {item && item.certificateUrl && (
        <motion.div
          key="cert-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#090909]/92 p-4 backdrop-blur-md sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={`Certificate preview: ${item.title}`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border border-[#C9A45C]/30 bg-[#11100F] shadow-[0_40px_120px_rgba(0,0,0,0.9)]"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F5F0E8]/10 px-6 py-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#C9A45C]">
                  {item.category} &middot; {item.achievementDate}
                </p>
                <h3 className="mt-1 font-serif text-2xl text-[#F5F0E8]">{item.title}</h3>
                <p className="text-xs text-[#929292]">{item.organization}</p>
              </div>

              <div className="flex items-center gap-3">
                {verifyUrl && (
                  <a
                    href={verifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 border border-[#F5F0E8]/15 px-3.5 py-2 text-[10px] uppercase tracking-[0.2em] text-[#E8D9B5] transition-colors hover:border-[#C9A45C]"
                  >
                    Verify
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}

                {item.allowDownload ? (
                  <a
                    href={`${item.certificateUrl}?download=1`}
                    className="inline-flex items-center gap-1.5 bg-[#C9A45C] px-4 py-2 text-[10px] font-medium uppercase tracking-[0.2em] text-[#090909] transition-colors hover:bg-[#E8D9B5]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                    {item.certificateSize ? ` (${formatBytes(item.certificateSize)})` : ''}
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-1.5 border border-[#F5F0E8]/10 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#929292]">
                    <Lock className="h-3 w-3 text-[#C9A45C]/70" />
                    View Only
                  </span>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close certificate preview"
                  className="flex h-9 w-9 items-center justify-center border border-[#F5F0E8]/15 text-[#F5F0E8] transition-colors hover:border-[#C9A45C] hover:text-[#C9A45C]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Viewer Area */}
            <div className="flex-1 overflow-auto bg-[#090909] p-4 sm:p-6">
              {item.certificateType === 'pdf' ? (
                <iframe
                  src={`${item.certificateUrl}${item.allowDownload ? '' : '#toolbar=0&navpanes=0'}`}
                  title={item.title}
                  className="h-[68vh] w-full border border-[#F5F0E8]/10 bg-[#141414]"
                />
              ) : (
                <div className="flex items-center justify-center">
                  <img
                    src={item.certificateUrl}
                    alt={item.title}
                    className="max-h-[70vh] w-auto max-w-full border border-[#F5F0E8]/10 object-contain select-none"
                    onContextMenu={item.allowDownload ? undefined : (e) => e.preventDefault()}
                  />
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
