'use client';

import React, { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  Bot,
  CalendarCheck2,
  Check,
  CheckCircle2,
  MapPin,
  Mic,
  Monitor,
  Navigation,
  PhoneMissed,
  Play,
  Sparkles,
  Truck,
} from 'lucide-react';
import { MarketingSiteOverrides } from '@/types/pocketdesk';
import { MagneticButton } from './MagneticButton';
import { trackEvent } from '@/components/telemetry/TelemetryBeacon';
import { useMarketingScrollTo } from './SmoothScrollProvider';

const TopographicFieldCanvas = dynamic(
  () => import('./TopographicFieldCanvas').then((m) => m.TopographicFieldCanvas),
  { ssr: false }
);

interface SpatialHeroDeckProps {
  heroMode: 'truck' | 'desk';
  onSetHeroMode: (mode: 'truck' | 'desk') => void;
  overrides?: MarketingSiteOverrides;
}

const VOICE_CAPTURES = [
  {
    raw: '“Two-story soffit & gutter flush, steep front pitch, Thursday morning.”',
    tier: 'Better Tier · $640 CAD',
    deposit: '$160 deposit ready',
  },
  {
    raw: '“2024 Porsche Macan full ceramic coat, driveway service, NW Calgary.”',
    tier: 'Best Tier · $1,090 CAD',
    deposit: '$275 deposit ready',
  },
];

