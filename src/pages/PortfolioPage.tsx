import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Database, Lock } from 'lucide-react';
import { About } from '../components/About';
import { Achievements } from '../components/Achievements';
import { Contact } from '../components/Contact';
import { Education } from '../components/Education';
import { Footer } from '../components/Footer';
import { GoldCursor } from '../components/GoldCursor';
import { Hero } from '../components/Hero';
import { LoadingCurtain } from '../components/LoadingCurtain';
import { Navbar } from '../components/Navbar';
import { Projects } from '../components/Projects';
import { ScrollProgress } from '../components/ScrollProgress';
import { Skills } from '../components/Skills';
import { trackEvent } from '../lib/analytics';
import { api } from '../lib/api';
import type { PortfolioResponse } from '../types';

export function PortfolioPage() {
  const [data, setData] = useState<PortfolioResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [curtainVisible, setCurtainVisible] = useState(true);

  useEffect(() => {
    let active = true;
    const minDelay = new Promise((r) => setTimeout(r, 650));

    Promise.all([api.get<PortfolioResponse>('/api/portfolio'), minDelay])
      .then(([res]) => {
        if (!active) return;
        setData(res);
        setCurtainVisible(false);
        trackEvent('page_view', 'home', '/');
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load portfolio from Supabase.');
        setCurtainVisible(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (error && !data) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#090909] px-6 text-center text-[#F5F0E8]">
        <div className="ambient-spotlight pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="luxury-card relative z-10 max-w-lg space-y-5 p-9 sm:p-11">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#C9A45C]/40 bg-[#C9A45C]/5 text-[#C9A45C]">
            <Database className="h-6 w-6 stroke-[1.5]" />
          </div>
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-[#C9A45C]">
            Supabase Connection Needed
          </p>
          <h1 className="font-serif text-3xl font-light text-[#F5F0E8]">
            Portfolio Database Not Connected
          </h1>
          <p className="text-xs leading-relaxed text-[#929292]">{error}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="bg-[#C9A45C] px-5 py-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-[#090909] hover:bg-[#E8D9B5]"
            >
              Retry
            </button>
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 border border-[#C9A45C]/40 px-4 py-2.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#E8D9B5] hover:border-[#C9A45C]"
            >
              <Lock className="h-3.5 w-3.5 text-[#C9A45C]" />
              Owner Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#090909] text-[#F5F0E8]">
      <div className="film-grain" aria-hidden="true" />
      <GoldCursor />
      <ScrollProgress />
      <LoadingCurtain show={curtainVisible} />

      {data && (
        <>
          <Navbar visibility={data.profile.sectionVisibility} />
          <main>
            <Hero profile={data.profile} />
            {data.profile.sectionVisibility.about && <About profile={data.profile} />}
            {data.profile.sectionVisibility.skills && <Skills skills={data.skills} />}
            {data.profile.sectionVisibility.education && <Education education={data.education} />}
            {data.profile.sectionVisibility.projects && <Projects projects={data.projects} />}
            {data.profile.sectionVisibility.achievements && (
              <Achievements achievements={data.achievements} />
            )}
            {data.profile.sectionVisibility.contact && <Contact profile={data.profile} />}
          </main>
          <Footer profile={data.profile} />
        </>
      )}
    </div>
  );
}
