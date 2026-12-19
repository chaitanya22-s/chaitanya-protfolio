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
import { VERIFIED_FALLBACK_PORTFOLIO } from '../data/verifiedPortfolio';
import { trackEvent } from '../lib/analytics';
import { api } from '../lib/api';
import type { PortfolioResponse } from '../types';

export function PortfolioPage() {
  const [data, setData] = useState<PortfolioResponse | null>(null);
  const [curtainVisible, setCurtainVisible] = useState(true);

  useEffect(() => {
    let active = true;
    const minDelay = new Promise((r) => setTimeout(r, 650));

    Promise.all([
      api
        .get<PortfolioResponse>('/api/portfolio')
        .then((res) => ({ res, live: true }))
        .catch(() => ({ res: VERIFIED_FALLBACK_PORTFOLIO, live: false })),
      minDelay,
    ]).then(([{ res, live }]) => {
      if (!active) return;
      setData(res);
      setCurtainVisible(false);
      if (live) {
        trackEvent('page_view', 'home', '/');
      }
    });

    return () => {
      active = false;
    };
  }, []);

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
