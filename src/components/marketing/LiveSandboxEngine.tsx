'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CalendarCheck2,
  CloudRain,
  Cpu,
  CreditCard,
  MessageSquare,
  PhoneMissed,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { trackEvent } from '@/components/telemetry/TelemetryBeacon';

export type SandboxScenarioId = 'roof' | 'storm' | 'quote';

interface SandboxStep {
  ms: string;
  sender: 'signal' | 'ai' | 'customer' | 'system';
  text: string;
  tag: string;
}

const SCENARIOS: {
  id: SandboxScenarioId;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  outputs: string[];
  steps: SandboxStep[];
}[] = [
  {
    id: 'roof',
    title: 'Missed Call While on a Roof',
    subtitle: 'Incoming call hits voicemail while hands are full — AI rescues it in 3.8s.',
    icon: PhoneMissed,
    accent: '#00E5FF',
    outputs: ['Customer SMS Sent', 'Calendar Hold Created', 'Deposit Link Ready'],
    steps: [
      { ms: '00:00.0', sender: 'signal', text: 'Incoming call from (403) 555-0842 — Unanswered on job site.', tag: 'SIGNAL' },
      { ms: '00:03.8', sender: 'ai', text: 'Hey! Sorry I missed your call — up on a roof finishing a job. What can I quote for you today?', tag: 'AUTO SMS' },
      { ms: '00:21.4', sender: 'customer', text: 'Need soffit & gutter flush on a 2-story home in NW Calgary.', tag: 'REPLY' },
      { ms: '00:24.1', sender: 'system', text: 'Checked Google Calendar · Sent $540 estimate + Thu 10:00 AM deposit link ($135).', tag: 'LOCKED' },
    ],
  },
  {
    id: 'storm',
    title: 'Sudden Storm — Reschedule 6 Jobs',
    subtitle: 'Rainout detected on radar — notifies 6 outdoor customers with open dry slots.',
    icon: CloudRain,
    accent: '#7C3AED',
    outputs: ['6 SMS Sent Simultaneously', 'Calendar Updated 2-Way', '0 Cancellations'],
    steps: [
      { ms: '00:00.0', sender: 'signal', text: 'Environment Canada cell detected: Heavy rain arriving 1:30 PM.', tag: 'WEATHER' },
      { ms: '00:01.2', sender: 'ai', text: 'Identified 6 outdoor jobs affected today. Scanning next 72h dry windows...', tag: 'AI CORE' },
      { ms: '00:04.5', sender: 'ai', text: 'Heads up! Rain rolls in at 1:30 PM — tap 1 to move to Friday AM or 2 for Saturday 9 AM.', tag: '6× SMS' },
      { ms: '00:18.9', sender: 'system', text: '6/6 customers confirmed new slots. Google Calendar & deposits migrated cleanly.', tag: 'SYNCED' },
    ],
  },
  {
    id: 'quote',
    title: 'New Job Request via Text',
    subtitle: 'Homeowner texts a photo — Vision AI scopes options and triggers instant booking.',
    icon: MessageSquare,
    accent: '#10B981',
    outputs: ['Photo Scoped', '3-Tier Quote Sent', 'Deposit Link Fired'],
    steps: [
      { ms: '00:00.0', sender: 'customer', text: 'Hi! Here is a photo of our back deck — can you quote soft-wash + seal?', tag: 'MMS PHOTO' },
      { ms: '00:01.9', sender: 'ai', text: 'Detected ~380 sq ft cedar deck with light weathering. Matched your deck rate sheet.', tag: 'VISION AI' },
      { ms: '00:04.2', sender: 'ai', text: 'Good: $360 Wash · Better: $640 Wash+Seal · Best: $890 Restore. Tap to pick & reserve!', tag: 'QUOTE SENT' },
      { ms: '00:14.7', sender: 'system', text: 'Customer selected Better ($640) · $160 deposit received · Booked Jobs updated.', tag: 'BOOKED' },
    ],
  },
];

interface LiveSandboxEngineProps {
  externalScenario: SandboxScenarioId | null;
  externalTriggerNonce: number;
}

