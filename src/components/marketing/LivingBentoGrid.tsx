'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import {
  CalendarCheck2,
  Camera,
  ExternalLink,
  Globe,
  MessageSquareText,
  Send,
  ShieldCheck,
  Smartphone,
  Star,
} from 'lucide-react';
import { ZeroOnboardingConfig } from '@/types/pocketdesk';

interface LivingBentoGridProps {
  activeConfig: ZeroOnboardingConfig;
  smsDemoPhone: string;
  onSmsDemoPhoneChange: (val: string) => void;
  smsPreviewPhone: string;
  smsDemoSending: boolean;
  smsDemoSent: boolean;
  smsDemoDispatched: boolean;
  onSendDemoSms: (e: React.FormEvent) => void;
  onOpenFullOS: () => void;
}

function BentoCard({
  className = '',
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const canHoverRef = useRef(false);

  useEffect(() => {
    canHoverRef.current =
      window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;
  }, []);

  function onMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!canHoverRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    e.currentTarget.style.setProperty('--spot-opacity', '1');
  }

  function onLeave(e: React.MouseEvent<HTMLDivElement>) {
    if (!canHoverRef.current) return;
    e.currentTarget.style.setProperty('--spot-opacity', '0');
  }

  return (
    <div
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className={`mkt-spotlight-card mkt-glass-surface rounded-3xl p-5 sm:p-6 overflow-hidden ${className}`}
    >
      <div className="relative z-10 h-full flex flex-col justify-between">
        {children}
      </div>
    </div>
  );
}

