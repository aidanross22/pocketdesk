'use client';

import React, { useEffect, useState } from 'react';
import { motion, useSpring } from 'motion/react';
import {
  Star,
  Zap,
  CheckCircle2,
  CreditCard,
  TrendingUp,
  Car,
  Sparkles,
  Wrench,
  Trees,
} from 'lucide-react';

interface SpotlightCardProps {
  className?: string;
  children: React.ReactNode;
}

function SpotlightCard({ className = '', children }: SpotlightCardProps) {
  const [coords, setCoords] = useState({ x: 50, y: 50, active: false });

  return (
    <div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setCoords({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
          active: true,
        });
      }}
      onMouseLeave={() => setCoords((prev) => ({ ...prev, active: false }))}
      className={`relative rounded-2xl bg-[#11131D]/85 backdrop-blur-xl border border-white/10 overflow-hidden transition-colors hover:border-white/20 ${className}`}
    >
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity: coords.active ? 1 : 0,
          background: `radial-gradient(420px circle at ${coords.x}px ${coords.y}px, rgba(124, 58, 237, 0.16), transparent 60%)`,
        }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

const TRADES = [
  {
    id: 'detailing',
    label: 'Detailing',
    icon: Car,
    requestLabel: 'New Job Request: Ceramic Coating',
    services: [
      { name: 'Full Interior & Exterior Reset', price: '$290' },
      { name: '3-Year Ceramic Coating', price: '$890' },
      { name: 'Pet Hair & Salt Extraction', price: '$185' },
    ],
  },
  {
    id: 'cleaning',
    label: 'Cleaning',
    icon: Sparkles,
    requestLabel: 'New Job Request: Airbnb Turnover',
    services: [
      { name: 'Same-Day STR Turnover Reset', price: '$210' },
      { name: 'Move-Out Deep Clean', price: '$420' },
      { name: 'Weekly Commercial Suite', price: '$360' },
    ],
  },
  {
    id: 'plumbing',
    label: 'Plumbing',
    icon: Wrench,
    requestLabel: 'New Job Request: Urgent Leak',
    services: [
      { name: 'Emergency Leak / Drain Dispatch', price: '$265' },
      { name: 'Hot Water Tank Swap', price: '$1,650' },
      { name: 'Camera Sewer Inspection', price: '$250' },
    ],
  },
  {
    id: 'landscaping',
    label: 'Landscaping',
    icon: Trees,
    requestLabel: 'New Job Request: Yard Cleanup',
    services: [
      { name: 'Full Yard Seasonal Cleanup', price: '$440' },
      { name: 'Bi-Weekly Turf & Trim Route', price: '$195' },
      { name: 'Sod & Mulch Refresh', price: '$950' },
    ],
  },
];

const QUOTE_STEPS = ['Send Estimate', 'Approved', 'Paid'] as const;