export function LiveSandboxEngine({
  externalScenario,
  externalTriggerNonce,
}: LiveSandboxEngineProps) {
  const prefersReduced = useReducedMotion();
  const [activeId, setActiveId] = useState<SandboxScenarioId>('roof');
  const [visibleCount, setVisibleCount] = useState(4);
  const timersRef = useRef<number[]>([]);

  const scenario = SCENARIOS.find((s) => s.id === activeId) || SCENARIOS[0];

  const runSequence = (id: SandboxScenarioId) => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    setActiveId(id);
    trackEvent('sandbox_triggered', { scenario: id });

    if (prefersReduced) {
      setVisibleCount(4);
      return;
    }

    setVisibleCount(1);
    [520, 1180, 1880].forEach((delay, idx) => {
      const tid = window.setTimeout(() => setVisibleCount(idx + 2), delay);
      timersRef.current.push(tid);
    });
  };

  useEffect(() => {
    if (!externalScenario || externalTriggerNonce <= 0) return;
    const kick = window.setTimeout(() => {
      runSequence(externalScenario);
    }, 0);
    return () => window.clearTimeout(kick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalScenario, externalTriggerNonce]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const beamActive = visibleCount >= 2;
  const outputsActive = visibleCount >= 4;

  return (
    <section
      id="sandbox"
      className="relative scroll-mt-24 py-20 sm:py-28 px-4 sm:px-6 max-w-6xl mx-auto border-t border-white/[0.06]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div className="max-w-2xl">
          <span className="mkt-mono text-[11px] uppercase tracking-[0.16em] text-[#00E5FF]">
            {'// Zero-Login Simulator'}
          </span>
          <h2 className="mt-3 mkt-display text-3xl sm:text-5xl font-bold tracking-[-0.04em] mkt-metallic-text leading-[1.06]">
            Test the Engine. No Login Required.
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-400">
            Fire a real-world trade scenario below and watch the AI Core route SMS replies, calendar holds, and deposits in real time.
          </p>
        </div>
        <button
          type="button"
          onClick={() => runSequence(activeId)}
          className="self-start md:self-auto px-4 py-2 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] text-xs mkt-mono text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#00E5FF]" />
          Replay Sequence
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Panel: 3 Scenario Triggers */}
        <div className="lg:col-span-4 flex flex-col gap-3">
          {SCENARIOS.map((item, idx) => {
            const active = activeId === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => runSequence(item.id)}
                className={`flex-1 rounded-2xl p-4 sm:p-5 border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  active
                    ? 'bg-[#0C1018] border-[#00E5FF]/55 shadow-[0_0_0_1px_rgba(0,229,255,0.2),inset_0_1px_0_rgba(255,255,255,0.1)]'
                    : 'bg-[#0A0B10] border-white/[0.07] hover:border-white/[0.16]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: active ? `${item.accent}1F` : 'rgba(255,255,255,0.03)',
                      borderColor: active ? `${item.accent}66` : 'rgba(255,255,255,0.08)',
                      color: active ? item.accent : '#94A3B8',
                    }}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span className="mkt-mono text-[10px] text-slate-500">
                    0{idx + 1}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{item.title}</p>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Panel: Animated Data Beams + Live Execution Feed */}
        <div className="lg:col-span-8 rounded-2xl bg-[#0A0B10] border border-white/[0.09] overflow-hidden flex flex-col">
          {/* SVG Signal Execution Beam Visualizer */}
          <div className="p-4 sm:p-5 bg-[#050609] border-b border-white/[0.07]">
            <div className="grid grid-cols-3 items-center gap-2 sm:gap-4 relative">
              {/* Node 1: Incoming Signal */}
              <div className="relative z-10 rounded-xl bg-[#0A0B10] border border-white/[0.1] px-3 py-2.5 text-center">
                <p className="mkt-mono text-[9px] uppercase text-slate-500">Input</p>
                <p className="text-[11px] sm:text-xs font-semibold text-white mt-0.5 truncate">
                  Incoming Signal
                </p>
              </div>

              {/* Node 2: AI Core */}
              <div
                className={`relative z-10 rounded-xl px-3 py-2.5 text-center border transition-colors ${
                  beamActive
                    ? 'bg-[#00E5FF]/12 border-[#00E5FF]/55 shadow-[0_0_24px_-6px_rgba(0,229,255,0.55)]'
                    : 'bg-[#0A0B10] border-white/[0.1]'
                }`}
              >
                <p className="mkt-mono text-[9px] uppercase text-[#00E5FF] inline-flex items-center gap-1 justify-center">
                  <Cpu className="w-2.5 h-2.5" />
                  Core
                </p>
                <p className="text-[11px] sm:text-xs font-semibold text-white mt-0.5 truncate">
                  Pocket Desk AI
                </p>
              </div>

              {/* Node 3: Outputs */}
              <div
                className={`relative z-10 rounded-xl px-3 py-2.5 text-center border transition-colors ${
                  outputsActive
                    ? 'bg-[#10B981]/12 border-[#10B981]/50 shadow-[0_0_24px_-6px_rgba(16,185,129,0.5)]'
                    : 'bg-[#0A0B10] border-white/[0.1]'
                }`}
              >
                <p className="mkt-mono text-[9px] uppercase text-[#10B981]">Action</p>
                <p className="text-[11px] sm:text-xs font-semibold text-white mt-0.5 truncate">
                  SMS + Cal + Pay
                </p>
              </div>

              {/* Animated SVG Beam Line Spanning Across */}
              <svg
                viewBox="0 0 600 10"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 w-full h-2.5"
              >
                <defs>
                  <linearGradient id="sandbox-beam-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#00E5FF" />
                    <stop offset="55%" stopColor="#7C3AED" />
                    <stop offset="100%" stopColor="#10B981" />
                  </linearGradient>
                </defs>
                <line x1="0" y1="5" x2="600" y2="5" stroke="rgba(255,255,255,0.08)" strokeWidth="2" />
                <line
                  x1="0"
                  y1="5"
                  x2="600"
                  y2="5"
                  stroke="url(#sandbox-beam-grad)"
                  strokeWidth="2.5"
                  strokeDasharray="16 16"
                  className={beamActive ? 'mkt-beam-flow' : ''}
                  opacity={beamActive ? 1 : 0.2}
                />
              </svg>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {scenario.outputs.map((out) => (
                <span
                  key={out}
                  className={`mkt-mono text-[10px] px-2.5 py-0.5 rounded-full border transition-colors ${
                    outputsActive
                      ? 'bg-[#10B981]/12 border-[#10B981]/35 text-[#10B981]'
                      : 'bg-white/[0.03] border-white/[0.07] text-slate-500'
                  }`}
                >
                  {outputsActive ? '✓ ' : '· '}
                  {out}
                </span>
              ))}
            </div>
          </div>

          {/* Live Execution Chat Log */}
          <div className="p-4 sm:p-5 space-y-3 flex-1 bg-[#08090E]">
            <AnimatePresence initial={false}>
              {scenario.steps.slice(0, visibleCount).map((step, i) => {
                const isAi = step.sender === 'ai';
                const isCustomer = step.sender === 'customer';
                const isSys = step.sender === 'system';
                return (
                  <motion.div
                    key={`${activeId}-${i}`}
                    initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    className={`rounded-xl p-3.5 border flex flex-col gap-1.5 ${
                      isSys
                        ? 'bg-[#10B981]/[0.08] border-[#10B981]/30'
                        : isAi
                        ? 'bg-[#00E5FF]/[0.07] border-[#00E5FF]/25'
                        : isCustomer
                        ? 'bg-white/[0.03] border-white/[0.09]'
                        : 'bg-[#7C3AED]/[0.08] border-[#7C3AED]/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mkt-mono text-[10px]">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold uppercase ${
                          isSys
                            ? 'text-[#10B981]'
                            : isAi
                            ? 'text-[#00E5FF]'
                            : isCustomer
                            ? 'text-slate-300'
                            : 'text-[#C4B5FD]'
                        }`}
                      >
                        {isSys ? (
                          <CalendarCheck2 className="w-3 h-3" />
                        ) : isAi ? (
                          <Sparkles className="w-3 h-3" />
                        ) : (
                          <CreditCard className="w-3 h-3 opacity-70" />
                        )}
                        {step.tag}
                      </span>
                      <span className="text-slate-500">+{step.ms}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {step.text}
                    </p>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
