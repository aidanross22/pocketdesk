'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  PhoneMissed,
  Sparkles,
  CheckCircle2,
  CalendarCheck2,
  MessageSquare,
} from 'lucide-react';

interface Chapter {
  time: string;
  title: string;
  subtitle: string;
  badge: string;
  badgeColor: string;
  phoneStatus: string;
  messages: {
    id: string;
    sender: 'system' | 'ai' | 'inbound';
    text: string;
  }[];
  typing?: boolean;
}

const CHAPTERS: Chapter[] = [
  {
    time: '0:00',
    title: 'Missed Call While Hands Are Full',
    subtitle:
      'You are under a sink, inside a Porsche interior, or up on a roof. A homeowner calls and hangs up instead of leaving a voicemail.',
    badge: 'Missed Call Detected',
    badgeColor: 'text-red-300 bg-red-500/15 border-red-500/30',
    phoneStatus: 'Incoming call missed · Triggering rescue',
    messages: [
      {
        id: 'c1-1',
        sender: 'system',
        text: 'Missed Call from +1 (403) 555-0419 — Auto-rescue fired',
      },
    ],
  },
  {
    time: '0:04',
    title: 'Instant AI Text-Back in 4 Seconds',
    subtitle:
      'Before they tap the next Google result, Pocket Desk sends a friendly, human-sounding text loaded with your exact trade and tone.',
    badge: 'Sent in 4.1s',
    badgeColor: 'text-violet-300 bg-violet-500/15 border-violet-500/30',
    phoneStatus: 'Pocket Desk AI · Auto-reply delivered',
    typing: true,
    messages: [
      {
        id: 'c2-1',
        sender: 'system',
        text: 'Missed Call from +1 (403) 555-0419 — Auto-rescue fired',
      },
      {
        id: 'c2-2',
        sender: 'ai',
        text: 'Hey! Sorry we missed your call at Apex Mobile Detailing — our crew has the pressure washer running. What vehicle & package are you looking for?',
      },
    ],
  },
  {
    time: '0:18',
    title: 'Job Qualified Over Text Automatically',
    subtitle:
      'The customer replies with their vehicle/scope. Pocket Desk AI quotes your real price range and offers your next open calendar window.',
    badge: 'Job Qualified · $890',
    badgeColor: 'text-amber-300 bg-amber-500/15 border-amber-500/30',
    phoneStatus: 'Estimated Value: $890 · Ceramic Coating',
    messages: [
      {
        id: 'c3-1',
        sender: 'ai',
        text: 'Hey! Sorry we missed your call at Apex Mobile Detailing — what vehicle & package are you looking for?',
      },
      {
        id: 'c3-2',
        sender: 'inbound',
        text: '2024 Porsche Macan — looking for a 3-Year Ceramic Coating in my driveway Thursday.',
      },
      {
        id: 'c3-3',
        sender: 'ai',
        text: 'Our 3-Year Ceramic Coating runs $750–$1,150 ($890 for a Macan). We have Thursday at 9:30 AM open — want me to lock it in?',
      },
    ],
  },
  {
    time: '0:29',
    title: 'Booked Job + Deposit Locked In',
    subtitle:
      'One tap confirms the slot on your calendar, sends a 2-hour arrival reminder, and logs +$890 to your Gained Revenue counter.',
    badge: 'Booked Job +$890',
    badgeColor: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
    phoneStatus: 'Confirmed Thu 9:30 AM · $150 Deposit Paid',
    messages: [
      {
        id: 'c4-1',
        sender: 'inbound',
        text: 'Yes, Thursday 9:30 AM works! Just paid the deposit.',
      },
      {
        id: 'c4-2',
        sender: 'system',
        text: 'Appointment Confirmed: Thu 9:30 AM · +$890 Booked Job',
      },
      {
        id: 'c4-3',
        sender: 'ai',
        text: 'Locked in! See you Thursday at 9:30 AM — we will text 2 hours before our van rolls up.',
      },
    ],
  },
];

