'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  Copy,
  ExternalLink,
  PhoneMissed,
  Play,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { MarketingSiteOverrides, ZeroOnboardingConfig } from '@/types/pocketdesk';
import { PRESET_CHIPS, TICKER_STEPS } from './marketingData';
import { useMarketingScrollTo } from './SmoothScrollProvider';

interface HeroHardwareRevealProps {
  query: string;
  onQueryChange: (val: string) => void;
  isBuilding: boolean;
  tickerStep: number;
  activeConfig: ZeroOnboardingConfig;
  hasGenerated: boolean;
  copiedMagic: boolean;
  auroraPulse: boolean;
  simStep: 'idle' | 'ringing' | 'rescued';
  onRunAutoSetup: (input: string) => void;
  onOpenFullOS: () => void;
  onCopyMagicLink: () => void;
  onReplayRescue: () => void;
  overrides?: MarketingSiteOverrides;
}

export function HeroHardwareReveal({
  query,
  onQueryChange,
  isBuilding,
  tickerStep,
  activeConfig,
  hasGenerated,
  copiedMagic,
  auroraPulse,
  simStep,
  onRunAutoSetup,
  onOpenFullOS,
  onCopyMagicLink,
  onReplayRescue,
  overrides,
}: HeroHardwareRevealProps) {
  const heroRef = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();
  const scrollTo = useMarketingScrollTo();
  const [selectedServiceIdx, setSelectedServiceIdx] = useState(0);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  const hardwareRotateX = useTransform(scrollYProgress, [0, 0.45], [14, 0]);
  const hardwareScale = useTransform(scrollYProgress, [0, 0.45], [0.94, 1]);
  const hardwareY = useTransform(scrollYProgress, [0, 0.45], [18, 0]);

  const activeJob = activeConfig.sampleJobRequests[0];

  return (
    <section
      ref={heroRef}
      className="relative pt-28 sm:pt-32 pb-20 sm:pb-28 px-4 sm:px-6 overflow-x-clip"
    >
      {/* Atmospheric precision field lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-24 h-[620px] flex justify-center overflow-hidden"
      >
        <div
          className={`w-[880px] h-[440px] rounded-full blur-[110px] transition-colors duration-700 ${
            auroraPulse
              ? 'bg-emerald-500/20'
              : 'bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.22),rgba(37,99,235,0.16)_50%,transparent_75%)]'
          }`}
        />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto">
        {/* Eyebrow Telemetry Badge */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="flex justify-center"
        >
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.09] text-[11px] mkt-mono uppercase tracking-wider text-sky-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            {overrides?.announcementBadge || 'Built for Local Trades · Calgary & North America'}
          </span>
        </motion.div>

        {/* Flagship Display Statement */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          className="mt-6 text-center max-w-4xl mx-auto"
        >
          <h1 className="mkt-display text-[2.45rem] sm:text-6xl lg:text-[4.65rem] font-extrabold text-slate-50 leading-[1.03] tracking-[-0.03em]">
            {overrides?.heroHeadlineLine1 || 'Never Lose Another $500 Job'}
            <span className="block bg-gradient-to-r from-sky-300 via-sky-400 to-blue-500 bg-clip-text text-transparent">
              {overrides?.heroHeadlineLine2 || 'to a Missed Call.'}
            </span>
          </h1>
          <p className="mt-5 text-base sm:text-lg text-slate-300/90 max-w-2xl mx-auto leading-relaxed">
            {overrides?.heroSubticker ||
              "While your hands are full on a job, Pocket Desk texts missed callers back in 4 seconds, scopes work from a customer photo, and locks in deposits on your Google Calendar."}
          </p>

          {/* 3-Point Objection Strip */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              Keep your existing business number
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              2-way Google Calendar sync
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              15-min setup · month-to-month
            </span>
          </div>

          {/* Primary Glowing CTA + Quick Action */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/book/pocket-desk"
              className="mkt-cta-gradient w-full sm:w-auto px-6 py-3.5 rounded-full text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              {overrides?.primaryCtaLabel || 'Book a 10-Min Demo'}
              <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={() => {
                scrollTo('#workflow');
              }}
              className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-sm font-semibold text-slate-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-sky-400 fill-sky-400/30" />
              {overrides?.secondaryCtaLabel || 'Watch 29s Job Rescue'}
            </button>
          </div>
        </motion.div>

        {/* Monospace Telemetry Ticker */}
        <div className="mt-10 max-w-4xl mx-auto rounded-full bg-white/[0.025] border border-white/[0.07] px-4 py-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-1.5 text-[11px] mkt-mono text-slate-400">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
            AVG REPLY: <strong className="text-sky-300">3.8s</strong>
          </span>
          <span>DETAILING · PLUMBING · CLEANING · LAWN &amp; SNOW</span>
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            CURRENCY: <strong>CAD</strong>
          </span>
        </div>

        {/* Perspective Tilted Flagship Hardware Cockpit Reveal */}
        <div className="mt-8 sm:mt-10" style={{ perspective: '1200px' }}>
          <motion.div
            style={
              prefersReduced
                ? undefined
                : {
                    rotateX: hardwareRotateX,
                    scale: hardwareScale,
                    y: hardwareY,
                    transformStyle: 'preserve-3d',
                  }
            }
            className="mkt-conic-beam rounded-[28px] p-[1px] bg-[#0B0E17] shadow-[0_40px_120px_-28px_rgba(37,99,235,0.45)]"
          >
            <div className="rounded-[27px] bg-[#0A0D14]/95 border border-white/[0.08] overflow-hidden">
              {/* Cockpit Hardware Header + Live Zero-Onboarding Builder Bar */}
              <div className="px-4 sm:px-6 py-4 border-b border-white/[0.08] bg-white/[0.02] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/70" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] mkt-mono uppercase tracking-wider text-slate-400 truncate">
                      LIVE COMMAND COCKPIT · {activeConfig.city}
                    </p>
                    <p className="text-sm font-semibold text-white truncate">
                      {activeConfig.businessName}
                    </p>
                  </div>
                </div>

                {/* Live Business Builder Input */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onRunAutoSetup(query);
                  }}
                  className="flex-1 max-w-xl flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                >
                  <div className="relative flex-1 min-w-0">
                    <Sparkles className="w-3.5 h-3.5 text-sky-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={query}
                      onChange={(e) => onQueryChange(e.target.value)}
                      placeholder="Type your business & city (e.g. Summit Detailing Calgary)"
                      aria-label="Enter your business name and city to preview your custom setup"
                      className="w-full rounded-xl bg-[#06070A] border border-white/[0.12] pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400/70"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isBuilding || !query.trim()}
                    className="mkt-cta-gradient px-4 py-2 rounded-xl text-xs font-semibold text-white disabled:opacity-50 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {isBuilding ? 'Wiring Setup...' : 'Build My Setup'}
                  </button>
                </form>
              </div>

              {/* Preset Industry Chips + Status Ticker */}
              <div className="px-4 sm:px-6 py-2.5 border-b border-white/[0.06] bg-[#07090F] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] mkt-mono text-slate-500 uppercase tracking-wider">
                    1-Tap Trade Preview:
                  </span>
                  {PRESET_CHIPS.map((chip) => {
                    const isSelected = activeConfig.businessName
                      .toLowerCase()
                      .includes(chip.query.split(' ')[0].toLowerCase());
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => onRunAutoSetup(chip.query)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-sky-500/15 border-sky-400/45 text-sky-200'
                            : 'bg-white/[0.03] border-white/[0.08] text-slate-300 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  {hasGenerated && (
                    <button
                      type="button"
                      onClick={onCopyMagicLink}
                      className="px-3 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] text-[11px] text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedMagic ? (
                        <Check className="w-3 h-3 text-emerald-400" />
                      ) : (
                        <Copy className="w-3 h-3 text-sky-300" />
                      )}
                      {copiedMagic ? 'Copied Setup Link' : 'Copy Magic Link'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenFullOS}
                    className="px-3 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    See My Live Setup
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Animated AI Setup Progress Banner */}
              <AnimatePresence initial={false}>
                {isBuilding && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden border-b border-sky-500/25 bg-sky-500/[0.07]"
                  >
                    <div className="px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-200">
                      <span className="inline-flex items-center gap-2 mkt-mono">
                        <span className="w-2 h-2 rounded-full bg-sky-400 animate-ping" />
                        {TICKER_STEPS[tickerStep] ?? TICKER_STEPS[0]}...
                      </span>
                      <span className="mkt-mono text-[11px] text-sky-300/80">
                        Step {tickerStep + 1} / {TICKER_STEPS.length}
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Cockpit Dual-Pane Screen (Trade-Native Terminology Only) */}
              <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left Column: Live Missed-Call Rescue Thread */}
                <div className="lg:col-span-7 rounded-2xl bg-[#07090F] border border-white/[0.07] p-4 sm:p-5 flex flex-col justify-between gap-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center">
                        <PhoneMissed className="w-4 h-4 text-red-400" />
                      </span>
                      <div>
                        <p className="text-xs font-semibold text-white">
                          Missed-Call Auto-Text Thread
                        </p>
                        <p className="text-[11px] mkt-mono text-slate-400">
                          {activeConfig.phone} · Ringless Rescue
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onReplayRescue}
                      className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] font-medium text-sky-200 cursor-pointer transition-colors"
                    >
                      {simStep === 'ringing' ? 'Dispatching 4s Text...' : 'Replay 4s Rescue'}
                    </button>
                  </div>

                  <div className="space-y-3 text-left">
                    {simStep === 'ringing' && (
                      <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-3.5 py-2.5 flex items-center justify-between text-xs text-red-200">
                        <span className="inline-flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-red-400 animate-ping" />
                          Incoming call missed while crew is on-site...
                        </span>
                        <span className="mkt-mono text-[10px] text-red-300">0:01s</span>
                      </div>
                    )}

                    <div className="rounded-xl bg-red-500/[0.08] border border-red-500/20 px-3.5 py-2 text-[11px] text-red-200 flex items-center justify-between gap-2">
                      <span>
                        Missed Call · {activeJob?.contactName || 'Local Customer'}
                      </span>
                      <span className="mkt-mono text-slate-400">Spam check passed</span>
                    </div>

                    <div className="ml-auto max-w-[92%] rounded-2xl rounded-br-sm bg-gradient-to-br from-sky-500/25 to-blue-600/30 border border-sky-400/35 px-4 py-3 text-xs text-slate-100 leading-relaxed">
                      <div className="flex items-center justify-between gap-2 text-[10px] mkt-mono uppercase tracking-wider text-sky-300 mb-1">
                        <span>Pocket Desk · Auto-Text</span>
                        <span>Sent in 3.8s</span>
                      </div>
                      {activeConfig.customMissedCallScript}
                    </div>

                    {simStep !== 'ringing' && (
                      <>
                        <div className="max-w-[88%] rounded-2xl rounded-bl-sm bg-white/[0.05] border border-white/[0.09] px-4 py-2.5 text-xs text-slate-200 leading-relaxed">
                          {activeJob?.inboundMessage ||
                            'Need an estimate this week — can you fit me in Thursday afternoon?'}
                        </div>

                        <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-2 text-emerald-200 font-medium">
                            <CalendarCheck2 className="w-4 h-4 text-emerald-400" />
                            Moved to Booked Jobs · Est.{' '}
                            <strong className="mkt-mono text-white">
                              ${activeJob?.estimatedValue ?? 890} CAD
                            </strong>
                          </span>
                          <span className="mkt-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                            DEPOSIT LOCKED
                          </span>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Right Column: Live Service Pricing & Trade-Native Telemetry */}
                <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                  {/* KPI Mini Grid (Trade-Native Terms Only) */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { label: 'New Job Requests', value: '14', tone: 'text-sky-300' },
                      { label: 'Missed Calls', value: '100% Saved', tone: 'text-emerald-300' },
                      { label: 'Sent Estimates', value: '$4,280', tone: 'text-slate-100' },
                      { label: '5-Star Reviews', value: '4.9 ★ (62)', tone: 'text-amber-300' },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-xl bg-[#07090F] border border-white/[0.07] p-3 text-left"
                      >
                        <p className="text-[10px] mkt-mono uppercase tracking-wider text-slate-500">
                          {stat.label}
                        </p>
                        <p className={`mt-1 text-base sm:text-lg mkt-mono font-bold ${stat.tone}`}>
                          {stat.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Active Service Menu */}
                  <div className="rounded-2xl bg-[#07090F] border border-white/[0.07] p-4 flex-1 text-left">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="text-[11px] mkt-mono uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5 text-sky-400" />
                        Loaded Service Menu
                      </span>
                      <span className="text-[10px] mkt-mono text-emerald-400">
                        Photo-AI Ready
                      </span>
                    </div>

                    <div className="space-y-2">
                      {activeConfig.topServices.slice(0, 3).map((srv, idx) => {
                        const isPicked = selectedServiceIdx === idx;
                        return (
                          <button
                            key={srv.name}
                            type="button"
                            onClick={() => setSelectedServiceIdx(idx)}
                            className={`w-full rounded-xl px-3 py-2.5 border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isPicked
                                ? 'bg-sky-500/12 border-sky-400/40'
                                : 'bg-white/[0.02] border-white/[0.06] hover:border-white/15'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-slate-100 truncate">
                                {srv.name}
                              </p>
                              <p className="text-[10px] mkt-mono text-slate-500">
                                {srv.durationMins} mins · Auto-Deposit Eligible
                              </p>
                            </div>
                            <span className="text-xs mkt-mono font-semibold text-emerald-300 shrink-0">
                              {srv.priceRange}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        No credit card or login required
                      </span>
                      <button
                        type="button"
                        onClick={onOpenFullOS}
                        className="text-sky-300 hover:text-sky-200 font-medium cursor-pointer"
                      >
                        Launch OS →
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
