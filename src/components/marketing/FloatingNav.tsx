'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion, useMotionValueEvent, useScroll } from 'motion/react';
import { ArrowRight, Mail } from 'lucide-react';
import { PocketDeskLogo, PocketDeskWordmark } from '@/components/ui/PocketDeskLogo';
import { useMarketingScrollTo } from './SmoothScrollProvider';

interface FloatingNavProps {
  onOpenSupport: () => void;
}

const NAV_LINKS = [
  { label: 'Workflow', target: '#workflow' },
  { label: 'Modes', target: '#modes' },
  { label: 'Features', target: '#features' },
  { label: 'Calculator', target: '#calculator' },
  { label: 'Pricing', target: '#pricing' },
] as const;

export function FloatingNav({ onOpenSupport }: FloatingNavProps) {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const scrollTo = useMarketingScrollTo();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const next = latest > 40;
    if (next !== scrolled) {
      setScrolled(next);
    }
  });

  return (
    <header className="fixed inset-x-0 top-0 z-50 pointer-events-none px-3 sm:px-6 pt-3 sm:pt-4 flex justify-center">
      <motion.nav
        aria-label="Primary marketing navigation"
        layout
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        className={`pointer-events-auto w-full flex items-center justify-between gap-2 sm:gap-4 transition-colors duration-300 ${
          scrolled
            ? 'max-w-[920px] h-14 px-3.5 sm:px-5 rounded-full bg-[#06070A]/82 backdrop-blur-xl border border-white/[0.09] shadow-[0_18px_48px_-14px_rgba(0,0,0,0.88),inset_0_1px_0_rgba(255,255,255,0.08)]'
            : 'max-w-7xl h-16 px-2 sm:px-4 rounded-2xl bg-transparent border border-transparent'
        }`}
      >
        <button
          type="button"
          onClick={() => scrollTo(0)}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer text-left group"
        >
          <PocketDeskLogo size={28} />
          <PocketDeskWordmark className="text-[15px] sm:text-base" />
        </button>

        <div className="hidden md:flex items-center gap-1 lg:gap-2">
          {NAV_LINKS.map((item) => (
            <button
              key={item.target}
              type="button"
              onClick={() => scrollTo(item.target)}
              className="px-3 py-1.5 rounded-full text-xs font-medium text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSupport}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium text-slate-300 hover:text-sky-300 hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5 text-sky-400" />
            Support
          </button>

          <Link
            href="/book/pocket-desk"
            className="mkt-conic-beam mkt-conic-beam-soft rounded-full group relative inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1222] border border-sky-400/30 hover:border-sky-300/60 transition-colors whitespace-nowrap"
          >
            <span className="relative z-10 inline-flex items-center gap-1.5">
              Book a Demo
              <ArrowRight className="w-3.5 h-3.5 text-sky-300 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
          </Link>
        </div>
      </motion.nav>
    </header>
  );
}