export function BentoSpotlightGrid() {
  const [activeTrade, setActiveTrade] = useState(0);
  const [reviewCount, setReviewCount] = useState(48);
  const [showPop, setShowPop] = useState(false);
  const [quoteStep, setQuoteStep] = useState<0 | 1 | 2>(0);
  const [avgJobValue, setAvgJobValue] = useState(420);

  // 8 rescued jobs per month * avgJobValue
  const targetMonthlyRevenue = avgJobValue * 8;
  const springRevenue = useSpring(targetMonthlyRevenue, {
    stiffness: 120,
    damping: 20,
  });
  const [displayRevenue, setDisplayRevenue] = useState(targetMonthlyRevenue);

  useEffect(() => {
    springRevenue.set(targetMonthlyRevenue);
  }, [targetMonthlyRevenue, springRevenue]);

  useEffect(() => {
    return springRevenue.on('change', (v) => {
      setDisplayRevenue(Math.round(v));
    });
  }, [springRevenue]);

  const trade = TRADES[activeTrade];

  return (
    <section
      id="built-for-trades"
      className="py-24 px-4 sm:px-6 max-w-6xl mx-auto"
    >
      <div className="mb-12 max-w-2xl">
        <span className="inline-flex items-center gap-2 text-xs font-mono-num uppercase tracking-widest text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 rounded-full">
          Built for Trades — Zero Corporate Bloat
        </span>
        <h2 className="mt-4 font-display text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-slate-50">
          Zero “pipelines” or “MQLs”. Just booked jobs and paid invoices.
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-6 gap-5">
        {/* Card 1 (Wide - 4 cols): Trade-Native Switcher */}
        <SpotlightCard className="md:col-span-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <p className="text-xs font-mono-num uppercase tracking-wider text-violet-300">
                Trade-Native Presets
              </p>
              <h3 className="font-display text-xl font-semibold text-slate-50 mt-1">
                Speaks your exact trade on day one
              </h3>
            </div>
            <div className="flex flex-wrap gap-1.5 bg-white/[0.04] p-1 rounded-full border border-white/10">
              {TRADES.map((t, i) => {
                const Icon = t.icon;
                const active = i === activeTrade;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTrade(i)}
                    className={`relative px-3 py-1.5 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                      active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="bento-trade-pill"
                        className="absolute inset-0 rounded-full bg-violet-600/80 border border-violet-400/40"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      />
                    )}
                    <Icon className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl bg-[#07080D]/80 border border-white/10 p-4">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
              <span className="text-emerald-400 font-medium">
                {trade.requestLabel}
              </span>
              <span className="font-mono-num">Missed Calls · Sent Estimates · Booked Jobs</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {trade.services.map((s) => (
                <div
                  key={s.name}
                  className="rounded-xl bg-white/[0.03] border border-white/10 p-3"
                >
                  <p className="text-xs font-medium text-slate-200 line-clamp-1">
                    {s.name}
                  </p>
                  <p className="font-mono-num text-base font-semibold text-emerald-400 mt-1">
                    {s.price}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </SpotlightCard>

        {/* Card 2 (2 cols): 1-Tap 5-Star Review */}
        <SpotlightCard className="md:col-span-2 p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-mono-num uppercase tracking-wider text-amber-300">
              Reputation Engine
            </p>
            <h3 className="font-display text-xl font-semibold text-slate-50 mt-1">
              1-Tap 5-Star Reviews
            </h3>
            <p className="text-xs text-slate-400 mt-1.5">
              Tap after finishing a job to text your Google review link automatically.
            </p>
          </div>

          <div className="mt-6 flex items-center justify-between bg-[#07080D]/80 border border-white/10 rounded-xl p-4 relative">
            <div>
              <div className="flex items-center gap-1 text-amber-400">
                {[...Array(5)].map((_, idx) => (
                  <Star key={idx} className="w-3.5 h-3.5 fill-amber-400" />
                ))}
              </div>
              <p className="font-mono-num text-2xl font-bold text-slate-50 mt-1">
                {reviewCount}
              </p>
              <p className="text-[11px] text-slate-400">5-Star Reviews</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setReviewCount((c) => c + 1);
                setShowPop(true);
                window.setTimeout(() => setShowPop(false), 1100);
              }}
              className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium transition-colors cursor-pointer"
            >
              Send Review Ask
            </button>
            {showPop && (
              <motion.span
                initial={{ opacity: 0, y: 8, scale: 0.9 }}
                animate={{ opacity: 1, y: -22, scale: 1 }}
                exit={{ opacity: 0 }}
                className="absolute right-4 -top-2 px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 font-mono-num text-[11px] font-bold shadow-lg"
              >
                +1 Five-Star Review
              </motion.span>
            )}
          </div>
        </SpotlightCard>

        {/* Card 3 (2 cols): Zero Homework Setup */}
        <SpotlightCard className="md:col-span-2 p-6 flex flex-col justify-between">
          <div>
            <p className="text-xs font-mono-num uppercase tracking-wider text-violet-300">
              Zero Homework
            </p>
            <h3 className="font-display text-xl font-semibold text-slate-50 mt-1">
              Live in 10 seconds
            </h3>
          </div>
          <div className="mt-5 space-y-2.5">
            <div className="rounded-xl bg-red-500/5 border border-red-500/20 p-3">
              <p className="text-[11px] font-medium text-red-300">
                Traditional CRMs
              </p>
              <p className="font-mono-num text-xs text-slate-400 mt-0.5">
                20 hrs setup · 47 confusing tabs · Homework checklists
              </p>
            </div>
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3">
              <p className="text-[11px] font-medium text-emerald-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                Pocket Desk
              </p>
              <p className="font-mono-num text-xs text-slate-100 mt-0.5">
                1 business name · Pre-loaded scripts · Live in 10s
              </p>
            </div>
          </div>
        </SpotlightCard>

        {/* Card 4 (Wide - 4 cols): 15-Second Quote-to-Cash */}
        <SpotlightCard className="md:col-span-4 p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-mono-num uppercase tracking-wider text-emerald-300">
                Text-to-Pay
              </p>
              <h3 className="font-display text-xl font-semibold text-slate-50 mt-1">
                15-Second Quote-to-Cash
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Click any stage to preview how homeowners approve estimates and pay deposits right inside SMS.
              </p>
            </div>
            <span className="font-mono-num text-sm font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 rounded-full">
              $890 Estimate
            </span>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 rounded-xl bg-[#07080D]/80 border border-white/10 p-4">
            <div className="flex items-center gap-2">
              {QUOTE_STEPS.map((label, idx) => {
                const active = quoteStep === idx;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setQuoteStep(idx as 0 | 1 | 2)}
                    className={`relative px-3.5 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                      active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="bento-quote-pill"
                        className={`absolute inset-0 rounded-full border ${
                          idx === 2
                            ? 'bg-emerald-500/25 border-emerald-400/50'
                            : idx === 1
                            ? 'bg-amber-500/25 border-amber-400/50'
                            : 'bg-violet-600/70 border-violet-400/50'
                        }`}
                        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      {idx === 2 && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                      {idx === 0 && <CreditCard className="w-3.5 h-3.5" />}
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="text-xs font-mono-num text-slate-300">
              {quoteStep === 0 && 'Tap-to-approve link queued for SMS'}
              {quoteStep === 1 && 'Customer signed · Waiting on $150 deposit'}
              {quoteStep === 2 && (
                <span className="text-emerald-400 font-semibold">
                  +$890 Booked & Deposit Cleared
                </span>
              )}
            </div>
          </div>
        </SpotlightCard>

        {/* Card 5 (Full Width - 6 cols): Live Revenue Recovered Odometer */}
        <SpotlightCard className="md:col-span-6 p-6 sm:p-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 text-xs font-mono-num uppercase tracking-wider text-emerald-300">
                <TrendingUp className="w-4 h-4" />
                Live Revenue Recovered Calculator
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-50 mt-2">
                See what 8 rescued missed calls a month adds to your bottom line.
              </h3>
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                  <span>Your average job value</span>
                  <span className="font-mono-num text-base font-semibold text-violet-300">
                    ${avgJobValue}
                  </span>
                </div>
                <input
                  type="range"
                  min={150}
                  max={1500}
                  step={10}
                  value={avgJobValue}
                  onChange={(e) => setAvgJobValue(Number(e.target.value))}
                  aria-label="Average job value"
                  className="w-full accent-violet-500 cursor-pointer"
                />
                <div className="flex justify-between font-mono-num text-[11px] text-slate-500 mt-1">
                  <span>$150</span>
                  <span>$800</span>
                  <span>$1,500</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-[#07080D]/90 border border-emerald-500/30 p-6 text-center shadow-[0_0_50px_-15px_rgba(16,185,129,0.35)]">
              <p className="text-xs font-mono-num uppercase tracking-wider text-slate-400">
                Estimated Monthly Gained Revenue
              </p>
              <p className="font-mono-num text-4xl sm:text-5xl font-bold text-emerald-400 mt-2">
                ${displayRevenue.toLocaleString()}
              </p>
              <p className="text-xs text-slate-400 mt-2">
                Just <span className="text-slate-200 font-medium">1 rescued job</span> pays for Pocket Desk for the month.
              </p>
            </div>
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}