export function LivingBentoGrid({
  activeConfig,
  smsDemoPhone,
  onSmsDemoPhoneChange,
  smsPreviewPhone,
  smsDemoSending,
  smsDemoSent,
  smsDemoDispatched,
  onSendDemoSms,
  onOpenFullOS,
}: LivingBentoGridProps) {
  const [selectedStar, setSelectedStar] = useState(5);
  const [selectedSlot, setSelectedSlot] = useState('Thu 2:30 PM');
  const [slotLocked, setSlotLocked] = useState(true);
  const prefersReduced = useReducedMotion();

  return (
    <section
      id="features"
      className="py-20 sm:py-28 px-4 sm:px-6 border-t border-white/[0.06] bg-[#06070A]"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-3xl">
          <span className="text-[11px] mkt-mono uppercase tracking-widest text-sky-300">
            Engineered for Local Trades
          </span>
          <h2 className="mt-3 mkt-display text-3xl sm:text-5xl font-bold text-slate-50">
            Every step from Missed Call to 5-Star Review.
          </h2>
          <p className="mt-4 text-sm sm:text-base text-slate-300">
            Six focused tools built around how field operators actually work—zero bloated corporate dashboards.
          </p>
        </div>

        {/* Asymmetric 12-Column Obsidian Bento Grid */}
        <div className="mt-10 sm:mt-12 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
          {/* Card 1 (7 Cols): 4-Second Text-Back Engine + Interactive Own-Phone Test */}
          <BentoCard className="lg:col-span-7">
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] mkt-mono uppercase tracking-wider px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-400/25 text-sky-300">
                  <Smartphone className="w-3 h-3" />
                  Try It on Your Own Phone
                </span>
                <span className="text-[11px] mkt-mono text-emerald-300">
                  Delivered 0:04s
                </span>
              </div>

              <div>
                <h3 className="mkt-display text-xl sm:text-2xl font-bold text-white">
                  4-Second Missed-Call Text-Back
                </h3>
                <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                  Enter your cell phone to feel the exact instant SMS your callers receive from{' '}
                  <strong className="text-white">{activeConfig.businessName}</strong> before they dial a competitor.
                </p>
              </div>

              {/* Animated SVG Signal Pipeline */}
              <div className="rounded-2xl bg-[#07090F] border border-white/[0.07] p-3.5">
                <div className="grid grid-cols-4 gap-2 items-center text-center text-[10px] mkt-mono">
                  <div className="rounded-xl bg-red-500/10 border border-red-500/25 px-2 py-2 text-red-200">
                    Missed Call
                  </div>
                  <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 px-2 py-2 text-sky-200">
                    4s Auto-Text
                  </div>
                  <div className="rounded-xl bg-white/[0.04] border border-white/[0.08] px-2 py-2 text-slate-200">
                    Sent Estimate
                  </div>
                  <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/35 px-2 py-2 text-emerald-300 font-semibold">
                    Booked Job
                  </div>
                </div>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 600 12"
                  className="w-full h-3 mt-2 overflow-visible"
                >
                  <line
                    x1="20"
                    y1="6"
                    x2="580"
                    y2="6"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="2"
                  />
                  <line
                    x1="20"
                    y1="6"
                    x2="580"
                    y2="6"
                    stroke="#38BDF8"
                    strokeWidth="2"
                    strokeDasharray="16 32"
                    className={prefersReduced ? '' : 'mkt-svg-dash'}
                  />
                </svg>
              </div>

              {/* Real Live Phone Input -> /api/bookings kind=demo_lead */}
              <form onSubmit={onSendDemoSms} className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="tel"
                    required
                    value={smsDemoPhone}
                    onChange={(e) => onSmsDemoPhoneChange(e.target.value)}
                    placeholder="Enter mobile number (e.g. 403-555-0199)"
                    aria-label="Enter mobile number for live 4-second text demo"
                    className="flex-1 rounded-xl bg-[#06070A] border border-white/[0.12] px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                  />
                  <button
                    type="submit"
                    disabled={smsDemoSending || !smsDemoPhone.trim()}
                    className="mkt-cta-gradient px-5 py-2.5 rounded-xl disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {smsDemoSending ? 'Sending...' : 'Text Me a Live Demo'}
                  </button>
                </div>

                {smsDemoSent && (
                  <div className="rounded-xl bg-emerald-500/12 border border-emerald-400/35 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-200">
                      {smsDemoDispatched
                        ? `Sent real SMS to ${smsPreviewPhone}.`
                        : `Queued preview for ${smsPreviewPhone}: "${activeConfig.customMissedCallScript.slice(0, 74)}..."`}
                    </span>
                    <button
                      type="button"
                      onClick={onOpenFullOS}
                      className="text-emerald-300 font-semibold hover:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      Open My Setup
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <p className="text-[11px] text-slate-500">
                  One-time sample SMS opt-in. Reply STOP anytime.{' '}
                  <Link
                    href="/privacy"
                    prefetch={false}
                    className="text-sky-300 hover:text-sky-200 underline underline-offset-2"
                  >
                    Privacy Policy
                  </Link>
                </p>
              </form>
            </div>
          </BentoCard>

          {/* Card 2 (5 Cols): Photo-to-Quote Vision AI */}
          <BentoCard className="lg:col-span-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] mkt-mono uppercase tracking-wider text-sky-300">
                  <Camera className="w-3.5 h-3.5" />
                  Photo-to-Quote Vision AI
                </span>
                <span className="text-[10px] mkt-mono px-2 py-0.5 rounded-full bg-white/[0.06] text-slate-300">
                  Multimodal Scan
                </span>
              </div>

              <h3 className="mkt-display text-xl font-bold text-white">
                Ballpark quotes straight from a text photo.
              </h3>

              {/* Visual Laser-Scanned Inspection Box */}
              <div className="relative rounded-2xl bg-[#07090F] border border-white/[0.08] p-4 overflow-hidden min-h-[168px] flex flex-col justify-between">
                {!prefersReduced && (
                  <div
                    aria-hidden="true"
                    className="mkt-vision-scan pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-sky-400 to-transparent shadow-[0_0_14px_#38BDF8]"
                  />
                )}

                <div className="flex items-center justify-between text-[11px] mkt-mono text-slate-400">
                  <span>IMG_4092.HEIC</span>
                  <span className="text-sky-300">Scope: Exterior Paint Swirls</span>
                </div>

                <div className="my-2 grid grid-cols-3 gap-2 text-center mkt-mono text-xs">
                  <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] py-2">
                    <p className="text-[10px] text-slate-400">Good</p>
                    <p className="font-bold text-slate-100">$240</p>
                  </div>
                  <div className="rounded-xl bg-sky-500/15 border border-sky-400/45 py-2">
                    <p className="text-[10px] text-sky-300">Better</p>
                    <p className="font-bold text-white">$380</p>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] py-2">
                    <p className="text-[10px] text-slate-400">Best</p>
                    <p className="font-bold text-emerald-300">$590</p>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400">
                  Drafts SMS with clarifying questions + 3-tier options automatically.
                </p>
              </div>
            </div>
          </BentoCard>

          {/* Card 3 (4 Cols): Deposit-Locked 2-Way Google Calendar */}
          <BentoCard className="md:col-span-6 lg:col-span-4">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 text-[11px] mkt-mono uppercase tracking-wider text-sky-300">
                <CalendarCheck2 className="w-3.5 h-3.5" />
                2-Way Google Calendar
              </span>
              <h3 className="mkt-display text-lg sm:text-xl font-bold text-white">
                Zero double-bookings or no-shows.
              </h3>
              <div className="space-y-2 text-xs">
                <div className="rounded-xl bg-white/[0.03] border border-dashed border-white/[0.14] px-3 py-2 flex items-center justify-between text-slate-500">
                  <span>Thu 11:00 AM · Blocked</span>
                  <span className="mkt-mono text-[10px]">Google Busy</span>
                </div>
                {['Thu 2:30 PM', 'Fri 9:30 AM'].map((slot) => {
                  const active = selectedSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        setSelectedSlot(slot);
                        setSlotLocked(true);
                      }}
                      className={`w-full rounded-xl px-3 py-2 border flex items-center justify-between text-left cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                          : 'bg-[#07090F] border-white/[0.08] text-slate-300 hover:border-white/20'
                      }`}
                    >
                      <span className="font-medium">{slot}</span>
                      <span className="mkt-mono text-[10px]">
                        {active && slotLocked ? '25% Deposit Locked' : 'Tap to preview'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </BentoCard>

          {/* Card 4 (4 Cols): Private Feedback Shield */}
          <BentoCard className="md:col-span-6 lg:col-span-4">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 text-[11px] mkt-mono uppercase tracking-wider text-amber-300">
                <ShieldCheck className="w-3.5 h-3.5" />
                Private Feedback Shield
              </span>
              <h3 className="mkt-display text-lg sm:text-xl font-bold text-white">
                Turn completed work into 5-Star Reviews.
              </h3>
              <div className="rounded-2xl bg-[#07090F] border border-white/[0.08] p-3.5 space-y-3">
                <p className="text-xs text-slate-300">Tap to test routing:</p>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <button
                      key={num}
                      type="button"
                      aria-label={`Preview ${num} star review routing`}
                      onClick={() => setSelectedStar(num)}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          num <= selectedStar
                            ? 'text-amber-400 fill-amber-400'
                            : 'text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <div
                  className={`rounded-xl px-3 py-2 text-[11px] border ${
                    selectedStar >= 4
                      ? 'bg-emerald-500/12 border-emerald-400/35 text-emerald-200'
                      : 'bg-amber-500/12 border-amber-400/35 text-amber-200'
                  }`}
                >
                  {selectedStar >= 4
                    ? `${selectedStar}★ Selected → Routes straight to your Google 5-Star Review link.`
                    : `${selectedStar}★ Selected → Captures private feedback internally so you can fix it first.`}
                </div>
              </div>
            </div>
          </BentoCard>

          {/* Card 5 (4 Cols): Past-Customer Win-Back Blasts */}
          <BentoCard className="md:col-span-6 lg:col-span-4">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 text-[11px] mkt-mono uppercase tracking-wider text-emerald-300">
                <MessageSquareText className="w-3.5 h-3.5" />
                Past-Customer Win-Back
              </span>
              <h3 className="mkt-display text-lg sm:text-xl font-bold text-white">
                Fill slow weeks with 1-click SMS blasts.
              </h3>
              <div className="rounded-2xl bg-[#07090F] border border-white/[0.08] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">Spring Maintenance Blast</span>
                  <span className="mkt-mono text-emerald-400 font-bold">+$6,460</span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
                  <motion.div
                    initial={prefersReduced ? false : { width: '0%' }}
                    whileInView={{ width: '78%' }}
                    viewport={{ once: true, amount: 0.5 }}
                    transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] mkt-mono text-slate-400">
                  <span>148 past jobs texted</span>
                  <span className="text-slate-200">19 Booked Jobs</span>
                </div>
              </div>
            </div>
          </BentoCard>

          {/* Card 6 (12 Cols): Website, Before/After Social Proof & Dispatch */}
          <BentoCard className="md:col-span-6 lg:col-span-12">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] mkt-mono uppercase tracking-wider text-emerald-300">
                  <Globe className="w-3.5 h-3.5" />
                  Website, Forms &amp; Before/After Proof Sync
                </span>
                <h3 className="mkt-display text-xl sm:text-2xl font-bold text-white">
                  Snap Before &amp; After photos in the driveway — auto-publish to your site.
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Every finished job uploads verified before/after proof directly into your public gallery and routes custom quote forms straight into your Pocket Desk Inbox.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 shrink-0">
                {[
                  { label: 'Missed Calls', val: '0 Lost' },
                  { label: 'Sent Estimates', val: '3-Tier' },
                  { label: 'Booked Jobs', val: 'Auto-Synced' },
                ].map((chip) => (
                  <div
                    key={chip.label}
                    className="rounded-2xl bg-[#07090F] border border-white/[0.08] px-3.5 py-3 text-center"
                  >
                    <p className="text-[10px] mkt-mono uppercase text-slate-500">
                      {chip.label}
                    </p>
                    <p className="mt-1 text-xs mkt-mono font-semibold text-sky-300">
                      {chip.val}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </BentoCard>
        </div>
      </div>
    </section>
  );
}
