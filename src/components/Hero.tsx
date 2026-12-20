import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { Camera } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ProfileData } from '../types';

interface HeroProps {
  profile: ProfileData;
}

export function Hero({ profile }: HeroProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  // Subtle cinematic scroll parallax
  const portraitY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);
  const headlineY = useTransform(scrollYProgress, [0, 1], ['0%', '-10%']);
  const outlineY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);

  return (
    <section
      id="home"
      ref={sectionRef}
      className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-hidden bg-[#090909] px-6 pb-10 pt-28 sm:px-10 md:pb-12 lg:px-14"
    >
      {/* Subtle radial spotlight behind the centerpiece */}
      <div
        aria-hidden="true"
        className="ambient-spotlight pointer-events-none absolute inset-0"
      />
      {/* Delicate vertical architectural guide lines */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-[#C9A45C]/10 to-transparent lg:block"
      />

      {/* Top Editorial Label Row */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
        className="relative z-20 mx-auto flex w-full max-w-[1440px] items-center justify-between gap-6"
      >
        <div className="flex items-center gap-4">
          <span className="h-px w-10 bg-[#C9A45C]/70" />
          <span className="font-mono text-[10px] tracking-[0.34em] text-[#E8D9B5] uppercase sm:text-[11px]">
            {profile.heroLabel}
          </span>
        </div>
        <span className="hidden h-px flex-1 bg-gradient-to-r from-[#C9A45C]/20 via-[#F5F0E8]/8 to-transparent sm:block" />
        <span className="hidden font-mono text-[10px] tracking-[0.28em] text-[#929292] uppercase md:block">
          Royal Midnight Edition
        </span>
      </motion.div>

      {/* Centerpiece Editorial Composition: Oversized "PORTFOLIO" + Gold Outline + Overlapping Portrait */}
      <div className="relative z-10 mx-auto my-auto flex w-full max-w-[1440px] flex-1 flex-col items-center justify-center py-6 md:py-10">
        {/* Background Oversized Typography */}
        <motion.div
          style={{ y: outlineY }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[46%] z-0 flex -translate-y-1/2 select-none justify-center"
        >
          <span className="text-gold-outline whitespace-nowrap font-serif text-[clamp(3.3rem,15.5vw,16.5rem)] font-light leading-[0.82] tracking-[0.06em] opacity-85 translate-y-[10%] translate-x-[0.8%]">
            {profile.heroHeadline}
          </span>
        </motion.div>

        <motion.div
          style={{ y: headlineY }}
          initial={{ opacity: 0, letterSpacing: '0.18em' }}
          animate={{ opacity: 1, letterSpacing: '0.06em' }}
          transition={{ duration: 1.25, ease: [0.22, 1, 0.36, 1], delay: 0.25 }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[42%] z-[5] flex -translate-y-1/2 select-none justify-center"
        >
          <span className="whitespace-nowrap font-serif text-[clamp(3.3rem,15.5vw,16.5rem)] font-light leading-[0.82] text-[#E8D9B5]/90">
            {profile.heroHeadline}
          </span>
        </motion.div>

        {/* Overlapping Cinematic Portrait Frame */}
        <motion.div
          style={{ y: portraitY }}
          initial={{ opacity: 0, scale: 0.94, y: 24 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1], delay: 0.35 }}
          className="relative z-10 w-[260px] sm:w-[310px] md:w-[350px] lg:w-[390px] xl:w-[420px]"
        >
          <div className="group relative aspect-[3/4] w-full overflow-hidden border border-[#C9A45C]/30 bg-[#121110] shadow-[0_30px_100px_rgba(0,0,0,0.85)]">
            {/* Corner architectural registration marks */}
            <span className="pointer-events-none absolute left-3 top-3 z-20 h-4 w-4 border-l border-t border-[#C9A45C]/70" />
            <span className="pointer-events-none absolute right-3 top-3 z-20 h-4 w-4 border-r border-t border-[#C9A45C]/70" />
            <span className="pointer-events-none absolute bottom-3 left-3 z-20 h-4 w-4 border-b border-l border-[#C9A45C]/70" />
            <span className="pointer-events-none absolute bottom-3 right-3 z-20 h-4 w-4 border-b border-r border-[#C9A45C]/70" />

            {profile.portraitUrl ? (
              <>
                <img
                  src={profile.portraitUrl}
                  alt={profile.fullName}
                  className="h-full w-full object-cover object-top transition-transform duration-[1200ms] ease-out group-hover:scale-[1.03]"
                />
                {/* Editorial bottom gradient vignette so foreground name stays sharp */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090909] via-[#090909]/25 to-transparent"
                />
              </>
            ) : (
              /* Luxury Architectural Portrait Placeholder — never invent a fake photograph */
              <div className="relative flex h-full w-full flex-col items-center justify-center bg-[radial-gradient(circle_at_50%_38%,rgba(201,164,92,0.12)_0%,rgba(18,17,16,0.98)_72%)] px-8 text-center">
                <div className="absolute inset-4 border border-[#C9A45C]/15" />
                <div className="relative z-10 flex flex-col items-center gap-5">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border border-[#C9A45C]/35 bg-[#090909]/60">
                    <span className="font-serif text-3xl font-light tracking-[0.16em] text-[#E8D9B5]">
                      SC
                    </span>
                  </div>
                  <div className="space-y-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C9A45C]">
                      Portrait Frame
                    </p>
                    <p className="max-w-[200px] text-xs leading-relaxed text-[#929292]">
                      Personal portrait reserved. Upload a real photograph via the Owner Dashboard.
                    </p>
                  </div>
                  <Link
                    to="/admin"
                    className="mt-1 inline-flex items-center gap-2 border border-[#C9A45C]/35 bg-[#090909]/70 px-4 py-2 text-[10px] font-medium uppercase tracking-[0.24em] text-[#E8D9B5] transition-all duration-300 hover:border-[#C9A45C] hover:bg-[#C9A45C]/10 hover:text-[#F5F0E8]"
                  >
                    <Camera className="h-3 w-3 text-[#C9A45C]" />
                    Upload Portrait
                  </Link>
                </div>
              </div>
            )}
          </div>
        </motion.div>

        {/* Overlapping Foreground Typography — Subtle Gold Echo & Primary Name */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1], delay: 0.5 }}
          className="relative z-20 -mt-12 flex flex-col items-center text-center sm:-mt-16 md:-mt-20"
        >
          <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.34em] text-[#C9A45C] sm:text-[11px]">
            Introducing
          </p>
          <h1 className="max-w-4xl font-serif text-[clamp(2rem,4.6vw,4.1rem)] font-medium leading-[1.06] tracking-[0.08em] text-[#F5F0E8] drop-shadow-[0_4px_24px_rgba(9,9,9,0.95)]">
            {profile.ownerName || 'Configure Profile in /admin'}
          </h1>
          {profile.supportingText && (
            <p className="mt-4 max-w-2xl text-xs font-light tracking-[0.08em] text-[#E8D9B5]/85 sm:text-sm">
              {profile.supportingText}
            </p>
          )}
          {profile.tagline && (
            <p className="mt-3 font-serif text-lg italic tracking-[0.04em] text-[#C9A45C] sm:text-xl">
              &ldquo;{profile.tagline}&rdquo;
            </p>
          )}
        </motion.div>
      </div>

      {/* Bottom Corner Location & Minimal Animated Scroll Indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.75 }}
        className="relative z-20 mx-auto flex w-full max-w-[1440px] items-end justify-between pt-4"
      >
        <div className="flex items-center gap-3 text-[11px] tracking-[0.14em] text-[#929292]">
          {profile.locationShort && (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-[#C9A45C]/80" />
              <span>{profile.locationShort}</span>
            </>
          )}
        </div>

        <a
          href="#about"
          aria-label="Scroll to next section"
          className="group flex flex-col items-center gap-2.5 text-[#929292] transition-colors hover:text-[#E8D9B5]"
        >
          <span className="font-mono text-[9px] uppercase tracking-[0.34em]">Scroll</span>
          <span className="relative h-12 w-px overflow-hidden bg-[#F5F0E8]/15">
            <span className="animate-scroll-line absolute inset-x-0 top-0 h-full bg-gradient-to-b from-transparent via-[#C9A45C] to-transparent" />
          </span>
        </a>
      </motion.div>
    </section>
  );
}
