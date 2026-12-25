'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, useSpring, useTransform } from 'motion/react';
import { ArrowRight, Calculator } from 'lucide-react';

function AnimatedCadCounter({ value }: { value: number }) {
  const spring = useSpring(value, { stiffness: 140, damping: 22 });
  const rounded = useTransform(spring, (latest) =>
    Math.round(latest).toLocaleString('en-CA')
  );
  const [display, setDisplay] = useState(() => value.toLocaleString('en-CA'));

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  useEffect(() => {
    return rounded.on('change', (v) => setDisplay(v));
  }, [rounded]);

  return <span>${display}</span>;
}

export function LostRevenueCalculator() {
  const [missedPerWeek, setMissedPerWeek] = useState(6);
  const [avgJobValue, setAvgJobValue] = useState(850);

  // Conservative 35% rescued conversion x 4.33 weeks/month
  const recoveredMonthly = Math.round(missedPerWeek * 4.33 * 0.35 * avgJobValue);
  const recoveredAnnual = recoveredMonthly * 12;
  const roiMultiple = (recoveredMonthly / 449).toFixed(1);

  return (
    <section
      id="calculator"
      className="scroll-mt-24 py-20 sm:py-28 px-4 sm:px-6 border-t border-white/[0.06]"
    >
      <div className="max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#10B981]/10 border border-[#10B981]/25 text-[10px] mkt-mono uppercase tracking-[0.14em] text-[#10B981]">
            <Calculator className="w-3.5 h-3.5" />
            Trade ROI Telemetry · CAD
          </span>
          <h2 className="mt-4 mkt-display text-3xl sm:text-5xl font-bold tracking-[-0.04em] mkt-metallic-text leading-[1.06]">
            See what missed calls actually cost you.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-400">
            Conservative 35% rescued caller booking rate modeled across a busy week.
          </p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="mt-10 mkt-carbon-panel rounded-2xl p-6 sm:p-9 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          {/* Sliders */}
          <div className="lg:col-span-6 space-y-7">
            <div>
              <div className="flex items-center justify-between text-sm mb-3">
                <label
                  htmlFor="missed-calls-slider"
                  className="font-medium text-slate-200"
                >
                  Missed calls per week
                </label>
                <span className="mkt-mono text-lg font-bold text-[#00E5FF]">
                  {missedPerWeek} calls
                </span>
              </div>
              <input
                id="missed-calls-slider"
                type="range"
                min={1}
                max={25}
                step={1}
                value={missedPerWeek}
                onChange={(e) => setMissedPerWeek(Number(e.target.value))}
                className="mkt-range"
              />
              <div className="mt-1.5 flex justify-between text-[11px] mkt-mono text-slate-500">
                <span>1/wk</span>
                <span>12/wk</span>
                <span>25/wk</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-sm mb-3">
                <label
                  htmlFor="avg-job-slider"
                  className="font-medium text-slate-200"
                >
                  Average job ticket
                </label>
                <span className="mkt-mono text-lg font-bold text-[#10B981]">
                  ${avgJobValue.toLocaleString('en-CA')} CAD
                </span>
              </div>
              <input
                id="avg-job-slider"
                type="range"
                min={200}
                max={5000}
                step={50}
                value={avgJobValue}
                onChange={(e) => setAvgJobValue(Number(e.target.value))}
                className="mkt-range"
              />
              <div className="mt-1.5 flex justify-between text-[11px] mkt-mono text-slate-500">
                <span>$200</span>
                <span>$2,500</span>
                <span>$5,000</span>
              </div>
            </div>

            <div className="rounded-xl bg-[#050609] border border-white/[0.07] px-4 py-3 text-xs text-slate-400 leading-relaxed">
              Model:{' '}
              <span className="mkt-mono text-slate-200">
                {missedPerWeek} calls × 4.33 wks × 35% saved × ${avgJobValue}
              </span>
            </div>
          </div>

          {/* Rolling Counter Output */}
          <div className="lg:col-span-6 rounded-2xl bg-[#050609] border border-[#10B981]/30 p-6 sm:p-7 space-y-5">
            <div>
              <p className="text-[10px] mkt-mono uppercase tracking-[0.14em] text-[#10B981]">
                Recovered Monthly Revenue
              </p>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="mkt-mono text-4xl sm:text-5xl font-bold text-[#10B981]">
                  <AnimatedCadCounter value={recoveredMonthly} />
                </span>
                <span className="text-xs mkt-mono text-slate-400">CAD / mo</span>
              </div>
              <p className="mt-1.5 text-xs mkt-mono text-slate-400">
                ~<strong className="text-slate-200">${recoveredAnnual.toLocaleString('en-CA')} CAD/yr</strong> back in Booked Jobs
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/[0.07] text-xs">
              <div>
                <p className="text-slate-500 mkt-mono uppercase text-[10px]">Full OS Plan</p>
                <p className="font-semibold text-white mkt-mono mt-0.5">$449 CAD/mo</p>
              </div>
              <div>
                <p className="text-slate-500 mkt-mono uppercase text-[10px]">Estimated Return</p>
                <p className="font-bold text-[#00E5FF] mkt-mono mt-0.5">{roiMultiple}× ROI</p>
              </div>
            </div>

            <Link
              href="/book/pocket-desk"
              prefetch={false}
              className="mkt-primary-cta w-full py-3.5 px-5 rounded-xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              Recover ~${recoveredMonthly.toLocaleString('en-CA')}/mo
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
