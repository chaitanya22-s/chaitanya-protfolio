import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Calendar, ExternalLink, Eye, FileText, Building2 } from 'lucide-react';
import { trackEvent } from '../lib/analytics';
import { safeExternalUrl } from '../lib/utils';
import {
  ACHIEVEMENT_CATEGORIES,
  type AchievementCategory,
  type AchievementItem,
} from '../types';
import { CertificateModal } from './CertificateModal';

export function Achievements({ achievements }: { achievements: AchievementItem[] }) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | AchievementCategory>('All');
  const [activeCertificate, setActiveCertificate] = useState<AchievementItem | null>(null);

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return achievements;
    return achievements.filter((a) => a.category === selectedCategory);
  }, [achievements, selectedCategory]);

  const openCertificate = (item: AchievementItem) => {
    setActiveCertificate(item);
    trackEvent('certificate_preview', item.id);
  };

  return (
    <section
      id="achievements"
      className="relative overflow-hidden border-t border-[#C9A45C]/12 bg-[#090909] px-6 py-28 sm:px-10 md:py-36 lg:px-14"
    >
      <span
        aria-hidden="true"
        className="text-gold-outline-subtle pointer-events-none absolute right-6 top-10 select-none font-serif text-[clamp(7rem,16vw,15rem)] font-light leading-none md:right-14"
      >
        05
      </span>

      <div className="relative z-10 mx-auto max-w-[1320px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mb-12"
        >
          <div className="mb-5 flex items-center gap-4">
            <span className="h-px w-10 bg-[#C9A45C]" />
            <span className="font-mono text-[11px] uppercase tracking-[0.32em] text-[#C9A45C]">
              Verified Credentials &amp; Growth
            </span>
          </div>
          <h2 className="font-serif text-[clamp(2.3rem,4.4vw,3.9rem)] font-light leading-[1.1] tracking-[0.03em] text-[#F5F0E8] uppercase">
            My Journey &amp; Achievements
          </h2>
        </motion.div>

        {/* Category Filter Tabs */}
        <div
          className="mb-12 flex flex-wrap gap-2"
          role="tablist"
          aria-label="Achievement categories"
        >
          {(['All', ...ACHIEVEMENT_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat)}
                className={`relative px-3.5 py-2 text-[10px] uppercase tracking-[0.18em] transition-colors duration-300 sm:text-[11px] ${
                  active
                    ? 'text-[#090909]'
                    : 'border border-[#F5F0E8]/12 text-[#929292] hover:border-[#C9A45C]/45 hover:text-[#E8D9B5]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="achievement-filter-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-0 bg-[#C9A45C]"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          /* Elegant Empty State — Zero fake awards or certificates */
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="relative overflow-hidden border border-[#C9A45C]/20 bg-[radial-gradient(circle_at_50%_0%,rgba(201,164,92,0.08)_0%,rgba(16,16,15,0.96)_62%)] px-8 py-20 text-center sm:px-14"
          >
            <span className="pointer-events-none absolute left-4 top-4 h-5 w-5 border-l border-t border-[#C9A45C]/40" />
            <span className="pointer-events-none absolute right-4 top-4 h-5 w-5 border-r border-t border-[#C9A45C]/40" />
            <span className="pointer-events-none absolute bottom-4 left-4 h-5 w-5 border-b border-l border-[#C9A45C]/40" />
            <span className="pointer-events-none absolute bottom-4 right-4 h-5 w-5 border-b border-r border-[#C9A45C]/40" />

            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#C9A45C]/35 bg-[#090909]/70">
              <Award className="h-6 w-6 stroke-[1.4] text-[#C9A45C]" />
            </div>

            <p className="mt-7 font-mono text-[10px] uppercase tracking-[0.34em] text-[#C9A45C]">
              {selectedCategory === 'All' ? 'Living Archive' : selectedCategory}
            </p>
            <h3 className="mt-4 font-serif text-3xl font-light tracking-[0.03em] text-[#F5F0E8] sm:text-5xl">
              {selectedCategory === 'All'
                ? 'Milestones in the Making'
                : 'No Entries Published Here Yet'}
            </h3>
            <p className="mx-auto mt-5 max-w-xl text-sm font-light leading-[1.85] text-[#929292]">
              {selectedCategory === 'All'
                ? 'Academic milestones, certifications, hackathon honors, workshops, and verified credentials will be showcased here as they are earned and uploaded.'
                : `No verified items have been published under "${selectedCategory}" yet. Check back soon or explore all categories.`}
            </p>
          </motion.div>
        ) : (
          <motion.div layout className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {filtered.map((item, idx) => {
                const verifyUrl = safeExternalUrl(item.verificationUrl);
                return (
                  <motion.article
                    layout
                    key={item.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{
                      duration: 0.45,
                      delay: Math.min(idx * 0.04, 0.25),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="luxury-card group flex h-full flex-col overflow-hidden"
                  >
                    {/* Optional Certificate Visual Header */}
                    {item.certificateUrl && (
                      <button
                        type="button"
                        onClick={() => openCertificate(item)}
                        className="relative aspect-[16/10] w-full overflow-hidden border-b border-[#F5F0E8]/8 bg-[#121110] text-left"
                        aria-label={`Preview certificate for ${item.title}`}
                      >
                        {item.certificateType === 'image' ? (
                          <img
                            src={item.certificateUrl}
                            alt={`Certificate — ${item.title}`}
                            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_50%_40%,rgba(201,164,92,0.1)_0%,rgba(16,16,15,0.98)_75%)]">
                            <FileText className="h-10 w-10 stroke-[1.3] text-[#C9A45C]" />
                            <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#E8D9B5]">
                              PDF Certificate
                            </span>
                          </div>
                        )}
                        <div className="absolute inset-0 flex items-center justify-center bg-[#090909]/0 opacity-0 transition-all duration-300 group-hover:bg-[#090909]/55 group-hover:opacity-100">
                          <span className="inline-flex items-center gap-2 border border-[#C9A45C] bg-[#090909]/85 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#E8D9B5]">
                            <Eye className="h-3.5 w-3.5 text-[#C9A45C]" />
                            Preview
                          </span>
                        </div>
                      </button>
                    )}

                    <div className="flex flex-1 flex-col justify-between p-7">
                      <div>
                        <div className="mb-4 flex items-center justify-between gap-2">
                          <span className="border border-[#C9A45C]/30 bg-[#C9A45C]/5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#C9A45C]">
                            {item.category}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-[#929292]">
                            <Calendar className="h-3 w-3 text-[#C9A45C]/70" />
                            {item.achievementDate}
                          </span>
                        </div>

                        <h3 className="font-serif text-2xl font-normal leading-snug tracking-[0.02em] text-[#F5F0E8] transition-colors group-hover:text-[#E8D9B5]">
                          {item.title}
                        </h3>

                        <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#E8D9B5]/75">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-[#C9A45C]/75" />
                          {item.organization}
                        </p>

                        {item.description && (
                          <p className="mt-4 text-sm font-light leading-[1.75] text-[#929292]">
                            {item.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-7 flex flex-wrap items-center gap-3 border-t border-[#F5F0E8]/8 pt-5">
                        {item.certificateUrl && (
                          <button
                            type="button"
                            onClick={() => openCertificate(item)}
                            className="inline-flex items-center gap-2 border border-[#C9A45C]/45 bg-[#C9A45C]/10 px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.2em] text-[#E8D9B5] transition-all hover:bg-[#C9A45C] hover:text-[#090909]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Certificate
                          </button>
                        )}
                        {verifyUrl && (
                          <a
                            href={verifyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 border border-[#F5F0E8]/15 px-3.5 py-2 text-[10px] font-medium uppercase tracking-[0.2em] text-[#F5F0E8] transition-colors hover:border-[#C9A45C]/60 hover:text-[#E8D9B5]"
                          >
                            Verify
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      <CertificateModal item={activeCertificate} onClose={() => setActiveCertificate(null)} />
    </section>
  );
}
