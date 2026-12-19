import { useEffect, useState } from 'react';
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
        setError(err instanceof Error ? err.message : 'Unable to load portfolio.');
        setCurtainVisible(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (error && !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#090909] px-6 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-[#C9A45C]">
          Service Notice
        </p>
        <h1 className="mt-4 font-serif text-4xl text-[#F5F0E8]">
          Portfolio Temporarily Unavailable
        </h1>
        <p className="mt-3 max-w-md text-sm text-[#929292]">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-8 border border-[#C9A45C] px-6 py-2.5 text-[11px] uppercase tracking-[0.22em] text-[#E8D9B5] transition-colors hover:bg-[#C9A45C] hover:text-[#090909]"
        >
          Retry
        </button>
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