export function SpatialHeroDeck({
  heroMode,
  onSetHeroMode,
  overrides,
}: SpatialHeroDeckProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const deckWrapRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const scrollTo = useMarketingScrollTo();

  const [voiceIdx, setVoiceIdx] = useState(0);
  const [capturingVoice, setCapturingVoice] = useState(false);
  const [onMyWaySent, setOnMyWaySent] = useState(false);
  const [briefApproved, setBriefApproved] = useState(false);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const scrollRotateX = useTransform(scrollYProgress, [0, 0.42], [11, 0]);
  const scrollScale = useTransform(scrollYProgress, [0, 0.42], [0.955, 1]);
  const scrollY = useTransform(scrollYProgress, [0, 0.42], [22, 0]);

  // Subtle pointer-driven 3D tilt parallax
  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);
  const tiltX = useSpring(rawTiltX, { stiffness: 200, damping: 24 });
  const tiltY = useSpring(rawTiltY, { stiffness: 200, damping: 24 });

  const handleDeckMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReduced) return;
    const rect = deckWrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawTiltY.set(nx * 5.5);
    rawTiltX.set(-ny * 4.5);
  };

  const handleDeckLeave = () => {
    rawTiltX.set(0);
    rawTiltY.set(0);
  };

  const handleSimulateVoice = () => {
    if (capturingVoice) return;
    setCapturingVoice(true);
    window.setTimeout(() => {
      setVoiceIdx((v) => (v + 1) % VOICE_CAPTURES.length);
      setCapturingVoice(false);
    }, 650);
  };

  const activeCapture = VOICE_CAPTURES[voiceIdx];

  return (
    <section
      ref={sectionRef}
      className="relative pt-28 sm:pt-32 pb-20 sm:pb-28 px-4 sm:px-6 overflow-x-clip"
    >
      {/* Full-bleed Interactive Topographic Particle & Light-Beam Field */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <TopographicFieldCanvas />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#030305] to-transparent"
        />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto">
        {/* Shimmer Eyebrow Pill */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="flex justify-center"
        >
          <span className="mkt-shimmer-pill inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0A0B10]/90 border border-[#00E5FF]/25 text-[10px] sm:text-[11px] mkt-mono uppercase tracking-[0.14em] text-[#00E5FF]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF] animate-pulse" />
            {overrides?.announcementBadge ||
              'AI-Native Operating System for Trades & Field Teams'}
          </span>
        </motion.div>

        {/* Kinetic Staggered Metallic Headline */}
        <div className="mt-7 text-center max-w-4xl mx-auto">
          <motion.h1
            initial={prefersReduced ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="mkt-display text-[2.4rem] sm:text-6xl lg:text-[4.65rem] font-bold leading-[1.01] tracking-[-0.04em]"
          >
            <span className="mkt-metallic-text block">
              {overrides?.heroHeadlineLine1 || 'Your Entire Trade Business.'}
            </span>
            <span className="mkt-cyan-metallic block mt-1">
              {overrides?.heroHeadlineLine2 || 'Running on Autopilot.'}
            </span>
          </motion.h1>

          <motion.p
            initial={prefersReduced ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="mt-5 text-sm sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed"
          >
            {overrides?.heroSubticker ||
              'Pocket Desk rescues every missed call in seconds, quotes from a job-site photo, syncs your Google Calendar, and locks deposits straight from the truck.'}
          </motion.p>

          {/* CTA Row */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3"
          >
            <MagneticButton
              onClick={() => {
                trackEvent('cta_founding_click', { placement: 'hero_primary' });
                scrollTo('#pricing');
              }}
              radius={80}
              strength={0.25}
              className="mkt-primary-cta w-full sm:w-auto px-7 py-3.5 rounded-full text-sm font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {overrides?.primaryCtaLabel || 'Claim Founding Access'}
              <ArrowRight className="w-4 h-4" />
            </MagneticButton>
            <button
              type="button"
              onClick={() => scrollTo('#sandbox')}
              className="w-full sm:w-auto px-7 py-3.5 rounded-full bg-[#0A0B10]/90 hover:bg-white/[0.06] border border-white/[0.12] hover:border-[#00E5FF]/40 text-sm font-semibold text-slate-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-[#00E5FF] fill-[#00E5FF]/20" />
              {overrides?.secondaryCtaLabel || 'Launch Live Sandbox'}
            </button>
          </motion.div>

          {/* Compact Telemetry Strip */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.34 }}
            className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] mkt-mono text-slate-500"
          >
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" />
              CALLER REPLY: <strong className="text-slate-200">3.8s</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#00E5FF]" />
              KEEP YOUR NUMBER
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#7C3AED]" />
              2-WAY GOOGLE CALENDAR
            </span>
          </motion.div>
        </div>

        {/* 3D Spatial Interactive Command Deck */}
        <div
          ref={deckWrapRef}
          onMouseMove={handleDeckMove}
          onMouseLeave={handleDeckLeave}
          className="mt-12 sm:mt-14 [perspective:1400px]"
        >
          <motion.div
            style={
              prefersReduced
                ? undefined
                : {
                    rotateX: scrollRotateX,
                    scale: scrollScale,
                    y: scrollY,
                  }
            }
          >
            <motion.div
              style={
                prefersReduced
                  ? undefined
                  : { rotateX: tiltX, rotateY: tiltY, transformStyle: 'preserve-3d' }
              }
              className="rounded-2xl sm:rounded-3xl bg-[#0A0B10]/92 border border-white/[0.1] shadow-[0_40px_110px_-30px_rgba(0,0,0,0.95),0_0_0_1px_rgba(0,229,255,0.08),inset_0_1px_0_rgba(255,255,255,0.12)] overflow-hidden"
            >
              {/* Deck Hardware Chrome Bar */}
              <div className="px-4 sm:px-5 py-3 border-b border-white/[0.07] bg-[#06070B] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                  </div>
                  <span className="mkt-mono text-[11px] text-slate-400 truncate">
                    pocketdesk.os /{' '}
                    <span className="text-[#00E5FF]">
                      {heroMode === 'truck' ? 'truck-mode' : 'desk-command'}
                    </span>
                  </span>
                </div>

                {/* Working Truck Mode ↔ Desk Mode Toggle */}
                <div className="inline-flex items-center p-0.5 rounded-full bg-white/[0.04] border border-white/[0.09]">
                  {(
                    [
                      { id: 'truck', label: 'Truck Mode', icon: Truck },
                      { id: 'desk', label: 'Desk Mode', icon: Monitor },
                    ] as const
                  ).map((item) => {
                    const active = heroMode === item.id;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          if (heroMode !== item.id) {
                            trackEvent('mode_toggled', { mode: item.id });
                          }
                          onSetHeroMode(item.id);
                        }}
                        className={`relative px-3 py-1 rounded-full text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active ? 'text-[#030305]' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="hero-spatial-mode-pill"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-full bg-[#00E5FF]"
                          />
                        )}
                        <Icon className="relative z-10 w-3 h-3" />
                        <span className="relative z-10">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Deck Interactive Viewport */}
              <div className="p-4 sm:p-6 min-h-[360px] bg-[linear-gradient(to_right,rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.02)_1px,transparent_1px)] [background-size:32px_32px]">
                <AnimatePresence mode="wait">
                  {heroMode === 'truck' ? (
                    <motion.div
                      key="truck"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.22 }}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-4"
                    >
                      {/* Next Field Stop Card */}
                      <div className="lg:col-span-5 rounded-2xl bg-[#06070B] border border-white/[0.08] p-5 flex flex-col justify-between gap-5">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="mkt-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-[#10B981]/12 border border-[#10B981]/30 text-[#10B981]">
                              Next Booked Job
                            </span>
                            <span className="mkt-mono text-xs text-slate-400">
                              10:30 AM · NW
                            </span>
                          </div>
                          <div>
                            <h3 className="mkt-display text-lg font-bold text-white">
                              Jordan Vance — Ceramic Coat
                            </h3>
                            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[#00E5FF]" />
                              214 Tuscany Ridge Blvd · Deposit Locked ($275)
                            </p>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <button
                            type="button"
                            onClick={() => setOnMyWaySent((v) => !v)}
                            className={`w-full py-3.5 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                              onMyWaySent
                                ? 'bg-[#10B981]/15 border border-[#10B981]/45 text-[#10B981]'
                                : 'bg-[#00E5FF] hover:brightness-110 text-[#030305]'
                            }`}
                          >
                            {onMyWaySent ? (
                              <>
                                <CheckCircle2 className="w-4 h-4" />
                                SMS Sent: &ldquo;En Route — 14 min ETA&rdquo;
                              </>
                            ) : (
                              <>
                                <Navigation className="w-4 h-4" />
                                One-Tap &ldquo;On My Way&rdquo; SMS
                              </>
                            )}
                          </button>
                          <p className="mkt-mono text-[10px] text-center text-slate-500">
                            HIGH-CONTRAST GLOVE-FRIENDLY TAP TARGETS
                          </p>
                        </div>
                      </div>

                      {/* Voice-Note AI Quote Capture */}
                      <div className="lg:col-span-7 rounded-2xl bg-[#06070B] border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="w-7 h-7 rounded-lg bg-[#00E5FF]/12 border border-[#00E5FF]/30 flex items-center justify-center">
                              <Mic className="w-3.5 h-3.5 text-[#00E5FF]" />
                            </span>
                            <div>
                              <p className="text-xs font-semibold text-white">
                                Voice-Note AI Quote Capture
                              </p>
                              <p className="mkt-mono text-[10px] text-slate-500">
                                Dictate in the driveway → structured estimate
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleSimulateVoice}
                            className="px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.12] text-[11px] mkt-mono text-[#00E5FF] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            {capturingVoice ? 'Parsing...' : 'Cycle Voice Sample'}
                          </button>
                        </div>

                        <div className="rounded-xl bg-[#0E1017] border border-white/[0.06] p-4 space-y-3">
                          <div className="flex items-center gap-1 h-5" aria-hidden="true">
                            {[18, 42, 78, 56, 90, 44, 68, 30, 82, 52, 74, 38, 64, 28, 70, 48].map(
                              (h, idx) => (
                                <motion.span
                                  key={idx}
                                  animate={
                                    capturingVoice
                                      ? { height: ['20%', `${h}%`, '30%'] }
                                      : { height: `${Math.max(20, Math.round(h * 0.45))}%` }
                                  }
                                  transition={{
                                    duration: 0.45,
                                    repeat: capturingVoice ? Infinity : 0,
                                    delay: idx * 0.03,
                                  }}
                                  className="w-1 rounded-full bg-[#00E5FF]/80"
                                />
                              )
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-slate-200 italic">
                            {activeCapture.raw}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-xl bg-[#00E5FF]/[0.06] border border-[#00E5FF]/25 p-3">
                            <p className="mkt-mono text-[10px] text-[#00E5FF] uppercase">
                              AI Parsed Estimate
                            </p>
                            <p className="text-sm font-bold text-white mt-0.5 mkt-mono">
                              {activeCapture.tier}
                            </p>
                          </div>
                          <div className="rounded-xl bg-[#10B981]/[0.07] border border-[#10B981]/30 p-3 flex items-center justify-between">
                            <div>
                              <p className="mkt-mono text-[10px] text-[#10B981] uppercase">
                                Deposit Link
                              </p>
                              <p className="text-sm font-bold text-white mt-0.5 mkt-mono">
                                {activeCapture.deposit}
                              </p>
                            </div>
                            <Check className="w-4 h-4 text-[#10B981]" />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="desk"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.22 }}
                      className="space-y-4"
                    >
                      {/* Live KPI Telemetry Row */}
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        {[
                          { label: 'Missed Calls Rescued', value: '18', delta: '+4 today', color: 'text-[#00E5FF]' },
                          { label: 'Sent Estimates', value: '$14,820', delta: '7 open', color: 'text-white' },
                          { label: 'Booked Jobs', value: '29', delta: '94% filled', color: 'text-[#10B981]' },
                          { label: 'Deposits Locked', value: '$6,450', delta: 'Automated', color: 'text-[#10B981]' },
                        ].map((kpi) => (
                          <div
                            key={kpi.label}
                            className="rounded-xl bg-[#06070B] border border-white/[0.08] p-3.5"
                          >
                            <p className="mkt-mono text-[10px] uppercase tracking-wider text-slate-500">
                              {kpi.label}
                            </p>
                            <p className={`mkt-mono text-xl sm:text-2xl font-bold mt-1.5 ${kpi.color}`}>
                              {kpi.value}
                            </p>
                            <p className="mkt-mono text-[10px] text-slate-400 mt-1">
                              {kpi.delta}
                            </p>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        {/* AI Executive Assistant Briefing */}
                        <div className="lg:col-span-7 rounded-2xl bg-[#06070B] border border-[#00E5FF]/20 p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-2 text-xs font-semibold text-white">
                              <Bot className="w-4 h-4 text-[#00E5FF]" />
                              AI Executive Assistant — Intraday Briefing
                            </span>
                            <span className="mkt-mono text-[10px] text-emerald-400">
                              14:22 MST
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">
                            Three callers reached voicemail during your 1:00 PM install. Auto-SMS replied in <span className="mkt-mono text-[#00E5FF]">3.6s</span>; two sent photos and received Good/Better/Best estimates. Ready to lock the 4:30 PM deposit window?
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setBriefApproved(true)}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold mkt-mono cursor-pointer transition-colors ${
                                briefApproved
                                  ? 'bg-[#10B981]/20 border border-[#10B981]/40 text-[#10B981]'
                                  : 'bg-[#00E5FF] text-[#030305]'
                              }`}
                            >
                              {briefApproved ? '✓ Sent Follow-Up & Hold Slot' : 'Approve & Send Slot'}
                            </button>
                            <span className="mkt-mono text-[10px] text-slate-500">
                              Zero manual typing required
                            </span>
                          </div>
                        </div>

                        {/* Live Automated Deposit Flow */}
                        <div className="lg:col-span-5 rounded-2xl bg-[#06070B] border border-white/[0.08] p-4 space-y-2.5">
                          <p className="mkt-mono text-[10px] uppercase tracking-wider text-slate-500">
                            Automated Deposit Flow
                          </p>
                          {[
                            { icon: PhoneMissed, title: 'Missed Call · (403) 555-0821', tag: '4s SMS', tone: 'text-[#00E5FF]' },
                            { icon: Sparkles, title: 'Photo Estimate · Roof Moss', tag: '$890 Sent', tone: 'text-[#7C3AED]' },
                            { icon: CalendarCheck2, title: 'Deposit Paid · M. Chen', tag: '+$225', tone: 'text-[#10B981]' },
                          ].map((row) => {
                            const Icon = row.icon;
                            return (
                              <div
                                key={row.title}
                                className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.025] border border-white/[0.05] px-3 py-2 text-xs"
                              >
                                <span className="flex items-center gap-2 text-slate-200 truncate">
                                  <Icon className={`w-3.5 h-3.5 shrink-0 ${row.tone}`} />
                                  <span className="truncate">{row.title}</span>
                                </span>
                                <span className={`mkt-mono text-[10px] shrink-0 ${row.tone}`}>
                                  {row.tag}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
