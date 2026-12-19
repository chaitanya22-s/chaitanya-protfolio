import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import type { SectionVisibility } from '../types';

interface NavItem {
  id: string;
  label: string;
}

interface NavbarProps {
  visibility: SectionVisibility;
}

export function Navbar({ visibility }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeId, setActiveId] = useState('home');

  const items = useMemo<NavItem[]>(
    () =>
      [
        { id: 'home', label: 'Home' },
        visibility.about ? { id: 'about', label: 'About' } : null,
        visibility.skills ? { id: 'skills', label: 'Skills' } : null,
        visibility.education ? { id: 'education', label: 'Education' } : null,
        visibility.projects ? { id: 'projects', label: 'Projects' } : null,
        visibility.achievements ? { id: 'achievements', label: 'Achievements' } : null,
        visibility.contact ? { id: 'contact', label: 'Contact' } : null,
      ].filter(Boolean) as NavItem[],
    [visibility]
  );

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
      const nearBottom =
        window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 48;
      if (nearBottom && items.length > 0) {
        setActiveId(items[items.length - 1].id);
        return;
      }
      const scrollPos = window.scrollY + window.innerHeight * 0.3;
      let current = 'home';
      for (const item of items) {
        const el = document.getElementById(item.id);
        if (el && el.offsetTop <= scrollPos) {
          current = item.id;
        }
      }
      setActiveId(current);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [items]);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const handleNavClick = (id: string) => {
    setMobileOpen(false);
    setActiveId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <>
      <header
        className={`fixed left-0 right-0 top-0 z-40 transition-all duration-500 ${
          scrolled
            ? 'border-b border-[#C9A45C]/15 bg-[#090909]/85 py-4 backdrop-blur-md'
            : 'bg-transparent py-7'
        }`}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-6 sm:px-10 lg:px-14">
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('home');
            }}
            className="group flex items-baseline gap-1 font-serif text-2xl font-medium tracking-[0.18em] text-[#F5F0E8] transition-colors hover:text-[#E8D9B5]"
            aria-label="Home — Sai Chaitanya"
          >
            SC
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#C9A45C] transition-transform duration-300 group-hover:scale-125" />
          </a>

          {/* Desktop minimal navigation */}
          <nav aria-label="Primary navigation" className="hidden items-center gap-7 lg:flex xl:gap-9">
            {items.map((item) => {
              const isActive = activeId === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.id);
                  }}
                  className={`relative py-1 text-[11px] font-medium uppercase tracking-[0.22em] transition-colors duration-300 ${
                    isActive ? 'text-[#E8D9B5]' : 'text-[#929292] hover:text-[#F5F0E8]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-gold-underline"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute -bottom-0.5 left-0 right-0 h-px bg-[#C9A45C]"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Mobile menu button */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 items-center justify-center border border-[#C9A45C]/30 text-[#E8D9B5] transition-colors hover:border-[#C9A45C] hover:text-[#C9A45C] lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Mobile Full-Screen Editorial Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="mobile-drawer"
            initial={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
            animate={{ opacity: 1, clipPath: 'inset(0 0 0% 0)' }}
            exit={{ opacity: 0, clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-30 flex flex-col justify-between bg-[#090909]/98 px-8 pb-12 pt-28 backdrop-blur-xl lg:hidden"
          >
            <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
              {items.map((item, idx) => {
                const isActive = activeId === item.id;
                return (
                  <motion.a
                    key={item.id}
                    href={`#${item.id}`}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.06 * idx, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                    onClick={(e) => {
                      e.preventDefault();
                      handleNavClick(item.id);
                    }}
                    className={`flex items-baseline gap-5 border-b border-[#F5F0E8]/8 py-4 font-serif text-3xl tracking-[0.06em] transition-colors ${
                      isActive ? 'text-[#C9A45C]' : 'text-[#F5F0E8] hover:text-[#E8D9B5]'
                    }`}
                  >
                    <span className="font-mono text-[11px] text-[#929292]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    {item.label}
                  </motion.a>
                );
              })}
            </nav>

            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.22em] text-[#929292]">
              <span>Portfolio / 2026</span>
              <span className="text-[#C9A45C]">Andhra Pradesh, India</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
