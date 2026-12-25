'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import {
  Bot,
  CalendarCheck2,
  Check,
  CheckCircle2,
  CloudRain,
  CreditCard,
  Radar,
  ScanLine,
  Send,
  Star,
  Terminal,
} from 'lucide-react';

function AnimatedCount({
  to,
  prefix = '',
  suffix = '',
}: {
  to: number;
  prefix?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.45 });
  const prefersReduced = useReducedMotion();
  const [val, setVal] = useState(0);

  useEffect(() => {
    if (!inView || prefersReduced) return;
    let raf = 0;
    const start = performance.now();
    const duration = 950;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(to * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [inView, to, prefersReduced]);

  const displayVal = prefersReduced && inView ? to : val;

  return (
    <span ref={ref} className="mkt-mono tabular-nums">
      {prefix}
      {displayVal.toLocaleString('en-CA')}
      {suffix}
    </span>
  );
}

const QUOTE_TIERS = [
  { id: 'good', label: 'Good', title: 'Standard Reset', price: 420, tag: 'Same Week' },
  { id: 'better', label: 'Better', title: 'Full Protection', price: 680, tag: 'Most Picked' },
  { id: 'best', label: 'Best', title: '5-Yr Ceramic Shield', price: 1090, tag: 'Priority Slot' },
] as const;

const PORTAL_STATES = [
  {
    id: 'sent',
    step: '01',
    label: 'Estimate Sent',
    desc: 'Homeowner reviews tiered quote on mobile — zero account or password.',
    accent: 'text-[#00E5FF] border-[#00E5FF]/35 bg-[#00E5FF]/10',
    icon: Send,
    amount: '$850 CAD',
  },
  {
    id: 'locked',
    step: '02',
    label: 'Deposit Locked ($850)',
    desc: 'One-tap payment received and synced directly to your calendar.',
    accent: 'text-[#10B981] border-[#10B981]/35 bg-[#10B981]/10',
    icon: CreditCard,
    amount: 'PAID · CONFIRMED',
  },
  {
    id: 'review',
    step: '03',
    label: '5-Star Review Triggered',
    desc: 'Happy customer routed to Google; concerns kept private for you.',
    accent: 'text-amber-300 border-amber-400/35 bg-amber-500/10',
    icon: Star,
    amount: '★★★★★ POSTED',
  },
] as const;

interface FeedItem {
  id: string;
  time: string;
  text: string;
  status: 'pending' | 'done';
  actionLabel: string;
  doneLabel: string;
}

const INITIAL_ASSISTANT_FEED: FeedItem[] = [
  {
    id: 'f1',
    time: '09:14',
    text: 'Away Mode active — rescued missed call (403) 555-0194 in 3.9s via SMS.',
    status: 'done',
    actionLabel: 'Reviewed',
    doneLabel: 'SMS Rescued',
  },
  {
    id: 'f2',
    time: '11:02',
    text: 'Photo estimate ready: NW driveway epoxy quote ($1,420). Send deposit link?',
    status: 'pending',
    actionLabel: 'Approve',
    doneLabel: 'Link Dispatched',
  },
  {
    id: 'f3',
    time: '13:45',
    text: 'Crew #2 finished early — 25 min gap opens near Varsity. Assign next job?',
    status: 'pending',
    actionLabel: 'Auto-Dispatch',
    doneLabel: 'Crew Dispatched',
  },
];

export function SpatialBentoGrid() {
  const gridRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  const [scanPct, setScanPct] = useState(56);
  const [activeTier, setActiveTier] = useState<'good' | 'better' | 'best'>('better');
  const [feed, setFeed] = useState<FeedItem[]>(INITIAL_ASSISTANT_FEED);
  const [portalIdx, setPortalIdx] = useState(0);
  const [rerouted, setRerouted] = useState(false);

  const handleGridMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const grid = gridRef.current;
    if (!grid) return;
    const cards = grid.querySelectorAll<HTMLElement>('.mkt-spatial-card');
    cards.forEach((card) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--mouse-x', `${x}px`);
      card.style.setProperty('--mouse-y', `${y}px`);
      const inside =
        x >= -120 && y >= -120 && x <= rect.width + 120 && y <= rect.height + 120;
      card.style.setProperty('--spot-alpha', inside ? '1' : '0');
    });
  };

  const handleGridLeave = () => {
    const grid = gridRef.current;
    if (!grid) return;
    grid.querySelectorAll<HTMLElement>('.mkt-spatial-card').forEach((card) => {
      card.style.setProperty('--spot-alpha', '0');
    });
  };

  const currentPortal = PORTAL_STATES[portalIdx];
  const PortalIcon = currentPortal.icon;

  const approveFeedItem = (id: string) => {
    setFeed((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'done' } : item))
    );
  };

  return (
    <section
      id="engine"
      className="relative scroll-mt-24 py-20 sm:py-28 px-4 sm:px-6 max-w-6xl mx-auto"
    >
      <div className="max-w-2xl mb-10 sm:mb-14">
        <span className="mkt-mono text-[11px] uppercase tracking-[0.16em] text-[#00E5FF]">
          {'// Hardware-Grade Engine'}
        </span>
        <h2 className="mt-3 mkt-display text-3xl sm:text-5xl font-bold tracking-[-0.04em] mkt-metallic-text leading-[1.06]">
          Five engines. Zero bloat.
        </h2>
        <p className="mt-3 text-sm sm:text-base text-slate-400 leading-relaxed">
          Move your cursor across the deck or click inside any module to interact directly with the live product UI.
        </p>
      </div>

      {/* 12-Column Asymmetric Bento Grid */}
      <div
        ref={gridRef}
        onMouseMove={handleGridMove}
        onMouseLeave={handleGridLeave}
        className="grid grid-cols-1 lg:grid-cols-12 gap-4"
      >
        {/* TILE 1 (Span 7): AI Photo-to-Quote Engine */}
        <div className="lg:col-span-7 mkt-spatial-card rounded-2xl p-5 sm:p-6 overflow-hidden flex flex-col justify-between gap-5">
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="mkt-mono text-[10px] uppercase tracking-wider text-[#00E5FF] inline-flex items-center gap-1.5">
                <ScanLine className="w-3.5 h-3.5" />
                AI Photo-to-Quote Engine
              </span>
              <h3 className="mkt-display text-xl sm:text-2xl font-bold text-white mt-1.5">
                Snap a job-site photo. Price three tiers instantly.
              </h3>
            </div>
            <span className="mkt-mono text-[10px] px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.09] text-slate-300">
              DRAG SCANNER
            </span>
          </div>

          {/* Coded Interactive Before/After Visual Scanner */}
          <div className="relative z-10 space-y-4">
            <div className="relative h-44 rounded-xl bg-[#050609] border border-white/[0.08] overflow-hidden select-none">
              {/* "Raw Inspection" Base Blueprint Layer */}
              <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] [background-size:20px_20px] p-4 flex flex-col justify-between">
                <span className="mkt-mono text-[10px] text-slate-500 uppercase">
                  RAW_PHOTO.HEIC · 2.4MB
                </span>
                <svg viewBox="0 0 360 100" className="w-full h-24 text-slate-700" aria-hidden="true">
                  <rect x="24" y="22" width="120" height="62" rx="6" fill="currentColor" opacity="0.35" />
                  <path d="M168 82 L226 18 L314 18 L340 82 Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
                  <circle cx="84" cy="52" r="18" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="190" y1="60" x2="320" y2="60" stroke="currentColor" strokeWidth="1" />
                </svg>
                <span className="mkt-mono text-[10px] text-slate-500">
                  SURFACE WEAR DETECTED · UNQUOTED
                </span>
              </div>

              {/* "AI Scoped" Cyan Overlay Clipped by Slider */}
              <div
                className="absolute inset-0 bg-[#04141D] p-4 flex flex-col justify-between"
                style={{ clipPath: `inset(0 ${100 - scanPct}% 0 0)` }}
              >
                <span className="mkt-mono text-[10px] text-[#00E5FF] uppercase">
                  VISION_AI_SCOPED · 98.4% CONF
                </span>
                <svg viewBox="0 0 360 100" className="w-full h-24" aria-hidden="true">
                  <rect x="24" y="22" width="120" height="62" rx="6" fill="#00E5FF" fillOpacity="0.12" stroke="#00E5FF" strokeWidth="1.2" />
                  <path d="M168 82 L226 18 L314 18 L340 82 Z" fill="#10B981" fillOpacity="0.12" stroke="#10B981" strokeWidth="1.4" />
                  <circle cx="84" cy="52" r="18" fill="none" stroke="#00E5FF" strokeWidth="1.5" />
                  <rect x="192" y="28" width="90" height="20" rx="4" fill="#0A0B10" stroke="#10B981" strokeWidth="1" />
                  <text x="200" y="42" fill="#10B981" fontSize="9" fontFamily="monospace">
                    AREA: 410 SQFT
                  </text>
                </svg>
                <span className="mkt-mono text-[10px] text-[#10B981]">
                  3-TIER ESTIMATE GENERATED · 1.4s
                </span>
              </div>

              {/* Vertical Scanner Beam Line */}
              <div
                className="absolute inset-y-0 w-[2px] bg-[#00E5FF] shadow-[0_0_16px_rgba(0,229,255,0.9)] pointer-events-none"
                style={{ left: `${scanPct}%` }}
              />

              {/* Accessible Range Control */}
              <input
                type="range"
                min={8}
                max={92}
                value={scanPct}
                onChange={(e) => setScanPct(Number(e.target.value))}
                aria-label="Drag photo-to-quote scanner"
                className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-20"
              />
            </div>

            {/* Interactive Good / Better / Best Tier Roll-Up */}
            <div className="grid grid-cols-3 gap-2.5">
              {QUOTE_TIERS.map((tier) => {
                const selected = activeTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setActiveTier(tier.id)}
                    className={`rounded-xl p-3 border text-left transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#00E5FF]/[0.09] border-[#00E5FF]/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                        : 'bg-[#06070B] border-white/[0.07] hover:border-white/[0.16]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="mkt-mono text-[10px] uppercase text-slate-400">
                        {tier.label}
                      </span>
                      {selected && <Check className="w-3 h-3 text-[#00E5FF]" />}
                    </div>
                    <p className="text-[11px] sm:text-xs font-semibold text-white mt-1 truncate">
                      {tier.title}
                    </p>
                    <p className={`mkt-mono text-base sm:text-lg font-bold mt-1 ${selected ? 'text-[#00E5FF]' : 'text-[#10B981]'}`}>
                      ${tier.price}
                    </p>
                    <p className="mkt-mono text-[9.5px] text-slate-500 mt-0.5">
                      {tier.tag}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* TILE 2 (Span 5): AI Executive Assistant (Second-in-Command) */}
        <div className="lg:col-span-5 mkt-spatial-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="relative z-10">
            <span className="mkt-mono text-[10px] uppercase tracking-wider text-[#7C3AED] inline-flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-[#00E5FF]" />
              AI Executive Assistant
            </span>
            <h3 className="mkt-display text-xl sm:text-2xl font-bold text-white mt-1.5">
              Your second-in-command while you work.
            </h3>
            <p className="text-xs text-slate-400 mt-1.5">
              Away Mode guards permissions, replies to missed calls, and queues intraday approvals.
            </p>
          </div>

          <div className="relative z-10 rounded-xl bg-[#050609] border border-white/[0.08] p-3.5 space-y-2.5 flex-1">
            <div className="flex items-center justify-between pb-2 border-b border-white/[0.06] mkt-mono text-[10px]">
              <span className="text-[#10B981] inline-flex items-center gap-1.5">
                <Bot className="w-3 h-3" />
                COPILOT_ACTIVE
              </span>
              <span className="text-slate-500">AWAY_MODE: ON</span>
            </div>

            {feed.map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-[#0A0C13] border border-white/[0.06] p-2.5 space-y-2"
              >
                <div className="flex items-start gap-2">
                  <span className="mkt-mono text-[10px] text-[#00E5FF] shrink-0 mt-0.5">
                    {item.time}
                  </span>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    {item.text}
                  </p>
                </div>
                <div className="flex justify-end">
                  {item.status === 'done' ? (
                    <span className="mkt-mono text-[9.5px] uppercase px-2 py-0.5 rounded bg-[#10B981]/12 border border-[#10B981]/30 text-[#10B981] inline-flex items-center gap-1">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      {item.doneLabel}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => approveFeedItem(item.id)}
                      className="mkt-mono text-[10px] uppercase px-2.5 py-1 rounded bg-[#00E5FF] hover:brightness-110 text-[#030305] font-bold cursor-pointer"
                    >
                      {item.actionLabel}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* TILE 3 (Span 4): Zero-Login Customer Portal */}
        <button
          type="button"
          onClick={() => setPortalIdx((i) => (i + 1) % PORTAL_STATES.length)}
          className="lg:col-span-4 mkt-spatial-card rounded-2xl p-5 text-left flex flex-col justify-between gap-4 cursor-pointer"
        >
          <div className="relative z-10 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="mkt-mono text-[10px] uppercase tracking-wider text-slate-400">
                Zero-Login Portal
              </span>
              <span className="mkt-mono text-[10px] text-[#00E5FF]">
                TAP TO STEP {currentPortal.step}/03
              </span>
            </div>
            <h3 className="mkt-display text-lg font-bold text-white">
              Quote → Deposit → Review.
            </h3>
          </div>

          <motion.div
            key={currentPortal.id}
            initial={prefersReduced ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
            className="relative z-10 rounded-xl bg-[#050609] border border-white/[0.08] p-4 space-y-3"
          >
            <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] mkt-mono font-semibold ${currentPortal.accent}`}>
              <PortalIcon className="w-3 h-3" />
              {currentPortal.label}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {currentPortal.desc}
            </p>
            <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between mkt-mono text-[11px]">
              <span className="text-slate-500">/portal/live</span>
              <span className="text-white font-semibold">{currentPortal.amount}</span>
            </div>
          </motion.div>
        </button>

        {/* TILE 4 (Span 4): Smart Dispatch & Rainout Radar */}
        <button
          type="button"
          onClick={() => setRerouted((v) => !v)}
          className="lg:col-span-4 mkt-spatial-card rounded-2xl p-5 text-left flex flex-col justify-between gap-4 cursor-pointer overflow-hidden"
        >
          <div className="relative z-10 space-y-1">
            <div className="flex items-center justify-between">
              <span className="mkt-mono text-[10px] uppercase tracking-wider text-slate-400 inline-flex items-center gap-1">
                <Radar className="w-3 h-3 text-[#00E5FF]" />
                Rainout Radar
              </span>
              <span className="mkt-mono text-[10px] text-[#10B981]">
                {rerouted ? 'RE-ROUTED' : 'TAP TO RE-ROUTE'}
              </span>
            </div>
            <h3 className="mkt-display text-lg font-bold text-white">
              Smart Dispatch &amp; Weather Guard
            </h3>
          </div>

          <div className="relative z-10 h-32 rounded-xl bg-[#050609] border border-white/[0.08] overflow-hidden flex items-center justify-center">
            <svg viewBox="0 0 240 128" className="w-full h-full" aria-hidden="true">
              <circle cx="120" cy="64" r="26" fill="none" stroke="rgba(255,255,255,0.07)" />
              <circle cx="120" cy="64" r="50" fill="none" stroke="rgba(255,255,255,0.06)" />
              <line x1="0" y1="64" x2="240" y2="64" stroke="rgba(255,255,255,0.05)" />
              <line x1="120" y1="0" x2="120" y2="128" stroke="rgba(255,255,255,0.05)" />

              {/* Sweep Wedge */}
              <g className="mkt-radar-sweep" style={{ transformOrigin: '120px 64px' }}>
                <path
                  d="M120 64 L120 6 A58 58 0 0 1 174 44 Z"
                  fill={rerouted ? 'rgba(16,185,129,0.18)' : 'rgba(0,229,255,0.18)'}
                />
              </g>

              {/* Route Path */}
              <polyline
                points={rerouted ? '56,92 104,44 176,34' : '56,88 128,74 182,48'}
                fill="none"
                stroke={rerouted ? '#10B981' : '#00E5FF'}
                strokeWidth="1.8"
                strokeDasharray="6 6"
                className="mkt-beam-flow"
              />

              {/* Job Pins */}
              <circle cx="56" cy={rerouted ? 92 : 88} r="4.5" fill="#00E5FF" />
              <circle cx={rerouted ? 104 : 128} cy={rerouted ? 44 : 74} r="4.5" fill={rerouted ? '#10B981' : '#7C3AED'} />
              <circle cx={rerouted ? 176 : 182} cy={rerouted ? 34 : 48} r="4.5" fill="#10B981" />
            </svg>
            <div className="absolute bottom-2 inset-x-2.5 flex items-center justify-between mkt-mono text-[9.5px]">
              <span className="inline-flex items-center gap-1 text-slate-300 bg-[#0A0B10]/90 px-2 py-0.5 rounded border border-white/[0.08]">
                <CloudRain className="w-2.5 h-2.5 text-[#00E5FF]" />
                {rerouted ? '4 Clients Notified via SMS' : 'Storm Cell NW · 34m'}
              </span>
              <span className="text-[#10B981] bg-[#0A0B10]/90 px-1.5 py-0.5 rounded border border-[#10B981]/25">
                {rerouted ? '-28 min' : 'Route Ready'}
              </span>
            </div>
          </div>
        </button>

        {/* TILE 5 (Span 4): Scroll-Linked Telemetry Counter */}
        <div className="lg:col-span-4 mkt-spatial-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="relative z-10 flex items-center justify-between">
            <span className="mkt-mono text-[10px] uppercase tracking-wider text-slate-400">
              Live Telemetry
            </span>
            <CalendarCheck2 className="w-3.5 h-3.5 text-[#10B981]" />
          </div>

          <div className="relative z-10 space-y-3.5">
            <div className="pb-2.5 border-b border-white/[0.06]">
              <p className="text-2xl sm:text-3xl font-bold text-[#00E5FF]">
                &lt; <AnimatedCount to={12} suffix="s" />
              </p>
              <p className="mkt-mono text-[10px] uppercase text-slate-500 mt-0.5">
                Avg caller response speed
              </p>
            </div>
            <div className="pb-2.5 border-b border-white/[0.06]">
              <p className="text-2xl sm:text-3xl font-bold text-[#10B981]">
                <AnimatedCount to={4200} prefix="+$" suffix="/mo" />
              </p>
              <p className="mkt-mono text-[10px] uppercase text-slate-500 mt-0.5">
                Recovered missed calls
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-bold text-white">
                <AnimatedCount to={100} suffix="%" />
              </p>
              <p className="mkt-mono text-[10px] uppercase text-slate-500 mt-0.5">
                Automated follow-up rate
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
