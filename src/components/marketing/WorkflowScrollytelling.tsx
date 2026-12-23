'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Camera,
  CalendarCheck2,
  Check,
  PhoneMissed,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { WORKFLOW_BEATS } from './marketingData';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

export function WorkflowScrollytelling() {
  const containerRef = useRef<HTMLElement>(null);
  const pinnedRef = useRef<HTMLDivElement>(null);
  const lastBeatRef = useRef(0);
  const [activeBeat, setActiveBeat] = useState(0);
  const [isDesktop, setIsDesktop] = useState(false);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const check = () => {
      setIsDesktop(window.innerWidth >= 768);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useGSAP(
    () => {
      if (!isDesktop || prefersReduced || !pinnedRef.current) return;

      const trigger = ScrollTrigger.create({
        trigger: pinnedRef.current,
        start: 'top top',
        end: '+=300%',
        pin: true,
        pinSpacing: true,
        scrub: 0.35,
        onUpdate: (self) => {
          const next = Math.min(3, Math.floor(self.progress * 3.99));
          if (next !== lastBeatRef.current) {
            lastBeatRef.current = next;
            setActiveBeat(next);
          }
        },
      });

      return () => {
        trigger.kill();
      };
    },
    { scope: containerRef, dependencies: [isDesktop, prefersReduced], revertOnUpdate: true }
  );

  const beat = WORKFLOW_BEATS[activeBeat] ?? WORKFLOW_BEATS[0];

  const glowClass =
    beat.accent === 'emerald'
      ? 'bg-emerald-500/25'
      : beat.accent === 'red'
      ? 'bg-red-500/20'
      : 'bg-sky-500/22';

  return (
    <section
      ref={containerRef}
      id="workflow"
      className="relative border-t border-white/[0.06] bg-[#06070A]"
    >
      <div
        ref={pinnedRef}
        className={`${
          isDesktop && !prefersReduced ? 'min-h-screen flex items-center' : 'py-20 sm:py-24'
        } max-w-6xl mx-auto px-4 sm:px-6`}
      >
        <div className="w-full py-10 md:py-12">
          {/* Mobile Section Header + Interactive 4-Tab Card Deck Fallback (< 768px or Reduced Motion) */}
          <div className="mb-8 md:mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] mkt-mono uppercase tracking-widest text-sky-300">
                29-Second Rescue Sequence
              </span>
              <h2 className="mt-2 mkt-display text-3xl sm:text-4xl font-bold text-white">
                How every missed call becomes a Booked Job.
              </h2>
            </div>

            {/* Step Selector Pills (always interactive on mobile AND clickable on desktop/reduced motion) */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-white/[0.04] border border-white/[0.08] w-fit">
              {WORKFLOW_BEATS.map((item, idx) => {
                const isActive = activeBeat === idx;
                return (
                  <button
                    key={item.stepNum}
                    type="button"
                    onClick={() => {
                      lastBeatRef.current = idx;
                      setActiveBeat(idx);
                    }}
                    className={`relative px-3 py-1.5 rounded-full text-[11px] mkt-mono font-medium transition-colors cursor-pointer ${
                      isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="workflow-beat-pill"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-full bg-white/[0.12] border border-sky-400/40"
                      />
                    )}
                    <span className="relative z-10">{`0${idx + 1}`}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2-Column Pinned Stage */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left: Beat Copy & Progress Indicator */}
            <div className="md:col-span-6 space-y-6">
              <div className="flex items-center gap-3">
                <span className="text-xs mkt-mono font-bold text-sky-300 px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-400/25">
                  {beat.stepNum}
                </span>
                <span className="text-xs mkt-mono text-slate-400">
                  Elapsed: <strong className="text-white">{beat.timer}</strong>
                </span>
              </div>

              {/* 4-segment progress track */}
              <div className="grid grid-cols-4 gap-2">
                {WORKFLOW_BEATS.map((item, idx) => (
                  <div
                    key={item.stepNum}
                    className="h-1 rounded-full bg-white/[0.08] overflow-hidden"
                  >
                    <motion.div
                      initial={false}
                      animate={{
                        scaleX: idx <= activeBeat ? 1 : 0,
                      }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformOrigin: 'left' }}
                      className={`h-full w-full ${
                        idx === 3 && activeBeat === 3
                          ? 'bg-emerald-400'
                          : 'bg-gradient-to-r from-sky-400 to-blue-600'
                      }`}
                    />
                  </div>
                ))}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={beat.stepNum}
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-4"
                >
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] mkt-mono uppercase tracking-wider px-3 py-1 rounded-full border ${
                      beat.accent === 'emerald'
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                        : beat.accent === 'red'
                        ? 'bg-red-500/15 border-red-400/35 text-red-300'
                        : 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                    }`}
                  >
                    {beat.badge}
                  </span>

                  <h3 className="mkt-display text-2xl sm:text-3xl lg:text-[2.25rem] font-bold text-slate-50 leading-tight">
                    {beat.title}
                  </h3>

                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                    {beat.subtitle}
                  </p>

                  <div className="rounded-2xl bg-white/[0.03] border border-white/[0.08] px-4 py-3 flex items-center gap-3">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-xs text-slate-200">{beat.peaceOfMind}</span>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Right: Titanium Phone Mockup Synced to Scroll Beat */}
            <div className="md:col-span-6 relative flex justify-center">
              <div
                aria-hidden="true"
                className={`absolute inset-4 rounded-full blur-[80px] transition-colors duration-500 pointer-events-none ${glowClass}`}
              />

              <div className="relative w-full max-w-[360px] rounded-[2.25rem] bg-[#0B0E17] border border-white/[0.14] p-3 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.12)]">
                <div className="rounded-[1.75rem] bg-[#06070A] border border-white/[0.06] overflow-hidden min-h-[420px] flex flex-col justify-between p-4">
                  {/* Top Phone Chrome */}
                  <div className="flex items-center justify-between text-[11px] mkt-mono text-slate-400 pb-3 border-b border-white/[0.07]">
                    <span>9:41 AM</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/[0.05] text-[10px] text-slate-200">
                      Pocket Desk Live
                    </span>
                    <span className="text-emerald-400">5G</span>
                  </div>

                  {/* Dynamic Beat Screen Content */}
                  <div className="py-4 flex-1 flex flex-col justify-center space-y-3">
                    {/* Beat 0+: Missed Call Pill */}
                    <div
                      className={`rounded-2xl border p-3.5 transition-all ${
                        activeBeat === 0
                          ? 'bg-red-500/15 border-red-400/45 shadow-[0_0_24px_-6px_rgba(239,68,68,0.45)]'
                          : 'bg-red-500/[0.07] border-red-500/20'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-red-200">
                          <PhoneMissed className="w-4 h-4 text-red-400" />
                          Missed Call · (403) 555-0148
                        </span>
                        <span className="mkt-mono text-[10px] text-red-300">0:00s</span>
                      </div>
                      {activeBeat === 0 && (
                        <p className="mt-1.5 text-[11px] text-red-200/80">
                          Firing human-sounding auto-text in 3.8 seconds...
                        </p>
                      )}
                    </div>

                    {/* Beat 1+: 4s Auto-Text Bubble */}
                    {activeBeat >= 1 && (
                      <motion.div
                        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="ml-auto max-w-[92%] rounded-2xl rounded-br-sm bg-gradient-to-br from-sky-500/25 to-blue-600/35 border border-sky-400/40 px-3.5 py-2.5 text-xs text-slate-100 leading-relaxed"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] mkt-mono text-sky-300 mb-1">
                          <span className="inline-flex items-center gap-1">
                            <Sparkles className="w-2.5 h-2.5" />
                            Auto-Reply
                          </span>
                          <span>0:04s</span>
                        </div>
                        Hey! Sorry we missed you — our crew has the tools out. What job do you need pricing on? Feel free to snap a photo!
                      </motion.div>
                    )}

                    {/* Beat 2+: Photo-to-Quote Reply */}
                    {activeBeat >= 2 && (
                      <motion.div
                        initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-2xl bg-white/[0.04] border border-white/[0.1] p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="inline-flex items-center gap-1.5 text-slate-200 font-medium">
                            <Camera className="w-3.5 h-3.5 text-sky-400" />
                            Photo Attached · Job Scoped
                          </span>
                          <span className="mkt-mono text-sky-300">0:18s</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5 text-center mkt-mono text-[10px]">
                          <div className="rounded-lg bg-white/[0.04] border border-white/[0.07] py-1.5 px-1">
                            <p className="text-slate-400">Good</p>
                            <p className="text-slate-100 font-semibold">$240</p>
                          </div>
                          <div className="rounded-lg bg-sky-500/15 border border-sky-400/45 py-1.5 px-1">
                            <p className="text-sky-300">Better</p>
                            <p className="text-white font-bold">$380</p>
                          </div>
                          <div className="rounded-lg bg-white/[0.04] border border-white/[0.07] py-1.5 px-1">
                            <p className="text-slate-400">Best</p>
                            <p className="text-slate-100 font-semibold">$590</p>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {/* Beat 3: Deposit Locked & Booked */}
                    {activeBeat >= 3 && (
                      <motion.div
                        initial={prefersReduced ? false : { opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="rounded-2xl bg-emerald-500/15 border border-emerald-400/45 p-3.5 flex items-center justify-between gap-2 shadow-[0_0_28px_-6px_rgba(16,185,129,0.45)]"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
                            <Check className="w-4 h-4 stroke-[2.5]" />
                          </span>
                          <div>
                            <p className="text-xs font-bold text-white">
                              Thursday 2:30 PM Booked
                            </p>
                            <p className="text-[11px] mkt-mono text-emerald-300">
                              $95 CAD Deposit Paid · Synced
                            </p>
                          </div>
                        </div>
                        <CalendarCheck2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      </motion.div>
                    )}
                  </div>

                  {/* Bottom Step Navigation Indicator */}
                  <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between text-[11px] mkt-mono text-slate-500">
                    <span>SENT ESTIMATES → BOOKED JOBS</span>
                    <span className="text-sky-300">{beat.timer}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
