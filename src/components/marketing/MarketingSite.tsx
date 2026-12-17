'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useMotionValue,
  useSpring,
} from 'motion/react';
import {
  Sparkles,
  PhoneMissed,
  ArrowRight,
  Copy,
  Check,
  ShieldCheck,
  ExternalLink,
  Smartphone,
  Layers,
  Building2,
} from 'lucide-react';
import { geminiService } from '@/services/geminiService';
import { dataService, encodeMagicConfig } from '@/services/dataService';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { ZeroOnboardingConfig } from '@/types/pocketdesk';
import { ScrollytellingRescue } from './ScrollytellingRescue';
import { BentoSpotlightGrid } from './BentoSpotlightGrid';

const PRESET_CHIPS = [
  'Apex Mobile Detailing Calgary',
  'Sparkle STR Cleaning Canmore',
  'Ironclad Plumbing Edmonton',
];

const TICKER_STEPS = [
  'Finding services & tone',
  'Wiring missed-call text-back',
  'Pre-loading Pocket Desk',
];

const DEFAULT_PHONE_CONFIG: ZeroOnboardingConfig = {
  businessName: 'Apex Mobile Detailing',
  vertical: 'detailing',
  city: 'Calgary, AB',
  phone: '+1 (403) 555-0142',
  brandTone: 'Sharp, convenience-first mobile pro',
  topServices: [
    {
      name: 'Full Interior & Exterior Reset',
      priceRange: '$240 – $340',
      defaultPrice: 290,
      durationMins: 90,
    },
    {
      name: '3-Year Ceramic Coating',
      priceRange: '$750 – $1,150',
      defaultPrice: 890,
      durationMins: 90,
    },
    {
      name: 'Express Wash & Pet Hair Removal',
      priceRange: '$140 – $210',
      defaultPrice: 175,
      durationMins: 60,
    },
  ],
  customMissedCallScript:
    'Hey! Sorry we missed your call at Apex Mobile Detailing — our crew has the pressure washer running. What vehicle & package are you looking for?',
  sampleJobRequests: [
    {
      contactName: 'Jordan Vance',
      contactPhone: '+1 (403) 555-0419',
      service: '3-Year Ceramic Coating',
      estimatedValue: 890,
      inboundMessage:
        '2024 Porsche Macan in chalk grey — can you do my driveway Thursday?',
    },
  ],
};