export function ScrollytellingRescue() {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = CHAPTERS[activeIndex];

  return (
    <section
      id="how-it-works"
      className="relative py-24 md:py-32 px-4 sm:px-6 max-w-6xl mx-auto"
    >
      <div className="mb-12 md:mb-16 max-w-2xl">
        <span className="inline-flex items-center gap-2 text-xs font-mono-num uppercase tracking-widest text-violet-300 bg-violet-500/10 border border-violet-500/25 px-3 py-1 rounded-full">
          <Sparkles className="w-3.5 h-3.5" />
          The 30-Second Job Rescue
        </span>
        <h2 className="mt-4 font-display text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-slate-50">
          From missed ring to booked job before you finish rinsing.
        </h2>
        <p className="mt-3 text-slate-400 text-base sm:text-lg">
          Scroll or tap each moment to watch how Pocket Desk rescues revenue while
          you work.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* Left column: Scroll-triggered chapters */}
        <div className="lg:col-span-6 space-y-6">
          {CHAPTERS.map((ch, idx) => {
            const isActive = idx === activeIndex;
            return (
              <motion.div
                key={ch.time}
                onViewportEnter={() => setActiveIndex(idx)}
                viewport={{ amount: 0.55 }}
                onClick={() => setActiveIndex(idx)}
                className={`cursor-pointer rounded-2xl p-6 transition-all duration-300 border ${
                  isActive
                    ? 'bg-white/[0.05] border-violet-500/40 shadow-[0_0_40px_-15px_rgba(124,58,237,0.45)]'
                    : 'bg-white/[0.02] border-white/10 opacity-65 hover:opacity-90'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-3">
                  <span className="font-mono-num text-xs font-semibold px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-slate-200">
                    {ch.time}
                  </span>
                  <span
                    className={`text-xs font-medium px-2.5 py-1 rounded-full border ${ch.badgeColor}`}
                  >
                    {ch.badge}
                  </span>
                </div>
                <h3 className="font-display text-xl font-semibold text-slate-50">
                  {ch.title}
                </h3>
                <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                  {ch.subtitle}
                </p>
              </motion.div>
            );
          })}
        </div>

        {/* Right column: Sticky phone preview */}
        <div className="lg:col-span-6 lg:sticky lg:top-28">
          <div className="mx-auto max-w-[360px] rounded-[2.25rem] bg-[#11131D] border border-white/15 p-3 shadow-[0_30px_90px_-20px_rgba(124,58,237,0.35)]">
            <div className="rounded-[1.75rem] bg-[#07080D] border border-white/10 overflow-hidden">
              {/* Notch + Status bar */}
              <div className="px-5 pt-3 pb-2.5 border-b border-white/10 bg-white/[0.02] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      activeIndex === 0
                        ? 'bg-red-500 animate-pulse'
                        : activeIndex === 3
                        ? 'bg-emerald-400'
                        : 'bg-violet-400 animate-pulse'
                    }`}
                  />
                  <span className="text-xs font-medium text-slate-200">
                    Pocket Desk Rescue
                  </span>
                </div>
                <span className="font-mono-num text-[11px] text-slate-400">
                  {current.time}
                </span>
              </div>

              {/* Status pill */}
              <div className="px-4 py-2.5 bg-white/[0.02] border-b border-white/5 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 truncate">
                  {current.phoneStatus}
                </span>
                {activeIndex === 0 && (
                  <PhoneMissed className="w-3.5 h-3.5 text-red-400 shrink-0" />
                )}
                {activeIndex === 1 && (
                  <MessageSquare className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                )}
                {activeIndex === 2 && (
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                )}
                {activeIndex === 3 && (
                  <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                )}
              </div>

              {/* Animated message stream */}
              <div className="p-4 min-h-[330px] flex flex-col justify-end gap-3">
                <AnimatePresence mode="popLayout">
                  {current.messages.map((m) => {
                    if (m.sender === 'system') {
                      return (
                        <motion.div
                          key={m.id}
                          initial={{ opacity: 0, y: 10, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -8 }}
                          className={`text-[11px] font-medium px-3 py-2 rounded-xl border flex items-center gap-2 ${
                            activeIndex === 3
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                              : 'bg-red-500/10 border-red-500/30 text-red-300'
                          }`}
                        >
                          {activeIndex === 3 ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <PhoneMissed className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{m.text}</span>
                        </motion.div>
                      );
                    }

                    const isAI = m.sender === 'ai';
                    return (
                      <motion.div
                        key={m.id}
                        initial={{ opacity: 0, y: 12, scale: 0.96 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                          isAI
                            ? 'self-end bg-violet-600/25 border border-violet-400/35 text-slate-100'
                            : 'self-start bg-white/[0.06] border border-white/10 text-slate-200'
                        }`}
                      >
                        {isAI && (
                          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-violet-300 mb-1">
                            <Sparkles className="w-2.5 h-2.5" />
                            Pocket Desk AI
                          </div>
                        )}
                        {m.text}
                      </motion.div>
                    );
                  })}

                  {current.typing && (
                    <motion.div
                      key="typing-indicator"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="self-start px-3 py-2 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center gap-1"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
