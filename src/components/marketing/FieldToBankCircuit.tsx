'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Banknote, CalendarCheck2, Cpu, PhoneCall } from 'lucide-react';

const CIRCUIT_NODES = [
  {
    id: 'signal',
    num: '01',
    title: 'Job Site / Phone',
    metric: '0:00s CAPTURE',
    spec: 'Missed call, text, or photo hits your existing business number — spam screened automatically.',
    icon: PhoneCall,
    color: '#00E5FF',
  },
  {
    id: 'core',
    num: '02',
    title: 'AI Core',
    metric: '3.8s REPLY',
    spec: 'Qualifies scope from text or photo, reads your real price sheet, and drafts Good/Better/Best options.',
    icon: Cpu,
    color: '#7C3AED',
  },
  {
    id: 'dispatch',
    num: '03',
    title: 'Dispatch & Portal',
    metric: '2-WAY SYNC',
    spec: 'Checks Google Calendar travel buffers, opens a zero-login portal, and confirms the slot.',
    icon: CalendarCheck2,
    color: '#38BDF8',
  },
  {
    id: 'payout',
    num: '04',
    title: 'Instant Payout',
    metric: 'DEPOSIT LOCKED',
    spec: 'Collects 25% deposits before you roll the truck and triggers 5-star review routing after completion.',
    icon: Banknote,
    color: '#10B981',
  },
] as const;

export function FieldToBankCircuit() {
  const [activeId, setActiveId] = useState<(typeof CIRCUIT_NODES)[number]['id']>('core');
  const activeNode = CIRCUIT_NODES.find((n) => n.id === activeId) || CIRCUIT_NODES[0];

  return (
    <section
      id="circuit"
      className="relative scroll-mt-24 py-20 sm:py-28 px-4 sm:px-6 max-w-6xl mx-auto border-t border-white/[0.06]"
    >
      <div className="text-center max-w-2xl mx-auto mb-12">
        <span className="mkt-mono text-[11px] uppercase tracking-[0.16em] text-[#00E5FF]">
          {'// Field-to-Bank Circuit'}
        </span>
        <h2 className="mt-3 mkt-display text-3xl sm:text-5xl font-bold tracking-[-0.04em] mkt-metallic-text leading-[1.06]">
          One continuous signal. Zero dropped jobs.
        </h2>
      </div>

      {/* Orthogonal Circuit Container */}
      <div className="relative rounded-2xl bg-[#0A0B10] border border-white/[0.08] p-6 sm:p-10 overflow-hidden">
        {/* Desktop Horizontal Glowing Circuit SVG */}
        <svg
          viewBox="0 0 1000 80"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="hidden md:block pointer-events-none absolute inset-x-8 top-[66px] h-14 w-[calc(100%-4rem)]"
        >
          <defs>
            <linearGradient id="circuit-beam-horiz" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#00E5FF" />
              <stop offset="38%" stopColor="#7C3AED" />
              <stop offset="70%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
          <path
            d="M 40 40 H 960"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="2"
          />
          <path
            d="M 40 40 H 960"
            fill="none"
            stroke="url(#circuit-beam-horiz)"
            strokeWidth="2.5"
            strokeDasharray="24 24"
            className="mkt-beam-flow"
          />
        </svg>

        {/* Mobile Vertical Glowing Circuit Line */}
        <div
          aria-hidden="true"
          className="md:hidden absolute left-[2.65rem] top-12 bottom-12 w-[2px] bg-gradient-to-b from-[#00E5FF] via-[#7C3AED] to-[#10B981] opacity-40"
        />

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-4 gap-5">
          {CIRCUIT_NODES.map((node) => {
            const active = activeId === node.id;
            const Icon = node.icon;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setActiveId(node.id)}
                className={`rounded-2xl p-4 sm:p-5 border text-left transition-all cursor-pointer flex md:flex-col items-start gap-3.5 ${
                  active
                    ? 'bg-[#0E111A] border-white/25 shadow-[0_16px_44px_-18px_rgba(0,229,255,0.35)]'
                    : 'bg-[#06070B] border-white/[0.07] hover:border-white/[0.18]'
                }`}
              >
                <span
                  className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 transition-transform"
                  style={{
                    backgroundColor: active ? `${node.color}20` : '#0A0B10',
                    borderColor: active ? node.color : 'rgba(255,255,255,0.1)',
                    color: node.color,
                    boxShadow: active ? `0 0 22px -6px ${node.color}` : 'none',
                  }}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <span className="mkt-mono text-[10px] uppercase tracking-widest text-slate-500">
                    {node.num} · {node.metric}
                  </span>
                  <h3 className="mkt-display text-base font-bold text-white mt-0.5">
                    {node.title}
                  </h3>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Node Hardware Detail Readout */}
        <motion.div
          key={activeNode.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="mt-8 pt-6 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1 max-w-2xl">
            <p className="mkt-mono text-[10px] uppercase tracking-widest" style={{ color: activeNode.color }}>
              ACTIVE NODE · {activeNode.title}
            </p>
            <p className="text-sm text-slate-300 leading-relaxed">
              {activeNode.spec}
            </p>
          </div>
          <span className="mkt-mono text-xs px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-slate-200 shrink-0 self-start sm:self-auto">
            {activeNode.metric}
          </span>
        </motion.div>
      </div>
    </section>
  );
}
