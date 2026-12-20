import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, Code2, Cpu, Sparkles } from 'lucide-react';
import { SKILL_CATEGORIES, type SkillCategory, type SkillItem } from '../types';

const categoryMeta: Record<SkillCategory, { icon: typeof Code2; label: string }> = {
  Programming: { icon: Code2, label: 'Programming' },
  'Data and Productivity': { icon: BarChart3, label: 'Data & Productivity' },
  Other: { icon: Cpu, label: 'Other' },
  'Soft Skills': { icon: Sparkles, label: 'Soft Skills' },
};

export function Skills({ skills }: { skills: SkillItem[] }) {
  const [selected, setSelected] = useState<'All' | SkillCategory>('All');

  const availableCategories = useMemo(() => {
    const present = new Set(skills.map((s) => s.category));
    return SKILL_CATEGORIES.filter((c) => present.has(c));
  }, [skills]);

  const filtered = useMemo(() => {
    if (selected === 'All') return skills;
    return skills.filter((s) => s.category === selected);
  }, [skills, selected]);

  return (
    <section
      id="skills"
      className="relative overflow-hidden border-t border-[#C9A45C]/12 bg-[#0D0D0D] px-6 py-28 sm:px-10 md:py-36 lg:px-14"
    >
      <span
        aria-hidden="true"
        className="text-gold-outline-subtle pointer-events-none absolute right-6 top-10 select-none font-serif text-[clamp(7rem,16vw,15rem)] font-light leading-none md:right-14"
      >
        02
      </span>

      <div className="relative z-10 mx-auto max-w-[1320px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between"
        >
          <div>
            <div className="mb-5 flex items-center gap-4">
              <span className="h-px w-10 bg-[#C9A45C]" />
              <span className="font-mono text-[11px] uppercase tracking-[0.32em] text-[#C9A45C]">
                Capabilities & Foundations
              </span>
            </div>
            <h2 className="font-serif text-[clamp(2.4rem,4.4vw,3.9rem)] font-light leading-[1.1] tracking-[0.02em] text-[#F5F0E8]">
              Technical &amp; Personal Skills
            </h2>
          </div>

          {/* Interactive category filter */}
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Skill categories">
            {(['All', ...availableCategories] as const).map((cat) => {
              const active = selected === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelected(cat)}
                  className={`relative px-4 py-2 text-[11px] uppercase tracking-[0.2em] transition-colors duration-300 ${
                    active
                      ? 'text-[#090909]'
                      : 'border border-[#F5F0E8]/12 text-[#929292] hover:border-[#C9A45C]/45 hover:text-[#E8D9B5]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="skill-filter-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 bg-[#C9A45C]"
                    />
                  )}
                  <span className="relative z-10">
                    {cat === 'All' ? 'All Skills' : categoryMeta[cat].label}
                  </span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Luxury Editorial Skill Cards — Strictly NO fake percentages */}
        {filtered.length === 0 ? (
          <div className="mt-14 border border-[#C9A45C]/20 bg-[#121110]/70 px-8 py-16 text-center text-sm font-light text-[#929292]">
            No skills published yet. Add skills from the Owner Dashboard (/admin → Skills).
          </div>
        ) : (
          <motion.div
            layout
            className="mt-14 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
          <AnimatePresence mode="popLayout">
            {filtered.map((skill, idx) => {
              const MetaIcon = categoryMeta[skill.category]?.icon ?? Code2;
              return (
                <motion.article
                  layout
                  key={skill.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{
                    duration: 0.45,
                    delay: Math.min(idx * 0.03, 0.25),
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="luxury-card group relative flex h-full flex-col justify-between overflow-hidden p-7 sm:p-8"
                >
                  {/* Gold corner accent on hover */}
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 h-px w-0 bg-[#C9A45C] transition-all duration-500 ease-out group-hover:w-full"
                  />

                  <div>
                    <div className="mb-6 flex items-center justify-between">
                      <span className="font-mono text-[10px] tracking-[0.26em] text-[#C9A45C]/80">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="flex h-9 w-9 items-center justify-center border border-[#C9A45C]/25 text-[#C9A45C] transition-colors duration-300 group-hover:border-[#C9A45C] group-hover:bg-[#C9A45C]/10">
                        <MetaIcon className="h-4 w-4 stroke-[1.5]" />
                      </div>
                    </div>

                    <h3 className="font-serif text-2xl font-normal tracking-[0.02em] text-[#F5F0E8] transition-colors group-hover:text-[#E8D9B5]">
                      {skill.name}
                    </h3>

                    {skill.description && (
                      <p className="mt-3 text-sm font-light leading-relaxed text-[#929292]">
                        {skill.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-7 flex items-center justify-between border-t border-[#F5F0E8]/8 pt-4">
                    <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292] group-hover:text-[#C9A45C]">
                      {skill.category}
                    </span>
                    <span className="h-1.5 w-1.5 rotate-45 border border-[#C9A45C]/50 transition-colors group-hover:bg-[#C9A45C]" />
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
          </motion.div>
        )}
      </div>
    </section>
  );
}