export function MarketingSite() {
  const router = useRouter();
  const { pushToast } = usePocketDesk();

  // Morphing header scroll animation
  const { scrollY } = useScroll();
  const navWidth = useTransform(scrollY, [0, 120], ['100%', 'min(92vw, 880px)']);
  const navTop = useTransform(scrollY, [0, 120], [0, 14]);
  const navRadius = useTransform(scrollY, [0, 120], [0, 9999]);
  const navBg = useTransform(
    scrollY,
    [0, 120],
    ['rgba(7, 8, 13, 0)', 'rgba(17, 19, 29, 0.85)']
  );
  const navBorder = useTransform(
    scrollY,
    [0, 120],
    ['rgba(255, 255, 255, 0)', 'rgba(255, 255, 255, 0.12)']
  );

  // 3D Tilt for Hero Titanium Phone
  const phoneCardRef = useRef<HTMLDivElement>(null);
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [8, -8]), {
    stiffness: 200,
    damping: 22,
  });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-10, 10]), {
    stiffness: 200,
    damping: 22,
  });

  // Zero-Onboarding AI Engine state
  const [query, setQuery] = useState('');
  const [isBuilding, setIsBuilding] = useState(false);
  const [tickerStep, setTickerStep] = useState(0);
  const [activeConfig, setActiveConfig] =
    useState<ZeroOnboardingConfig>(DEFAULT_PHONE_CONFIG);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [copiedMagic, setCopiedMagic] = useState(false);

  // Live Phone Missed-Call Simulation state
  const [simStep, setSimStep] = useState<'idle' | 'ringing' | 'rescued'>('idle');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(
    'monthly'
  );
  const [activeNavMode, setActiveNavMode] = useState<'website' | 'hq' | 'os'>(
    'website'
  );

  const headlineWords = useMemo(
    () => ['Never', 'miss', 'a', 'job', 'while', 'your', 'hands', 'are', 'full.'],
    []
  );

  async function runAutoSetup(inputText: string) {
    const trimmed = inputText.trim();
    if (!trimmed || isBuilding) return;
    setQuery(trimmed);
    setIsBuilding(true);
    setTickerStep(0);
    setSimStep('idle');

    const stepTimer1 = window.setTimeout(() => setTickerStep(1), 420);
    const stepTimer2 = window.setTimeout(() => setTickerStep(2), 860);

    try {
      const config = await geminiService.generateZeroOnboarding(trimmed);
      window.setTimeout(() => {
        setActiveConfig(config);
        setHasGenerated(true);
        setIsBuilding(false);
        setSimStep('rescued');
        pushToast({
          title: `${config.businessName} is wired and ready`,
          description: `Loaded ${config.topServices.length} services and instant missed-call text-back.`,
        });
      }, 950);
    } catch {
      setIsBuilding(false);
    } finally {
      window.setTimeout(() => {
        window.clearTimeout(stepTimer1);
        window.clearTimeout(stepTimer2);
      }, 1000);
    }
  }

  function handleOpenFullOS() {
    const tenant = dataService.createSubAccountFromConfig(activeConfig, {
      planTier: 'full_os',
    });
    router.push(`/app/${tenant.slug}`);
  }

  function handleCopyMagicLink() {
    const encoded = encodeMagicConfig(activeConfig);
    const url = `${window.location.origin}/?config=${encoded}`;
    navigator.clipboard?.writeText(url);
    setCopiedMagic(true);
    pushToast({
      title: 'Zero-Setup Magic Link copied',
      description: `Send this to ${activeConfig.businessName} — boots straight into their live OS.`,
    });
    window.setTimeout(() => setCopiedMagic(false), 2000);
  }

  function handleSimulatePhoneCall() {
    setSimStep('ringing');
    window.setTimeout(() => {
      setSimStep('rescued');
    }, 950);
  }

  const wedgePrice = billingCycle === 'annual' ? 159 : 199;
  const fullOsPrice = billingCycle === 'annual' ? 359 : 449;

  return (
    <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] relative overflow-x-clip">
      {/* Subtle Aurora Mesh + Dot Grid */}
      <div className="pointer-events-none fixed inset-0 dot-grid-bg opacity-45" />
      <div
        className="pointer-events-none fixed -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full opacity-30 blur-[140px]"
        style={{
          background:
            'radial-gradient(circle, rgba(124,58,237,0.55) 0%, rgba(79,70,229,0.22) 50%, transparent 75%)',
        }}
      />

      {/* Floating Liquid-Glass Morphing Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 flex justify-center pointer-events-none px-3">
        <motion.nav
          style={{
            width: navWidth,
            marginTop: navTop,
            borderRadius: navRadius,
            backgroundColor: navBg,
            borderColor: navBorder,
          }}
          className="pointer-events-auto border backdrop-blur-xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3 transition-shadow"
        >
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-[0_0_20px_rgba(124,58,237,0.5)]">
              <Smartphone className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-base tracking-tight text-white">
              Pocket Desk
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
            <a href="#how-it-works" className="hover:text-white transition-colors">
              How It Works
            </a>
            <a href="#built-for-trades" className="hover:text-white transition-colors">
              Built for Trades
            </a>
            <a href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </a>
          </div>

          {/* layoutId Mode Pill Toggle */}
          <div className="flex items-center gap-1 p-1 rounded-full bg-white/[0.04] border border-white/10">
            {[
              { id: 'website' as const, label: 'Website', href: '/' },
              { id: 'hq' as const, label: 'Founder HQ', href: '/hq' },
              {
                id: 'os' as const,
                label: 'Live Client OS',
                href: '/app/apex-mobile-detailing',
              },
            ].map((item) => {
              const isActive = activeNavMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveNavMode(item.id);
                    if (item.href !== '/') {
                      router.push(item.href);
                    }
                  }}
                  className={`relative px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-mode-pill"
                      className="absolute inset-0 rounded-full bg-violet-600/80 border border-violet-400/40"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </motion.nav>
      </header>

      {/* HERO + ZERO-ONBOARDING AI ENGINE */}
      <section className="relative pt-28 sm:pt-36 pb-20 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Hero Column */}
          <div className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-xs text-violet-300 mb-6"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Zero-Onboarding OS for Local Service Pros</span>
            </motion.div>

            {/* Kinetic Split-Text Headline */}
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06] text-slate-50">
              {headlineWords.map((word, idx) => (
                <motion.span
                  key={`${word}-${idx}`}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.04 * idx,
                    duration: 0.38,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className={`inline-block mr-[0.26em] ${
                    word === 'miss' || word === 'job'
                      ? 'bg-gradient-to-r from-violet-300 via-violet-400 to-emerald-300 bg-clip-text text-transparent'
                      : ''
                  }`}
                >
                  {word}
                </motion.span>
              ))}
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.45 }}
              className="mt-5 text-base sm:text-lg text-slate-400 max-w-xl leading-relaxed"
            >
              When you cannot answer the phone, Pocket Desk texts back in 4 seconds,
              quotes your real prices, and locks the job on your calendar — with zero
              setup homework.
            </motion.p>

            {/* 1-Input AI Auto-Setup Bar */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45, duration: 0.45 }}
              className="mt-8"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAutoSetup(query);
                }}
                className="relative p-1.5 rounded-2xl bg-[#11131D]/90 border border-violet-500/35 shadow-[0_0_50px_-15px_rgba(124,58,237,0.55)] flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Type any business name & city (e.g. Summit Detailing Calgary)"
                  aria-label="Business name and city"
                  className="flex-1 bg-transparent px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isBuilding || !query.trim()}
                  className="px-5 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  <Sparkles className="w-4 h-4" />
                  {isBuilding ? 'Building System...' : 'Build My System'}
                </button>
              </form>

              {/* 3-Step Animated Ticker */}
              <AnimatePresence>
                {isBuilding && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-3 flex flex-wrap items-center gap-2.5 px-2"
                  >
                    {TICKER_STEPS.map((step, i) => {
                      const active = i <= tickerStep;
                      return (
                        <div
                          key={step}
                          className={`inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full border transition-colors ${
                            active
                              ? 'bg-violet-500/15 border-violet-400/40 text-violet-200'
                              : 'bg-white/[0.02] border-white/10 text-slate-500'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              i === tickerStep
                                ? 'bg-violet-400 animate-ping'
                                : active
                                ? 'bg-emerald-400'
                                : 'bg-slate-600'
                            }`}
                          />
                          {step}
                        </div>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 3 Instant Preset Chips */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">Instant presets:</span>
                {PRESET_CHIPS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => runAutoSetup(preset)}
                    className="text-xs px-3 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {/* Unlocked OS & Magic Link CTAs */}
              <AnimatePresence>
                {hasGenerated && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-5 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-mono-num uppercase tracking-wider text-emerald-300">
                        Ready: {activeConfig.businessName} ({activeConfig.city})
                      </p>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Pre-loaded {activeConfig.topServices.length} services &{' '}
                        {activeConfig.sampleJobRequests.length} sample New Job Requests.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyMagicLink}
                        className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        {copiedMagic ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedMagic ? 'Copied!' : 'Copy Magic Link'}
                      </button>
                      <button
                        type="button"
                        onClick={handleOpenFullOS}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        Open Full OS
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>

          {/* Right Hero Column: Dark-Titanium 3D Tilt Interactive Phone */}
          <div className="lg:col-span-5 flex justify-center">
            <motion.div
              ref={phoneCardRef}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const nx = (e.clientX - rect.left) / rect.width - 0.5;
                const ny = (e.clientY - rect.top) / rect.height - 0.5;
                mouseX.set(nx);
                mouseY.set(ny);
              }}
              onMouseLeave={() => {
                mouseX.set(0);
                mouseY.set(0);
              }}
              style={{
                rotateX,
                rotateY,
                transformPerspective: 1100,
              }}
              className="w-full max-w-[375px] rounded-[2.4rem] bg-gradient-to-b from-[#232638] via-[#121420] to-[#0A0B12] p-3 border border-white/15 shadow-[0_35px_100px_-20px_rgba(124,58,237,0.45)]"
            >
              <div className="rounded-[1.9rem] bg-[#07080D] border border-white/10 overflow-hidden">
                {/* Phone Top Bar */}
                <div className="px-4 pt-3.5 pb-3 border-b border-white/10 bg-white/[0.02] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-100 truncate">
                      {activeConfig.businessName}
                    </p>
                    <p className="font-mono-num text-[10px] text-emerald-400">
                      AI Rescue Active · {activeConfig.city}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSimulatePhoneCall}
                    className="px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-300 text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  >
                    <PhoneMissed className="w-3 h-3" />
                    Simulate Missed Call
                  </button>
                </div>

                {/* Top Services Preview Pills */}
                <div className="px-4 py-2.5 border-b border-white/5 flex gap-1.5 overflow-x-auto">
                  {activeConfig.topServices.slice(0, 3).map((s) => (
                    <span
                      key={s.name}
                      className="shrink-0 text-[10px] px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/10 text-slate-300"
                    >
                      {s.name} ·{' '}
                      <span className="font-mono-num text-emerald-400">
                        {s.priceRange}
                      </span>
                    </span>
                  ))}
                </div>

                {/* Live Inbox Feed inside Hero Phone */}
                <div className="p-4 min-h-[340px] flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    {simStep === 'ringing' && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="rounded-xl bg-red-500/15 border border-red-500/35 px-3 py-2.5 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2 text-xs text-red-200">
                          <PhoneMissed className="w-4 h-4 text-red-400 animate-pulse" />
                          <span>Missed incoming call...</span>
                        </div>
                        <span className="font-mono-num text-[10px] text-red-300">
                          Wiring text-back
                        </span>
                      </motion.div>
                    )}

                    <div className="rounded-xl bg-red-500/10 border border-red-500/25 px-3 py-2 text-[11px] text-red-300 flex items-center gap-2">
                      <PhoneMissed className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Missed Call from{' '}
                        {activeConfig.sampleJobRequests[0]?.contactName || 'Local Customer'}{' '}
                        · Auto-text in 3.8s
                      </span>
                    </div>

                    <div className="ml-auto max-w-[90%] rounded-2xl bg-violet-600/25 border border-violet-400/35 px-3.5 py-2.5 text-xs text-slate-100 leading-relaxed">
                      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-violet-300 mb-1">
                        <Sparkles className="w-2.5 h-2.5" />
                        Pocket Desk AI
                      </div>
                      {activeConfig.customMissedCallScript}
                    </div>

                    {simStep === 'rescued' && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="space-y-2.5"
                      >
                        <div className="max-w-[88%] rounded-2xl bg-white/[0.06] border border-white/10 px-3.5 py-2.5 text-xs text-slate-200">
                          {activeConfig.sampleJobRequests[0]?.inboundMessage}
                        </div>
                        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-[11px] text-emerald-300 flex items-center justify-between">
                          <span>
                            New Job Request Qualified · Est.{' '}
                            <strong className="font-mono-num">
                              ${activeConfig.sampleJobRequests[0]?.estimatedValue ?? 320}
                            </strong>
                          </span>
                          <span className="font-mono-num font-semibold">READY</span>
                        </div>
                      </motion.div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleOpenFullOS}
                      className="flex-1 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      Launch Interactive OS
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* SCROLLYTELLING SECTION */}
      <ScrollytellingRescue />

      {/* BENTO SPOTLIGHT GRID */}
      <BentoSpotlightGrid />

      {/* RISK-REVERSED PRICING */}
      <section id="pricing" className="py-24 px-4 sm:px-6 max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-2 text-xs font-mono-num uppercase tracking-widest text-violet-300 bg-violet-500/10 border border-violet-500/25 px-3 py-1 rounded-full">
            Simple Pricing · Zero Lock-In
          </span>
          <h2 className="mt-4 font-display text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-slate-50">
            One rescued job covers the whole month.
          </h2>

          {/* Monthly / Annual Toggle */}
          <div className="mt-7 inline-flex items-center p-1 rounded-full bg-white/[0.04] border border-white/10">
            {[
              { id: 'monthly' as const, label: 'Monthly' },
              { id: 'annual' as const, label: 'Annual (-20%)' },
            ].map((opt) => {
              const active = billingCycle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBillingCycle(opt.id)}
                  className={`relative px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="pricing-cycle-pill"
                      className="absolute inset-0 rounded-full bg-violet-600/80 border border-violet-400/40"
                      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Lead-Capture Wedge */}
          <div className="rounded-3xl bg-[#11131D]/90 backdrop-blur-xl border border-white/10 p-7 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono-num uppercase tracking-wider text-slate-400">
                Lead-Capture Wedge
              </p>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono-num text-4xl font-bold text-slate-50">
                  ${wedgePrice}
                </span>
                <span className="text-sm text-slate-400">/mo</span>
              </div>
              <p className="mt-2 text-sm text-slate-400">
                Everything you need to never miss another local service call.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-slate-300">
                {[
                  'Zero-setup onboarding in 10 seconds',
                  'Instant missed-call text-back (< 5s)',
                  'AI job qualification using your prices',
                  'Quick Quote form & web chat widget',
                  'Built-in appointment booking calendar',
                  '1-tap 5-Star Google review requests',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 flex flex-col gap-2.5">
              <Link
                href="/app/ironclad-plumbing"
                className="w-full py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-center text-sm font-semibold text-white transition-colors"
              >
                Explore Wedge Live (Ironclad Plumbing)
              </Link>
              <Link
                href="/book/pocket-desk"
                className="w-full py-2.5 text-center text-xs text-slate-400 hover:text-slate-200 transition-colors"
              >
                Book a 15-min live walkthrough →
              </Link>
            </div>
          </div>

          {/* Card 2: Full Pocket Desk OS */}
          <div className="rounded-3xl bg-gradient-to-b from-violet-950/35 to-[#11131D]/95 backdrop-blur-xl border border-violet-500/40 p-7 flex flex-col justify-between shadow-[0_0_60px_-20px_rgba(124,58,237,0.45)]">
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-mono-num uppercase tracking-wider text-violet-300">
                  Full Pocket Desk OS
                </p>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300">
                  Most Popular
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono-num text-4xl font-bold text-white">
                  ${fullOsPrice}
                </span>
                <span className="text-sm text-slate-400">/mo</span>
              </div>
              <p className="mt-2 text-sm text-slate-300">
                Your complete quoting, Text-to-Pay, reactivation, and crew OS.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-slate-200">
                {[
                  'Everything in Lead-Capture Wedge',
                  'Mobile Estimates & Text-to-Pay invoicing',
                  'Database Reactivation win-back blasts',
                  'AI Review Reply auto-drafter',
                  'Multi-crew routing & dispatch board',
                  'AI Value & Gained Revenue proof reports',
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 flex flex-col gap-2.5">
              <Link
                href="/app/apex-mobile-detailing"
                className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-center text-sm font-semibold text-white transition-colors"
              >
                Explore Full OS (Apex Detailing)
              </Link>
              <Link
                href="/book/pocket-desk"
                className="w-full py-2.5 text-center text-xs text-violet-300 hover:text-violet-200 transition-colors"
              >
                Book 15-min Walkthrough Demo →
              </Link>
            </div>
          </div>
        </div>

        {/* Trust Badge */}
        <div className="mt-8 flex items-center justify-center gap-2.5 text-sm text-slate-300">
          <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
          <span>
            Recover your first missed job before you pay a dollar. Cancel anytime.
          </span>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-10 px-4 sm:px-6 max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <div className="flex items-center gap-2 text-slate-300">
          <Smartphone className="w-4 h-4 text-violet-400" />
          <span className="font-display font-semibold">Pocket Desk</span>
          <span className="text-slate-600">·</span>
          <span>Built for local service pros</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/hq" className="hover:text-slate-200 inline-flex items-center gap-1">
            <Layers className="w-3.5 h-3.5" />
            Founder HQ
          </Link>
          <Link
            href="/app/pocket-desk-lab"
            className="hover:text-slate-200 inline-flex items-center gap-1"
          >
            <Building2 className="w-3.5 h-3.5" />
            Lab Sandbox
          </Link>
          <Link href="/book/pocket-desk" className="hover:text-slate-200">
            Book Demo
          </Link>
        </div>
      </footer>
    </div>
  );
}
