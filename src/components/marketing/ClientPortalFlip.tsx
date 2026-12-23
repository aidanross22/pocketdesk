'use client';

import React, { useRef, useState } from 'react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import {
  CalendarCheck2,
  Check,
  CreditCard,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

const PORTAL_TIERS = [
  {
    id: 'good',
    name: 'Good · Express Reset',
    price: 240,
    deposit: 60,
    detail: 'Exterior wash, interior vacuum, glass & dash wipe.',
  },
  {
    id: 'better',
    name: 'Better · Full Protection',
    price: 380,
    deposit: 95,
    badge: 'Most Chosen',
    detail: 'Steam sanitize, stain extraction, 6-month polymer sealant.',
  },
  {
    id: 'best',
    name: 'Best · Showroom Ceramic',
    price: 590,
    deposit: 148,
    detail: 'Single-stage gloss polish + 2-year hydrophobic ceramic shield.',
  },
] as const;

export function ClientPortalFlip() {
  const sectionRef = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();
  const [selectedTierId, setSelectedTierId] = useState<'good' | 'better' | 'best'>('better');
  const [paidDeposit, setPaidDeposit] = useState(false);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });

  // Dramatic full-bleed dark -> Warm Alabaster (#F8FAFC) -> dark transition
  const backgroundColor = useTransform(
    scrollYProgress,
    [0, 0.18, 0.82, 1],
    ['#06070A', '#F8FAFC', '#F8FAFC', '#06070A']
  );

  const headingColor = useTransform(
    scrollYProgress,
    [0, 0.18, 0.82, 1],
    ['#F8FAFC', '#0F172A', '#0F172A', '#F8FAFC']
  );

  const bodyColor = useTransform(
    scrollYProgress,
    [0, 0.18, 0.82, 1],
    ['#CBD5E1', '#475569', '#475569', '#CBD5E1']
  );

  const chosenTier =
    PORTAL_TIERS.find((t) => t.id === selectedTierId) ?? PORTAL_TIERS[1];

  return (
    <motion.section
      ref={sectionRef}
      id="portal"
      style={
        prefersReduced
          ? { backgroundColor: '#F8FAFC', color: '#0F172A' }
          : { backgroundColor }
      }
      className="relative py-24 sm:py-32 px-4 sm:px-6 transition-colors"
    >
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Copy */}
        <div className="lg:col-span-5 space-y-5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-600/30 text-[11px] mkt-mono uppercase tracking-wider text-emerald-700 font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            Zero-Login Client Portal
          </span>

          <motion.h2
            style={prefersReduced ? { color: '#0F172A' } : { color: headingColor }}
            className="mkt-display text-3xl sm:text-5xl font-bold leading-tight"
          >
            What your customer sees on their phone.
          </motion.h2>

          <motion.p
            style={prefersReduced ? { color: '#475569' } : { color: bodyColor }}
            className="text-sm sm:text-base leading-relaxed"
          >
            No passwords to remember, no PDF attachments to squint at. Every homeowner gets a clean magic link showing your live On-My-Way ETA, 3-tier options, and 2-tap deposit checkout.
          </motion.p>

          <div className="space-y-3 pt-2">
            {[
              'Good / Better / Best options lift average job tickets by 22%',
              'Homeowner e-signs and pays deposit before you load the truck',
              'Before & after gallery + instant 5-Star Review link in one spot',
            ].map((bullet) => (
              <div
                key={bullet}
                className="rounded-2xl bg-white border border-slate-200 px-4 py-3 flex items-start gap-2.5 shadow-sm"
              >
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="text-xs sm:text-sm font-medium text-slate-800">
                  {bullet}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Floating Bright-Mode Client Portal Mockup */}
        <div className="lg:col-span-7">
          <div className="rounded-[28px] bg-white border border-slate-200/90 shadow-[0_32px_90px_-28px_rgba(15,23,42,0.22)] p-5 sm:p-7 text-slate-900">
            {/* Portal Header + Live On My Way Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <p className="text-[11px] mkt-mono uppercase tracking-wider text-slate-500">
                  Summit Mobile Detailing · /portal/vance-842
                </p>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
                  Estimate #PD-2041 for Jordan Vance
                </h3>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                On My Way · 14 mins
              </span>
            </div>

            {/* Interactive Good / Better / Best Cards */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PORTAL_TIERS.map((tier) => {
                const active = selectedTierId === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      setSelectedTierId(tier.id);
                      setPaidDeposit(false);
                    }}
                    className={`rounded-2xl p-4 border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      active
                        ? 'bg-sky-50/70 border-blue-600 ring-2 ring-blue-600/20 shadow-sm'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-slate-900">
                          {tier.name.split('·')[0].trim()}
                        </span>
                        {'badge' in tier && tier.badge && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-600 text-white">
                            Popular
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-2xl font-bold mkt-mono text-slate-900">
                        ${tier.price}
                      </p>
                      <p className="mt-1.5 text-[11px] text-slate-600 leading-relaxed">
                        {tier.detail}
                      </p>
                    </div>
                    <p className="mt-3 pt-2 border-t border-slate-200 text-[10px] mkt-mono text-slate-500">
                      ${tier.deposit} CAD deposit today
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Apple-Inspired Deposit Sheet UI Preview */}
            <div className="mt-5 rounded-2xl bg-slate-950 text-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <div>
                <p className="text-[11px] mkt-mono text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3 h-3 text-sky-400" />
                  1420 Kensington Rd NW · Thu 2:30 PM
                </p>
                <p className="text-sm font-semibold mt-1">
                  {chosenTier.name} —{' '}
                  <span className="mkt-mono text-emerald-400">
                    ${chosenTier.deposit} CAD sample deposit
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setPaidDeposit((v) => !v)}
                className={`px-5 py-3 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 ${
                  paidDeposit
                    ? 'bg-emerald-500 text-slate-950 shadow-[0_8px_24px_-6px_rgba(16,185,129,0.55)]'
                    : 'bg-white text-slate-950 hover:bg-slate-100 shadow-[0_8px_24px_-6px_rgba(255,255,255,0.25)]'
                }`}
              >
                {paidDeposit ? (
                  <>
                    <CalendarCheck2 className="w-4 h-4" />
                    Preview Confirmed · Slot Locked
                  </>
                ) : (
                  <>
                    <CreditCard className="w-4 h-4" />
                    Preview Deposit Sheet · ${chosenTier.deposit}
                  </>
                )}
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Interactive UI preview · Zero login required for your clients
              </span>
              <span className="mkt-mono">CAD</span>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
