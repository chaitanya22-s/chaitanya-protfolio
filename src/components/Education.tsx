import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { GraduationCap } from 'lucide-react';
import type { EducationItem } from '../types';

export function Education({ education }: { education: EducationItem[] }) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: timelineRef,
    offset: ['start 80%', 'end 50%'],
  });
  const lineScale = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section
      id="education"
      className="relative overflow-hidden border-t border-[#C9A45C]/12 bg-[#090909] px-6 py-28 sm:px-10 md:py-36 lg:px-14"
    >
      <span
        aria-hidden="true"
        className="text-gold-outline-subtle pointer-events-none absolute right-6 top-10 select-none font-serif text-[clamp(7rem,16vw,15rem)] font-light leading-none md:right-14"
      >
        03
      </span>

      <div className="relative z-10 mx-auto max-w-[1160px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mb-16"
        >
          <div className="mb-5 flex items-center gap-4">
            <span className="h-px w-10 bg-[#C9A45C]" />
            <span className="font-mono text-[11px] uppercase tracking-[0.32em] text-[#C9A45C]">
              Academic Foundation
            </span>
          </div>
          <h2 className="font-serif text-[clamp(2.4rem,4.4vw,3.9rem)] font-light leading-[1.1] tracking-[0.02em] text-[#F5F0E8]">
            Education
          </h2>
        </motion.div>

        <div ref={timelineRef} className="relative pl-10 sm:pl-14">
          {/* Base timeline line */}
          <span
            aria-hidden="true"
            className="absolute bottom-2 left-[11px] top-2 w-px bg-[#F5F0E8]/10 sm:left-[15px]"
          />
          {/* Scroll-drawn gold line */}
          <motion.span
            aria-hidden="true"
            style={{ scaleY: lineScale }}
            className="absolute bottom-2 left-[11px] top-2 w-px origin-top bg-gradient-to-b from-[#C9A45C] via-[#E8D9B5] to-[#C9A45C]/40 sm:left-[15px]"
          />

          <div className="space-y-10">
            {education.length === 0 && (
              <div className="luxury-card p-10 text-sm font-light text-[#929292]">
                No education entries published yet. Add entries from the Owner Dashboard (/admin → Education).
              </div>
            )}
            {education.map((edu, idx) => (
              <motion.article
                key={edu.id}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.8, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="relative"
              >
                {/* Gold diamond timeline indicator */}
                <div
                  aria-hidden="true"
                  className="absolute -left-10 top-8 flex h-6 w-6 items-center justify-center sm:-left-14 sm:h-8 sm:w-8"
                >
                  <span className="absolute h-4 w-4 rotate-45 border border-[#C9A45C] bg-[#090909]" />
                  <span className="h-1.5 w-1.5 rotate-45 bg-[#C9A45C]" />
                </div>

                <div className="luxury-card p-7 sm:p-10">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.24em] text-[#C9A45C]">
                          <GraduationCap className="h-3.5 w-3.5" />
                          {edu.periodOrStatus}
                        </span>
                      </div>
                      <h3 className="font-serif text-3xl font-normal tracking-[0.02em] text-[#F5F0E8] sm:text-4xl">
                        {edu.degree}
                      </h3>
                      {edu.field && (
                        <p className="text-sm font-normal tracking-[0.03em] text-[#E8D9B5]">
                          {edu.field}
                        </p>
                      )}
                      <p className="text-sm font-light text-[#929292]">{edu.institution}</p>
                    </div>

                    {edu.scoreValue && (
                      <div className="shrink-0 border border-[#C9A45C]/25 bg-[#090909]/60 px-5 py-3 text-left sm:text-right">
                        <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-[#929292]">
                          {edu.scoreLabel || 'Score'}
                        </p>
                        <p className="mt-1 font-serif text-3xl font-light text-[#E8D9B5]">
                          {edu.scoreValue}
                        </p>
                      </div>
                    )}
                  </div>

                  {edu.details && (
                    <p className="mt-6 border-t border-[#F5F0E8]/8 pt-5 text-sm font-light leading-relaxed text-[#B8B2A8]">
                      {edu.details}
                    </p>
                  )}
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
