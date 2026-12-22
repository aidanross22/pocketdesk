'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  motion,
  AnimatePresence,
  useInView,
  useReducedMotion,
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
  Mail,
  X,
  Send,
  Globe,
  ChevronDown,
  Smartphone,
  MapPin,
  Clock,
  CalendarCheck2,
  Zap,
} from 'lucide-react';
import { PocketDeskLogo, PocketDeskWordmark } from '@/components/ui/PocketDeskLogo';
import { geminiService } from '@/services/geminiService';
import { dataService, encodeMagicConfig } from '@/services/dataService';
import { buildAppUrl, DEFAULT_SUPPORT_EMAIL } from '@/lib/domains';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { ZeroOnboardingConfig } from '@/types/pocketdesk';
import { ScrollytellingRescue } from './ScrollytellingRescue';
import { BentoSpotlightGrid } from './BentoSpotlightGrid';

const PRESET_CHIPS = [
  { label: 'Auto Detailing', query: 'Summit Mobile Detailing Calgary' },
  { label: 'Plumbing', query: 'Alpine Plumbing & Heating Calgary' },
  { label: 'Lawn & Snow', query: 'Apex Lawn & Snow Calgary' },
];

const FAQ_ITEMS = [
  {
    q: 'Do I have to change my business phone number?',
    a: 'No. Keep the exact number on your truck and Google profile via simple call forwarding, or add a dedicated local line.',
  },
  {
    q: "Will customers know they're texting AI?",
    a: 'No. Every reply uses your business name, your real services, and plain-English trade wording.',
  },
  {
    q: 'How long does setup take?',
    a: 'About 15 minutes. We pre-load your services, missed-call script, and booking link so there’s zero homework.',
  },
  {
    q: "What if I'm already booked solid on Tuesday?",
    a: 'Pocket Desk syncs 2-way with your Google Calendar and respects your travel buffers so it never double-books you.',
  },
  {
    q: 'Am I locked into a contract?',
    a: 'Never. Month-to-month billing or save 20% annually, and you can cancel anytime.',
  },
];

const TICKER_STEPS = [
  'Finding services & tone',
  'Wiring missed-call text-back',
  'Pre-loading Pocket Desk',
];

