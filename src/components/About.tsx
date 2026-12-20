import { motion } from 'framer-motion';
import type { ProfileData } from '../types';

export function About({ profile }: { profile: ProfileData }) {
  return (
    <section
      id="about"
      className="relative overflow-hidden border-t border-[#C9A45C]/12 bg-[#090909] px-6 py-28 sm:px-10 md:py-36 lg:px-14"
    >
      {/* Oversized faint section numeral */}
      <span
        aria-hidden="true"
        className="text-gold-outline-subtle pointer-events-none absolute right-6 top-10 select-none font-serif text-[clamp(7rem,16vw,15rem)] font-light leading-none md:right-14"
      >
        01
      </span>

      <div className="relative z-10 mx-auto max-w-[1320px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mb-14 flex items-center gap-4"
        >
          <span className="h-px w-10 bg-[#C9A45C]" />
          <span className="font-mono text-[11px] uppercase tracking-[0.32em] text-[#C9A45C]">
            {profile.aboutEyebrow}
          </span>
        </motion.div>

        <div className="grid grid-cols-1 gap-14 lg:grid-cols-12 lg:gap-20">
          {/* Left Column: Editorial Narrative */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7"
          >
            <h2 className="font-serif text-[clamp(2.4rem,4.4vw,3.9rem)] font-light leading-[1.12] tracking-[0.02em] text-[#F5F0E8]">
              {profile.aboutTitle || 'About'}
            </h2>

            {profile.aboutParagraphs.length > 0 ? (
              <div className="mt-8 space-y-6 text-[15px] font-light leading-[1.85] text-[#C8C2B8] sm:text-base">
                {profile.aboutParagraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
            ) : (
              <p className="mt-8 text-sm font-light italic text-[#929292]">
                Add your introduction from the Owner Dashboard (/admin → Identity &amp; Portrait).
              </p>
            )}

            {(profile.fullName || profile.locationFull) && (
              <div className="mt-10 flex items-center gap-5 border-t border-[#F5F0E8]/10 pt-8">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#C9A45C]/40 font-serif text-lg tracking-wider text-[#E8D9B5]">
                  SC
                </div>
                <div>
                  {profile.fullName && (
                    <p className="font-serif text-xl tracking-[0.04em] text-[#E8D9B5]">
                      {profile.fullName}
                    </p>
                  )}
                  {profile.locationFull && (
                    <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]">
                      {profile.locationFull}
                    </p>
                  )}
                </div>
              </div>
            )}
          </motion.div>

          {/* Right Column: Verified Academic & Personal Dossier */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.95, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5"
          >
            <div className="luxury-card relative p-8 sm:p-10">
              <span className="pointer-events-none absolute left-0 top-0 h-px w-20 bg-[#C9A45C]" />
              <span className="pointer-events-none absolute left-0 top-0 h-20 w-px bg-[#C9A45C]" />

              <p className="mb-8 font-mono text-[10px] uppercase tracking-[0.3em] text-[#C9A45C]">
                Verified Profile
              </p>

              <dl className="divide-y divide-[#F5F0E8]/8">
                {profile.aboutFacts.map((fact, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col gap-1 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                  >
                    <dt className="shrink-0 font-mono text-[10px] uppercase tracking-[0.2em] text-[#929292]">
                      {fact.label}
                    </dt>
                    <dd className="text-sm font-normal text-[#F5F0E8] sm:text-right">
                      {fact.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
