import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import type { ProfileData } from '../types';

export function Footer({ profile }: { profile: ProfileData }) {
  return (
    <footer className="border-t border-[#C9A45C]/15 bg-[#090909] px-6 py-12 sm:px-10 lg:px-14">
      <div className="mx-auto flex max-w-[1320px] flex-col items-center justify-between gap-6 sm:flex-row">
        <div className="flex flex-col items-center gap-1 sm:items-start">
          <span className="font-serif text-xl tracking-[0.14em] text-[#E8D9B5]">
            SC<span className="text-[#C9A45C]">.</span>
          </span>
          <p className="text-xs text-[#929292]">
            &copy; {new Date().getFullYear()} {profile.fullName || 'Personal Portfolio'}.
          </p>
        </div>

        {profile.tagline && (
          <p className="font-serif text-sm italic tracking-[0.04em] text-[#C9A45C]/80">
            {profile.tagline}
          </p>
        )}

        <Link
          to="/admin"
          className="inline-flex items-center gap-2 border border-[#F5F0E8]/10 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292] transition-colors hover:border-[#C9A45C]/50 hover:text-[#E8D9B5]"
          aria-label="Owner Dashboard"
        >
          <Lock className="h-3 w-3 text-[#C9A45C]/75" />
          Owner Portal
        </Link>
      </div>
    </footer>
  );
}