const DEFAULT_PHONE_CONFIG: ZeroOnboardingConfig = {
  businessName: 'Summit Mobile Detailing',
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
    'Hey! Sorry we missed your call at Summit Mobile Detailing — our crew has the pressure washer running. What vehicle & package are you looking for?',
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
  const { db, pushToast } = usePocketDesk();

  const publicSupportEmail =
    db.agencySettings?.supportEmail || DEFAULT_SUPPORT_EMAIL;
  const routingEmail =
    db.agencySettings?.routingTargetEmail || 'direct.aidanross@gmail.com';

  // Morphing header scroll animation
  const { scrollY } = useScroll();
  const navWidth = useTransform(scrollY, [0, 120], ['100%', 'min(92vw, 880px)']);
  const navTop = useTransform(scrollY, [0, 120], [0, 14]);
  const navRadius = useTransform(scrollY, [0, 120], [0, 9999]);
  const navGlassOpacity = useTransform(scrollY, [0, 100], [0, 1]);

  // Viewport & accessibility guards so off-screen / reduced-motion animations pause cleanly
  const heroRef = useRef<HTMLElement>(null);
  const pricingRef = useRef<HTMLElement>(null);
  const heroInView = useInView(heroRef, { amount: 0.05 });
  const pricingInView = useInView(pricingRef, { amount: 0.05 });
  const prefersReduced = useReducedMotion();

  // Detect touch/mobile devices to disable heavy 3D mouse tilt & specular tracking
  const [disableTilt, setDisableTilt] = useState(true);
  const canHoverRef = useRef(false);
  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const fineHover =
        window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;
      canHoverRef.current = fineHover;
      setDisableTilt(coarse || window.innerWidth < 768);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  function handleSpecularMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!canHoverRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
    e.currentTarget.style.setProperty('--specular-active', '1');
  }

  function handleSpecularLeave(e: React.MouseEvent<HTMLDivElement>) {
    if (!canHoverRef.current) return;
    e.currentTarget.style.setProperty('--specular-active', '0');
  }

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
  const [auroraPulse, setAuroraPulse] = useState(false);

  // "Text this live demo to my phone" lead capture bridge & trust widget
  const [smsDemoOpen, setSmsDemoOpen] = useState(false);
  const [smsDemoPhone, setSmsDemoPhone] = useState('');
  const [smsPreviewPhone, setSmsPreviewPhone] = useState('');
  const [smsDemoSending, setSmsDemoSending] = useState(false);
  const [smsDemoSent, setSmsDemoSent] = useState(false);
  const [smsDemoDispatched, setSmsDemoDispatched] = useState(false);

  // Pricing FAQ accordion state
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Support Modal state
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportName, setSupportName] = useState('');
  const [supportSenderEmail, setSupportSenderEmail] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [supportSent, setSupportSent] = useState(false);

  // Live Phone Missed-Call Preview state
  const [simStep, setSimStep] = useState<'idle' | 'ringing' | 'rescued'>('idle');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(
    'monthly'
  );
  const [includeWebsiteAddon, setIncludeWebsiteAddon] = useState(false);

  const headlineWords = useMemo(
    () => [
      'Never',
      'Lose',
      'Another',
      '$500',
      'Job',
      'to',
      'a',
      'Missed',
      'Call.',
    ],
    []
  );

  async function runAutoSetup(inputText: string) {
    const trimmed = inputText.trim();
    if (!trimmed || isBuilding) return;
    setQuery(trimmed);
    setIsBuilding(true);
    setTickerStep(0);
    setSimStep('idle');
    setSmsDemoSent(false);
    setSmsDemoDispatched(false);

    const stepTimer1 = window.setTimeout(() => setTickerStep(1), 420);
    const stepTimer2 = window.setTimeout(() => setTickerStep(2), 860);

    try {
      const config = await geminiService.generateZeroOnboarding(trimmed);
      window.setTimeout(() => {
        setActiveConfig(config);
        setHasGenerated(true);
        setIsBuilding(false);
        setSimStep('rescued');
        setAuroraPulse(true);
        window.setTimeout(() => setAuroraPulse(false), 2200);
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
    const encoded = encodeMagicConfig(activeConfig);
    window.location.href = buildAppUrl(`/?config=${encoded}`);
  }

  function handleCopyMagicLink() {
    const encoded = encodeMagicConfig(activeConfig);
    const url = buildAppUrl(`/?config=${encoded}`);
    navigator.clipboard?.writeText(url);
    setCopiedMagic(true);
    pushToast({
      title: 'Personal setup link copied',
      description: `Send this to ${activeConfig.businessName} — opens straight into their pre-built setup.`,
    });
    window.setTimeout(() => setCopiedMagic(false), 2000);
  }

  async function handleSendDemoSms(e: React.FormEvent) {
    e.preventDefault();
    const cleanPhone = smsDemoPhone.trim();
    if (!cleanPhone || smsDemoSending) return;
    setSmsDemoSending(true);
    const encoded = encodeMagicConfig(activeConfig);
    const magicLinkUrl = buildAppUrl(`/?config=${encoded}`);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'demo_lead',
          businessName: activeConfig.businessName,
          city: activeConfig.city,
          vertical: activeConfig.vertical,
          customerPhone: cleanPhone,
          magicLinkUrl,
          smsConsent: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        smsDispatched?: boolean;
      };
      const dispatched = Boolean(json.smsDispatched);
      setSmsPreviewPhone(cleanPhone);
      setSmsDemoDispatched(dispatched);
      setSmsDemoSent(true);
      setSmsDemoPhone('');
      pushToast({
        title: dispatched
          ? `Demo texted to ${cleanPhone}!`
          : `Instant preview ready for ${cleanPhone}`,
        description: dispatched
          ? `Check your messages — sent for ${activeConfig.businessName}.`
          : `Preview the exact 0:04s text-back below while we queue your setup link.`,
      });
    } catch {
      setSmsPreviewPhone(cleanPhone);
      setSmsDemoDispatched(false);
      setSmsDemoSent(true);
      pushToast({
        title: 'Showing live iMessage preview',
        description: 'SMS delivery was unavailable, so here is the exact 0:04s text-back.',
      });
    } finally {
      setSmsDemoSending(false);
    }
  }

  function handlePreviewTextBack() {
    setSimStep('ringing');
    window.setTimeout(() => {
      setSimStep('rescued');
    }, 950);
  }

  const wedgePrice = billingCycle === 'annual' ? 159 : 199;
  const fullOsPrice = billingCycle === 'annual' ? 359 : 449;
  const websiteAddonPrice = billingCycle === 'annual' ? 79 : 99;

  return (
    <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] relative overflow-x-clip">
      {/* Subtle Sky-Tinted Architectural Dot Grid + Anti-Banding Micro-Grain */}
      <div className="pointer-events-none fixed inset-0 mkt-dot-grid opacity-55" />
      <div aria-hidden="true" className="fixed inset-0 z-[1] mkt-grain" />

      {/* Living Ambient Aurora Mesh (GPU transform drift, paused off-screen / reduced motion) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[760px] overflow-hidden"
      >
        <div
          className={`mkt-aurora-orb-a absolute -top-36 left-1/2 -translate-x-[58%] w-[780px] h-[520px] rounded-full blur-[80px] opacity-40 ${
            !heroInView || prefersReduced ? 'mkt-paused' : ''
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(30, 58, 138, 0.85) 0%, rgba(56, 189, 248, 0.34) 48%, transparent 74%)',
          }}
        />
        <div
          className={`mkt-aurora-orb-b absolute -top-24 left-1/2 -translate-x-[15%] w-[620px] h-[440px] rounded-full blur-[80px] opacity-30 ${
            !heroInView || prefersReduced ? 'mkt-paused' : ''
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(56, 189, 248, 0.5) 0%, rgba(16, 185, 129, 0.28) 54%, transparent 76%)',
          }}
        />
        {/* Celebratory Emerald Pulse when AI Auto-Setup finishes rebranding */}
        <motion.div
          initial={false}
          animate={{
            opacity: auroraPulse ? 0.52 : 0,
            scale: auroraPulse ? 1.08 : 0.92,
          }}
          transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="absolute -top-20 left-1/2 -translate-x-1/2 w-[820px] h-[460px] rounded-full blur-[80px]"
          style={{
            background:
              'radial-gradient(circle, rgba(16, 185, 129, 0.58) 0%, rgba(56, 189, 248, 0.2) 52%, transparent 76%)',
          }}
        />
      </div>

      {/* Floating Optical Liquid-Glass Morphing Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 flex justify-center pointer-events-none px-3">
        <motion.nav
          style={{
            width: navWidth,
            marginTop: navTop,
            borderRadius: navRadius,
          }}
          className="pointer-events-auto relative px-4 sm:px-6 h-16 flex items-center justify-between gap-3"
        >
          {/* Scroll-faded .mkt-liquid-glass pill layer */}
          <motion.div
            aria-hidden="true"
            style={{
              opacity: navGlassOpacity,
              borderRadius: navRadius,
            }}
            className="pointer-events-none absolute inset-0 mkt-liquid-glass"
          />

          <Link href="/" className="relative z-10 flex items-center gap-2.5 shrink-0">
            <PocketDeskLogo size={32} />
            <PocketDeskWordmark className="text-base" />
          </Link>

          <div className="relative z-10 hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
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

          <div className="relative z-10 flex items-center gap-2">
            <a
              href="#pricing"
              className="hidden sm:inline-flex px-3.5 py-1.5 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-medium text-slate-200 transition-colors"
            >
              See Pricing
            </a>
            <Link
              href="/book/pocket-desk"
              className="px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_16px_-4px_rgba(37,99,235,0.6)]"
            >
              Book a Demo
            </Link>
          </div>
        </motion.nav>
      </header>

      {/* HERO + BUILT FOR YOUR BUSINESS IN 10 SECONDS */}
      <section
        ref={heroRef}
        className="relative z-10 pt-24 sm:pt-36 pb-12 sm:pb-16 px-4 sm:px-6 max-w-6xl mx-auto"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Column */}
          <div className="lg:col-span-7">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-500/10 border border-sky-400/25 text-xs text-sky-300 mb-5"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              <span>Built for Your Business in 10 Seconds · Local Trades</span>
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
                    duration: 0.36,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className={`inline-block mr-[0.26em] ${
                    word === '$500' || word === 'Job'
                      ? 'bg-gradient-to-r from-sky-300 via-blue-400 to-emerald-300 bg-clip-text text-transparent'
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
              transition={{ delay: 0.32, duration: 0.42 }}
              className="mt-5 text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed"
            >
              While you&apos;re on a job, Pocket Desk texts missed callers back in 4 seconds, qualifies the work, and books your calendar automatically.
            </motion.p>

            {/* 3-Bullet Objection Strip */}
            <motion.ul
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.36, duration: 0.4 }}
              className="mt-5 flex flex-col sm:flex-row sm:flex-wrap gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-200"
            >
              {[
                'Keep your existing business phone number',
                'Syncs 2-way with Google Calendar',
                'Setup in 15 minutes — no contracts',
              ].map((item) => (
                <li key={item} className="inline-flex items-center gap-2">
                  <span className="w-4 h-4 rounded-full bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 text-emerald-400" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </motion.ul>

            {/* 1-Input AI Auto-Setup Bar with Orbiting Border Beam */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.42, duration: 0.42 }}
              className="mt-7"
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runAutoSetup(query);
                }}
                className={`mkt-border-beam ${
                  isBuilding ? 'mkt-border-beam-fast' : ''
                } ${
                  !heroInView || prefersReduced ? 'mkt-paused' : ''
                } relative p-1.5 rounded-2xl bg-[#11131D]/90 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_50px_-20px_rgba(37,99,235,0.45)] flex flex-col sm:flex-row gap-2`}
              >
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Type your business name & city (e.g. Summit Mobile Detailing)"
                  aria-label="Business name and city"
                  className="relative z-10 flex-1 bg-transparent px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isBuilding || !query.trim()}
                  className="relative z-10 px-5 py-3 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 hover:brightness-110 disabled:opacity-65 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.24),0_6px_20px_-6px_rgba(37,99,235,0.75)]"
                >
                  {isBuilding ? (
                    <span
                      aria-hidden="true"
                      className="relative flex h-4 w-4 items-center justify-center shrink-0"
                    >
                      <span className="mkt-fluid-core absolute inset-0 rounded-full bg-sky-300/45 blur-[2px]" />
                      <span className="relative h-2 w-2 rounded-full bg-gradient-to-br from-sky-200 to-emerald-300 shadow-[0_0_8px_rgba(56,189,248,0.9)]" />
                    </span>
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {isBuilding ? 'Building Preview...' : 'Build My Setup'}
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
                              ? 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                              : 'bg-white/[0.02] border-white/10 text-slate-500'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              i === tickerStep
                                ? 'bg-sky-400 animate-ping'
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

              {/* 3 Tappable 1-Click Vertical Chips */}
              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <span className="text-[11px] text-slate-500 mr-0.5">Try one:</span>
                {PRESET_CHIPS.map((preset) => (
                  <button
                    key={preset.query}
                    type="button"
                    onClick={() => runAutoSetup(preset.query)}
                    className="text-xs px-3.5 py-1.5 rounded-full bg-white/[0.04] hover:bg-sky-500/15 border border-white/10 hover:border-sky-400/45 text-slate-200 hover:text-white transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Unlocked Setup, Personal Link & Quick Jump */}
              <AnimatePresence>
                {hasGenerated && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-5 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-mono-num uppercase tracking-wider text-emerald-300">
                          Ready: {activeConfig.businessName} ({activeConfig.city})
                        </p>
                        <p className="text-xs text-slate-300 mt-0.5">
                          Pre-loaded {activeConfig.topServices.length} services &amp;{' '}
                          {activeConfig.sampleJobRequests.length} sample New Job Requests.
                        </p>
                      </div>
                      <div className="flex flex-col sm:items-end gap-1.5">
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
                            {copiedMagic ? 'Copied!' : 'Copy Setup Link'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSmsDemoOpen((v) => !v)}
                            className="px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-medium text-sky-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Smartphone className="w-3.5 h-3.5" />
                            Text me this demo
                          </button>
                          <button
                            type="button"
                            onClick={handleOpenFullOS}
                            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            See My Live Setup
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          No credit card or login required.
                        </p>
                      </div>
                    </div>

                    <AnimatePresence initial={false}>
                      {smsDemoOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="overflow-hidden"
                        >
                          {smsDemoSent ? (
                            <div className="pt-2 border-t border-emerald-500/20 text-xs text-emerald-200 flex items-center gap-2">
                              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                              <span>
                                {smsDemoDispatched
                                  ? `Demo texted to ${smsPreviewPhone} — check your phone!`
                                  : `Demo queued — scroll right below to preview your exact 0:04s text message.`}
                              </span>
                            </div>
                          ) : (
                            <form
                              onSubmit={handleSendDemoSms}
                              className="pt-3 border-t border-emerald-500/20 space-y-2"
                            >
                              <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                  type="tel"
                                  required
                                  value={smsDemoPhone}
                                  onChange={(e) => setSmsDemoPhone(e.target.value)}
                                  placeholder="(403) 555-0199"
                                  aria-label="Mobile number to receive demo link"
                                  className="flex-1 rounded-xl bg-[#07080D]/90 border border-white/15 px-3.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                                />
                                <button
                                  type="submit"
                                  disabled={smsDemoSending || !smsDemoPhone.trim()}
                                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  {smsDemoSending ? 'Sending...' : 'Text Me a Live Demo'}
                                </button>
                              </div>
                              <p className="text-[11px] text-slate-400">
                                By tapping Text Me a Live Demo, you agree to receive a one-time sample SMS (reply STOP to opt out). See{' '}
                                <Link href="/privacy" className="text-sky-300 underline underline-offset-2">
                                  Privacy Policy
                                </Link>
                                .
                              </p>
                            </form>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>

          {/* Right Hero Column: Dark-Titanium Phone (3D Tilt on Desktop Pointer Only) */}
          <div className="lg:col-span-5 flex justify-center">
            <motion.div
              ref={phoneCardRef}
              onMouseMove={(e) => {
                if (disableTilt) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const nx = (e.clientX - rect.left) / rect.width - 0.5;
                const ny = (e.clientY - rect.top) / rect.height - 0.5;
                mouseX.set(nx);
                mouseY.set(ny);
              }}
              onMouseLeave={() => {
                if (disableTilt) return;
                mouseX.set(0);
                mouseY.set(0);
              }}
              style={
                disableTilt
                  ? undefined
                  : {
                      rotateX,
                      rotateY,
                      transformPerspective: 1100,
                    }
              }
              className="w-full max-w-[375px] rounded-[2.4rem] bg-gradient-to-b from-[#1E2638] via-[#121622] to-[#0A0C14] p-3 border border-white/15 shadow-[0_35px_100px_-20px_rgba(37,99,235,0.4)]"
            >
              <div className="rounded-[1.9rem] bg-[#07080D] border border-white/10 overflow-hidden">
                {/* Phone Top Bar */}
                <div className="px-4 pt-3.5 pb-3 border-b border-white/10 bg-white/[0.02] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-100 truncate">
                      {activeConfig.businessName}
                    </p>
                    <p className="font-mono-num text-[10px] text-emerald-400">
                      Auto-Reply Active · {activeConfig.city}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handlePreviewTextBack}
                    className="px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-300 text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  >
                    <PhoneMissed className="w-3 h-3" />
                    Preview Text-Back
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
                          Sending text-back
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

                    <div className="ml-auto max-w-[90%] rounded-2xl bg-blue-600/25 border border-sky-400/35 px-3.5 py-2.5 text-xs text-slate-100 leading-relaxed">
                      <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-sky-300 mb-1">
                        <Sparkles className="w-2.5 h-2.5" />
                        Pocket Desk Reply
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

                  <div className="pt-2 border-t border-white/10 flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={handleOpenFullOS}
                      className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      See My Live Setup
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                    <p className="text-[10px] text-center text-slate-500">
                      No credit card or login required.
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* TRY THE 4-SECOND TEXT-BACK RIGHT NOW (INTERACTIVE TRUST WIDGET) */}
      <section className="relative pb-12 sm:pb-16 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="rounded-3xl bg-[#11131D]/90 backdrop-blur-xl border border-sky-400/25 p-6 sm:p-8 shadow-[0_24px_80px_-28px_rgba(37,99,235,0.42)] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          <div className="lg:col-span-6 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-[11px] font-mono-num uppercase tracking-wider text-emerald-300">
              <Smartphone className="w-3 h-3" />
              Test It Live on Your Own Phone
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              Try the 4-Second Text-Back Right Now
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Enter your cell number to feel how fast a missed caller hears back from{' '}
              <span className="text-white font-semibold">{activeConfig.businessName}</span>.
              No spam, no follow-up robocalls—just one sample text and your live setup link.
            </p>

            <form onSubmit={handleSendDemoSms} className="pt-1 space-y-2.5">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="tel"
                  required
                  value={smsDemoPhone}
                  onChange={(e) => setSmsDemoPhone(e.target.value)}
                  placeholder="Enter your mobile number (e.g. 403-555-0199)"
                  aria-label="Your mobile number for the live text-back demo"
                  className="flex-1 rounded-xl bg-[#07080D]/90 border border-white/15 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="submit"
                  disabled={smsDemoSending || !smsDemoPhone.trim()}
                  className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                  {smsDemoSending ? 'Sending...' : 'Text Me a Live Demo'}
                </button>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                One-time sample SMS opt-in only. Reply STOP anytime to opt out.{' '}
                <Link href="/privacy" className="text-sky-300 underline underline-offset-2 hover:text-sky-200">
                  Privacy Policy
                </Link>
              </p>
            </form>
          </div>

          {/* Interactive iMessage Preview (Live Fallback & Instant Proof) */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl bg-[#07080D] border border-white/10 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/[0.08] bg-white/[0.02] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <span className="text-xs font-medium text-slate-200">
                    {smsDemoSent
                      ? smsDemoDispatched
                        ? `Sent to ${smsPreviewPhone}`
                        : `Preview · ${smsPreviewPhone || 'Your Phone'}`
                      : 'iMessage Preview'}
                  </span>
                </div>
                <span className="font-mono-num text-[10px] px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-300 shrink-0">
                  Delivered 0:04s
                </span>
              </div>

              <div className="p-4 space-y-3">
                <div className="rounded-xl bg-red-500/10 border border-red-500/25 px-3 py-2 text-[11px] text-red-200 flex items-center gap-2">
                  <PhoneMissed className="w-3.5 h-3.5 text-red-400 shrink-0" />
                  <span>Missed call just now · Triggered instant reply</span>
                </div>

                <div className="ml-auto max-w-[92%] rounded-2xl rounded-br-sm bg-blue-600 text-white px-4 py-3 text-xs leading-relaxed shadow-[0_8px_24px_-8px_rgba(37,99,235,0.65)]">
                  <p>{activeConfig.customMissedCallScript}</p>
                  <p className="mt-2 pt-2 border-t border-white/20 text-[11px] text-sky-100">
                    Open your pre-built demo anytime: getpocketdesk.app
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-slate-400 leading-relaxed">
                    {smsDemoSent && !smsDemoDispatched
                      ? 'SMS carrier key pending — here is the exact text your callers receive.'
                      : 'Delivered automatically before they call the next listing.'}
                  </span>
                  <button
                    type="button"
                    onClick={handleOpenFullOS}
                    className="w-full sm:w-auto shrink-0 px-3.5 py-2.5 sm:py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    Open My Pre-Built Demo
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SCROLLYTELLING SECTION */}
      <ScrollytellingRescue />

      {/* BENTO SPOTLIGHT GRID */}
      <BentoSpotlightGrid />

      {/* RISK-REVERSED PRICING */}
      <section
        ref={pricingRef}
        id="pricing"
        className="relative z-10 py-24 px-4 sm:px-6 max-w-5xl mx-auto"
      >
        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-2 text-xs font-mono-num uppercase tracking-widest text-sky-300 bg-sky-500/10 border border-sky-500/25 px-3 py-1 rounded-full">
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
                      className="absolute inset-0 rounded-full bg-gradient-to-b from-blue-500 to-blue-600 border border-sky-400/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_16px_-4px_rgba(37,99,235,0.55)]"
                      transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
          {/* Website & Custom Forms Add-On Toggle */}
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => setIncludeWebsiteAddon((v) => !v)}
              className={`px-4 py-2 rounded-full border text-xs font-medium inline-flex items-center gap-2 transition cursor-pointer ${
                includeWebsiteAddon
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                  : 'bg-white/[0.04] border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                Add Website, Forms &amp; Surveys (+${websiteAddonPrice} CAD/mo)
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num uppercase ${
                  includeWebsiteAddon
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-white/10 text-slate-400'
                }`}
              >
                {includeWebsiteAddon ? 'Included' : 'Optional'}
              </span>
            </button>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Lead-Capture Wedge */}
          <div
            onMouseMove={handleSpecularMove}
            onMouseLeave={handleSpecularLeave}
            className="mkt-specular-card rounded-3xl bg-[#11131D]/90 backdrop-blur-xl border border-white/10 p-7 flex flex-col justify-between shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
          >
            <div className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden">
              <div className="mkt-specular-surface absolute inset-0" />
            </div>
            <div className="relative z-10">
              <p className="text-xs font-mono-num uppercase tracking-wider text-slate-400">
                Lead-Capture Wedge
              </p>
              <div className="mt-3 flex flex-wrap items-baseline gap-2">
                <span className="font-mono-num text-4xl font-bold text-slate-50">
                  ${wedgePrice + (includeWebsiteAddon ? websiteAddonPrice : 0)}
                </span>
                <span className="text-sm text-slate-400">CAD/mo</span>
                {includeWebsiteAddon && (
                  <span className="text-[11px] font-mono-num text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    incl. Website Add-On
                  </span>
                )}
              </div>
              <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-[11px] font-semibold text-emerald-300">
                <Check className="w-3 h-3" />
                1 rescued job pays for the entire month
              </div>
              <p className="mt-2.5 text-sm text-slate-400">
                Everything you need to never miss another local service call.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-slate-300">
                {[
                  'Built for your business in 10 seconds',
                  'Instant missed-call text-back (< 5s)',
                  'AI job qualification using your prices',
                  'Quick Quote form & web chat widget',
                  'Built-in appointment booking calendar',
                  '1-tap 5-Star Google review requests',
                  ...(includeWebsiteAddon
                    ? ['Custom Service Website, Forms & Surveys']
                    : []),
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative z-10 mt-8 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => runAutoSetup('Alpine Plumbing & Heating Calgary')}
                className="w-full py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-center text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                Preview Lead-Capture Wedge
              </button>
              <Link
                href="/book/pocket-desk"
                className="w-full py-2.5 text-center text-xs text-slate-400 hover:text-slate-200 transition-colors"
              >
                Book a 10-min walkthrough →
              </Link>
            </div>
          </div>

          {/* Card 2: Full Pocket Desk (Featured Border Beam + Specular Card) */}
          <div
            onMouseMove={handleSpecularMove}
            onMouseLeave={handleSpecularLeave}
            className={`mkt-border-beam mkt-border-beam-subtle mkt-specular-card ${
              !pricingInView || prefersReduced ? 'mkt-paused' : ''
            } rounded-3xl bg-gradient-to-b from-blue-950/40 to-[#11131D]/95 backdrop-blur-xl border border-sky-400/35 p-7 flex flex-col justify-between shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_0_64px_-22px_rgba(37,99,235,0.48)]`}
          >
            <div className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden">
              <div className="mkt-specular-surface absolute inset-0" />
            </div>
            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-mono-num uppercase tracking-wider text-sky-300">
                  Full Pocket Desk
                </p>
                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 shrink-0">
                  Most Popular
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-baseline gap-2">
                <span className="font-mono-num text-4xl font-bold text-white">
                  ${fullOsPrice + (includeWebsiteAddon ? websiteAddonPrice : 0)}
                </span>
                <span className="text-sm text-slate-400">CAD/mo</span>
                {includeWebsiteAddon && (
                  <span className="text-[11px] font-mono-num text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    incl. Website Add-On
                  </span>
                )}
              </div>
              <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 text-[11px] font-semibold text-sky-300">
                <Check className="w-3 h-3" />
                Costs 80% less than a part-time receptionist
              </div>
              <p className="mt-2.5 text-sm text-slate-300">
                Your complete quoting, Text-to-Pay, follow-up, and crew workspace.
              </p>
              <ul className="mt-6 space-y-3 text-sm text-slate-200">
                {[
                  'Everything in Lead-Capture Wedge',
                  'Mobile Estimates & Text-to-Pay invoicing',
                  'Past-customer win-back text blasts',
                  'AI Review Reply auto-drafter',
                  'Multi-crew routing & dispatch board',
                  'Monthly recovered revenue proof reports',
                  ...(includeWebsiteAddon
                    ? ['Custom Service Website, Forms & Surveys']
                    : []),
                ].map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative z-10 mt-8 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => runAutoSetup('Summit Mobile Detailing Calgary')}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-center text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                Preview Full Pocket Desk
              </button>
              <Link
                href="/book/pocket-desk"
                className="w-full py-2.5 text-center text-xs text-sky-300 hover:text-sky-200 transition-colors"
              >
                Book a 10-min walkthrough →
              </Link>
            </div>
          </div>
        </div>

        {/* High-Value Service Website, Forms & Surveys Add-On Card */}
        <div className="mt-6 rounded-3xl bg-[#11131D]/90 border border-emerald-500/30 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono-num uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                Optional Power Add-On
              </span>
              <span className="text-[11px] text-slate-400">
                Replaces $1,500+ agency web build + $99 CAD/mo form tools
              </span>
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-emerald-400 shrink-0" />
              No Website Yet? Launch Your Custom Service Site, Forms &amp; Surveys
            </h3>
            <p className="text-sm text-slate-300 leading-relaxed">
              Add a conversion-ready local website generated by AI in 10 seconds — complete with drag-and-drop Custom Forms, Multi-Step Customer Surveys, live pricing menus, and direct Inbox + SMS routing. $0 setup fee.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs text-slate-300">
              {[
                'AI-built custom service website & sections',
                'Unlimited Custom Quote Forms & Surveys',
                'Embedded live calendar & 5-Star Google reviews',
                'Direct routing into your Pocket Desk Inbox',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#07080D] border border-white/10 p-5 shrink-0 min-w-[230px] text-center space-y-3">
            <div>
              <p className="text-[11px] font-mono-num uppercase text-slate-400">
                Website, Forms &amp; Surveys
              </p>
              <div className="mt-1 flex items-baseline justify-center gap-1">
                <span className="font-mono-num text-3xl font-bold text-emerald-400">
                  +${websiteAddonPrice}
                </span>
                <span className="text-xs text-slate-400">CAD/mo</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                $0 upfront build · Cancel anytime
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIncludeWebsiteAddon((v) => !v)}
              className={`w-full py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                includeWebsiteAddon
                  ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-200'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {includeWebsiteAddon
                ? '✓ Added to Plan Preview'
                : `Add to Plan (+$${websiteAddonPrice} CAD/mo)`}
            </button>
          </div>
        </div>

        {/* Pricing Footnote + Trust Badge */}
        <div className="mt-8 space-y-2 text-center">
          <div className="flex items-center justify-center gap-2.5 text-sm text-slate-300">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>
              Recover your first missed job before you pay a dollar. Cancel anytime.
            </span>
          </div>
          <p className="text-xs text-slate-400 max-w-2xl mx-auto">
            Month-to-month. Cancel anytime in 1 click. No setup fees. Standard carrier SMS/voice usage billed transparently at cost.
          </p>
        </div>

        {/* 5-Question Trade-Owner FAQ Accordion */}
        <div className="mt-16 max-w-3xl mx-auto">
          <div className="text-center mb-8">
            <span className="text-[11px] font-mono-num uppercase tracking-widest text-sky-300">
              Quick Answers
            </span>
            <h3 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-slate-50">
              Common Questions Before You Start
            </h3>
          </div>
          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div
                  key={item.q}
                  className={`rounded-2xl border transition-colors ${
                    isOpen
                      ? 'bg-[#11131D]/95 border-sky-400/40'
                      : 'bg-[#11131D]/65 border-white/[0.08] hover:border-white/[0.15]'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-sm sm:text-base font-semibold text-slate-100">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-sky-300' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="px-5 pb-4 text-sm text-slate-300 leading-relaxed">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* THE "LEGIT CHECK": FOUNDER & LOCAL ACCOUNTABILITY SECTION */}
      <section className="py-16 px-4 sm:px-6 max-w-6xl mx-auto">
        <div className="rounded-3xl bg-[#11131D]/85 backdrop-blur-xl border border-white/[0.09] p-7 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-num uppercase tracking-wider px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-400/25 text-sky-300">
                <MapPin className="w-3 h-3" />
                Calgary, AB • Serving Canada &amp; North America
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              Built in Calgary for Local Trades
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
              Pocket Desk was built specifically for hands-on service pros—detailers, plumbers, cleaners, and landscapers—who lose jobs simply because they can&apos;t answer the phone while working. We keep it simple, skip the bloated agency software, and back every account with real human support you can reach directly.
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3">
              <Link
                href="/book/pocket-desk"
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                Book a 10-Min Walkthrough
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSupportSent(false);
                  setSupportOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-sky-300 hover:text-sky-200 text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <Mail className="w-4 h-4" />
                {publicSupportEmail}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            {/* Founder Card */}
            <div className="rounded-2xl bg-[#07080D]/85 border border-sky-400/20 p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400/25 via-blue-600/30 to-emerald-500/25 border border-sky-400/35 flex items-center justify-center shrink-0 font-display text-sm font-bold text-slate-50">
                PD
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-50">
                  Direct Founder Support
                </p>
                <p className="text-xs text-slate-400 truncate">
                  Calgary, AB • Serving Canada &amp; North America
                </p>
                <p className="font-mono-num text-[11px] text-emerald-400 mt-0.5 truncate">
                  {publicSupportEmail}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5">
              {[
                { icon: Clock, label: '4s Avg Text-Back', sub: 'Responds before callers dial a competitor' },
                { icon: CalendarCheck2, label: '2-Way Google Calendar Sync', sub: 'Prevents double bookings automatically' },
                { icon: Zap, label: '15-Minute Setup', sub: 'Pre-built scripts & booking link with no homework' },
              ].map(({ icon: Icon, label, sub }) => (
                <div
                  key={label}
                  className="rounded-2xl bg-[#07080D]/80 border border-white/[0.08] px-4 py-3 flex items-center gap-3"
                >
                  <span className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-sky-300" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-slate-100">{label}</p>
                    <p className="text-[11px] text-slate-400">{sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 py-10 px-4 sm:px-6 max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <div className="flex items-center gap-2 text-slate-300">
          <PocketDeskLogo size={20} />
          <PocketDeskWordmark className="text-xs" />
          <span className="text-slate-600">·</span>
          <span>Built in Calgary for local trades</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <a href="#how-it-works" className="hover:text-slate-200 transition-colors">
            How It Works
          </a>
          <a href="#pricing" className="hover:text-slate-200 transition-colors">
            Pricing
          </a>
          <Link href="/book/pocket-desk" className="hover:text-slate-200 transition-colors">
            Book Demo
          </Link>
          <Link href="/privacy" className="hover:text-sky-300 transition-colors">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-sky-300 transition-colors">
            Terms of Service
          </Link>
          <button
            type="button"
            onClick={() => {
              setSupportSent(false);
              setSupportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-sky-300 transition-colors cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5 text-sky-400" />
            <span>{publicSupportEmail}</span>
          </button>
        </div>
      </footer>

      {/* Support Contact Modal */}
      <AnimatePresence>
        {supportOpen && (
          <div className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-md rounded-3xl bg-[#11131D] border border-white/15 p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-mono-num uppercase tracking-wider text-sky-300">
                    Pocket Desk Support
                  </p>
                  <h3 className="font-display text-lg font-bold text-slate-50 mt-0.5">
                    Message Our Support Team
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSupportOpen(false)}
                  aria-label="Close support dialog"
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="rounded-xl bg-[#07080D]/80 border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400">Support Address</p>
                  <p className="font-mono-num text-xs text-slate-100 truncate">
                    {publicSupportEmail}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(publicSupportEmail);
                    pushToast({ title: `Copied ${publicSupportEmail}` });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy className="w-3 h-3" />
                  Copy
                </button>
              </div>

              {supportSent ? (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-center space-y-2">
                  <p className="text-sm font-semibold text-emerald-200">
                    Support Message Received
                  </p>
                  <p className="text-xs text-slate-300">
                    Routed to Pocket Desk Support ({routingEmail}).
                  </p>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!supportName.trim() || !supportMessage.trim()) return;
                    dataService.createConversationRequest('hq', {
                      contactName: supportName.trim(),
                      contactPhone: '',
                      contactEmail: supportSenderEmail.trim() || undefined,
                      channel: 'Web',
                      requestedService: `Support Request (${publicSupportEmail})`,
                      estimatedValue: 0,
                      initialMessage: supportMessage.trim(),
                    });
                    setSupportName('');
                    setSupportSenderEmail('');
                    setSupportMessage('');
                    setSupportSent(true);
                    pushToast({
                      title: 'Support message sent',
                      description: `Logged for Founder HQ (${routingEmail}).`,
                    });
                  }}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    required
                    value={supportName}
                    onChange={(e) => setSupportName(e.target.value)}
                    placeholder="Your name or business"
                    className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={supportSenderEmail}
                    onChange={(e) => setSupportSenderEmail(e.target.value)}
                    placeholder="Your email address"
                    className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                  <textarea
                    rows={3}
                    required
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    placeholder="How can we help?"
                    className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none resize-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <a
                      href={`mailto:${routingEmail}?subject=${encodeURIComponent(
                        'Pocket Desk Support'
                      )}`}
                      className="text-xs text-sky-300 hover:text-sky-200 underline underline-offset-2"
                    >
                      Or email directly →
                    </a>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send Message
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
