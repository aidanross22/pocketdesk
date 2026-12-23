'use client';

import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Camera,
  CalendarCheck2,
  Check,
  ImagePlus,
  Monitor,
  Navigation,
  Star,
  Truck,
} from 'lucide-react';

type OperatingMode = 'truck' | 'desk';

export function ModeMorphShowcase() {
  const [mode, setMode] = useState<OperatingMode>('truck');
  const [etaMins, setEtaMins] = useState<10 | 15 | 20>(15);
  const [omwSent, setOmwSent] = useState(false);
  const prefersReduced = useReducedMotion();

  const isTruck = mode === 'truck';

  return (
    <section
      id="modes"
      className="py-20 sm:py-28 px-4 sm:px-6 border-t border-white/[0.06] bg-[#06070A]"
    >
      <div className="max-w-6xl mx-auto">
        {/* Header + Spring Mode Switcher */}
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-[11px] mkt-mono uppercase tracking-widest text-sky-300">
            Field Execution Meets Command Desk
          </span>
          <h2 className="mt-3 mkt-display text-3xl sm:text-5xl font-bold text-slate-50">
            Two Speeds. One Operating System.
          </h2>
          <p className="mt-4 text-sm sm:text-base text-slate-300">
            Swipe fast one-handed updates from the cab of your truck, or review every Booked Job and 5-Star Review from your desk at night.
          </p>

          <div
            role="tablist"
            aria-label="Pocket Desk view mode"
            className="mt-7 inline-flex items-center p-1.5 rounded-full bg-white/[0.04] border border-white/[0.09]"
          >
            {[
              { id: 'truck' as const, label: 'In the Truck', icon: Truck },
              { id: 'desk' as const, label: 'At the Desk', icon: Monitor },
            ].map(({ id, label, icon: Icon }) => {
              const active = mode === id;
              return (
                <button
                  key={id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setMode(id)}
                  className={`relative px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="activeModePill"
                      transition={
                        prefersReduced
                          ? { duration: 0.1 }
                          : { type: 'spring', stiffness: 360, damping: 30 }
                      }
                      className="mkt-cta-gradient absolute inset-0 rounded-full border border-sky-300/40"
                    />
                  )}
                  <Icon className="relative z-10 w-4 h-4" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Morphing Interface Shell */}
        <div className="mt-10 sm:mt-12 flex justify-center">
          <motion.div
            layout={!prefersReduced}
            transition={{ type: 'spring', stiffness: 280, damping: 30 }}
            className={`mkt-glass-surface rounded-[28px] p-4 sm:p-6 w-full transition-colors ${
              isTruck ? 'max-w-[440px]' : 'max-w-5xl'
            }`}
          >
            {/* Device Chrome Top Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-5 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                <span className="text-xs mkt-mono font-medium text-slate-200">
                  {isTruck
                    ? 'FIELD POCKET MODE · ONE-HANDED ACTIONS'
                    : 'DESK COMMAND MODE · BOOKED JOBS & TELEMETRY'}
                </span>
              </div>
              <span className="text-[11px] mkt-mono text-sky-300 px-2.5 py-0.5 rounded-full bg-sky-500/10 border border-sky-400/25">
                {isTruck ? '9:14 AM On-Site' : '7:30 PM Daily Recap'}
              </span>
            </div>

            {/* Cards Morph Physically Across Modes via layoutId */}
            <div
              className={`grid gap-3.5 ${
                isTruck ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-12'
              }`}
            >
              {/* Card 1: Live Dispatch / On My Way */}
              <motion.div
                layout={!prefersReduced}
                layoutId="mode-card-omw"
                className={`rounded-2xl bg-[#07090F] border border-white/[0.08] p-4 ${
                  isTruck ? '' : 'md:col-span-5 flex flex-col justify-between'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] mkt-mono uppercase tracking-wider text-sky-300">
                      {isTruck ? 'Next Stop · 1.8 km Away' : 'Booked Jobs Queue'}
                    </p>
                    <h3 className="mt-1 text-sm sm:text-base font-semibold text-white">
                      Jordan Vance · 3-Yr Ceramic
                    </h3>
                    <p className="text-xs text-slate-400">
                      1420 Kensington Rd NW · $890 CAD
                    </p>
                  </div>
                  <span className="mkt-mono text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                    $220 Paid
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {([10, 15, 20] as const).map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setEtaMins(mins);
                        setOmwSent(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] mkt-mono border cursor-pointer transition-colors ${
                        etaMins === mins
                          ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                          : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setOmwSent((v) => !v)}
                    className={`ml-auto px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      omwSent
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-blue-600 hover:bg-blue-500 text-white'
                    }`}
                  >
                    {omwSent ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        ETA ({etaMins}m) Texted
                      </>
                    ) : (
                      <>
                        <Navigation className="w-3.5 h-3.5" />
                        Tap On My Way
                      </>
                    )}
                  </button>
                </div>
              </motion.div>

              {/* Card 2: Photo-to-Quote / Sent Estimates */}
              <motion.div
                layout={!prefersReduced}
                layoutId="mode-card-photo"
                className={`rounded-2xl bg-[#07090F] border border-white/[0.08] p-4 ${
                  isTruck ? '' : 'md:col-span-4'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Camera className="w-4 h-4 text-sky-400" />
                    {isTruck ? 'Snap & Quote in Driveway' : 'Sent Estimates Today'}
                  </span>
                  <span className="mkt-mono text-xs text-emerald-300 font-semibold">
                    $2,640 CAD
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed">
                  3 New Job Requests scoped from customer photos with Good/Better/Best options ready to sign.
                </p>
                {!isTruck && (
                  <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] mkt-mono text-slate-300">
                    <span>Avg approval time</span>
                    <span className="text-sky-300">11 mins</span>
                  </div>
                )}
              </motion.div>

              {/* Card 3: Before/After Proof & 5-Star Reviews */}
              <motion.div
                layout={!prefersReduced}
                layoutId="mode-card-review"
                className={`rounded-2xl bg-[#07090F] border border-white/[0.08] p-4 ${
                  isTruck ? '' : 'md:col-span-3'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                    5-Star Reviews
                  </span>
                  <span className="mkt-mono text-xs text-amber-300">4.9 ★</span>
                </div>
                <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-300">
                  <ImagePlus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Before/after job photos + feedback shield active</span>
                </div>
              </motion.div>

              {/* Desk-Exclusive Expanded Dispatch Row */}
              {!isTruck && (
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="md:col-span-12 rounded-2xl bg-gradient-to-r from-emerald-500/[0.08] via-[#07090F] to-sky-500/[0.08] border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
                      <CalendarCheck2 className="w-5 h-5 text-emerald-400" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-white">
                        Missed Calls Turned Into Booked Jobs This Month
                      </p>
                      <p className="text-[11px] text-slate-400">
                        2-way synced with Google Calendar · Travel buffers enforced automatically
                      </p>
                    </div>
                  </div>
                  <div className="flex items-baseline gap-2 shrink-0">
                    <span className="text-2xl font-bold mkt-mono text-emerald-400">
                      +$6,840
                    </span>
                    <span className="text-xs mkt-mono text-slate-400">CAD</span>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
