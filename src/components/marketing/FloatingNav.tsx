'use client';

import React, { useState } from 'react';
import { motion, useMotionValueEvent, useScroll } from 'motion/react';
import { ArrowRight, Search } from 'lucide-react';
import { PocketDeskLogo, PocketDeskWordmark } from '@/components/ui/PocketDeskLogo';
import { useMarketingScrollTo } from './SmoothScrollProvider';
import { MagneticButton } from './MagneticButton';
import { trackEvent } from '@/components/telemetry/TelemetryBeacon';

interface FloatingNavProps {
  onOpenCommand: () => void;
}

const NAV_LINKS = [
  { label: 'Engine', target: '#engine' },
  { label: 'Sandbox', target: '#sandbox' },
  { label: 'Circuit', target: '#circuit' },
  { label: 'Pricing', target: '#pricing' },
] as const;

export function FloatingNav({ onOpenCommand }: FloatingNavProps) {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const scrollTo = useMarketingScrollTo();

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const next = latest > 36;
    if (next !== scrolled) setScrolled(next);
  });

  return (
    <header className="fixed inset-x-0 top-0 z-50 pointer-events-none px-3 sm:px-5 pt-3 sm:pt-4 flex justify-center">
      <motion.nav
        aria-label="Primary marketing navigation"
        layout
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        className={`pointer-events-auto w-full flex items-center justify-between gap-2 sm:gap-3 rounded-full mkt-glass-pill transition-[max-width,height,padding] duration-300 ${
          scrolled
            ? 'max-w-[920px] h-13 px-3 sm:px-4'
            : 'max-w-[1040px] h-14 px-3.5 sm:px-5'
        }`}
      >
        {/* Brand + Live Status */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => scrollTo(0)}
            className="flex items-center gap-2 cursor-pointer text-left shrink-0"
          >
            <PocketDeskLogo size={26} />
            <PocketDeskWordmark className="text-sm sm:text-[15px]" />
          </button>

          <span className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[10px] mkt-mono tracking-wider text-emerald-300 uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Systems Online
          </span>
        </div>

        {/* Concise Section Anchors */}
        <div className="hidden md:flex items-center gap-0.5">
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

        {/* Command Trigger + Magnetic CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              trackEvent('command_k_opened', { source: 'floating_nav' });
              onOpenCommand();
            }}
            aria-label="Open command menu"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-[11px] mkt-mono text-slate-300 hover:text-[#00E5FF] transition-colors cursor-pointer"
          >
            <Search className="w-3 h-3 text-slate-400" />
            <span className="hidden sm:inline text-slate-400">Cmd</span>
            <kbd className="text-[10px] px-1 py-0 rounded bg-white/[0.07] text-slate-200">
              ⌘K
            </kbd>
          </button>

          <MagneticButton
            onClick={() => {
              trackEvent('cta_founding_click', { placement: 'floating_nav' });
              scrollTo('#pricing');
            }}
            radius={80}
            strength={0.22}
            className="mkt-primary-cta rounded-full px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span className="hidden sm:inline">Claim Access</span>
            <span className="sm:hidden">Access</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </MagneticButton>
        </div>
      </motion.nav>
    </header>
  );
}
