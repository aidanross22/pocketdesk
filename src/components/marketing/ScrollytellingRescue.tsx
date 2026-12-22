'use client';

import React, { useRef, useState } from 'react';
import { motion, AnimatePresence, useInView, useReducedMotion } from 'motion/react';
import {
  PhoneMissed,
  Sparkles,
  CheckCircle2,
  CalendarCheck2,
  MessageSquare,
  MessageCircleHeart,
  ShieldCheck,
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
    badgeColor: 'text-sky-300 bg-sky-500/15 border-sky-500/30',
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

const PEACE_OF_MIND_BADGES = [
  {
    icon: MessageCircleHeart,
    title: 'Sounds 100% Human',
    description:
      'Uses your business name, your real service prices, and natural wording—never robotic scripts.',
    accent: 'text-sky-300 bg-sky-500/15 border-sky-400/30',
  },
  {
    icon: ShieldCheck,
    title: 'Blocks Spam & Robocalls',
    description:
      'Automatically filters toll-free and telemarketer numbers so you never waste texts on spam.',
    accent: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30',
  },
  {
    icon: CalendarCheck2,
    title: 'Never Double-Books You',
    description:
      'Checks your live Google Calendar and travel buffers before offering a single time slot.',
    accent: 'text-blue-300 bg-blue-500/15 border-blue-400/30',
  },
];

function PrecisionTimer({
  time,
  reduced,
}: {
  time: string;
  reduced: boolean;
}) {
  return (
    <span className="font-mono-num tabular-nums inline-flex items-center overflow-hidden h-5">
      {time.split('').map((char, idx) => (
        <span
          key={`${idx}-slot`}
          className="relative inline-flex justify-center overflow-hidden h-5"
          style={{ width: char === ':' ? '0.45ch' : '0.62em' }}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={`${idx}-${char}`}
              initial={reduced ? { opacity: 1 } : { y: '95%', opacity: 0 }}
              animate={{ y: '0%', opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { y: '-95%', opacity: 0 }}
              transition={
                reduced
                  ? { duration: 0.1 }
                  : { type: 'spring', stiffness: 420, damping: 32, mass: 0.7 }
              }
              className="inline-block leading-5"
            >
              {char}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

function SignalBeamConnector({
  idx,
  activeIndex,
  shouldAnimate,
}: {
  idx: number;
  activeIndex: number;
  shouldAnimate: boolean;
}) {
  const isPassed = activeIndex > idx;
  const isLeading = activeIndex === idx;
  const gradId = `rescue-beam-${idx}`;
  const pathD =
    idx % 2 === 0
      ? 'M 28 0 C 28 14, 92 14, 92 28'
      : 'M 92 0 C 92 14, 28 14, 28 28';

  return (
    <div
      aria-hidden="true"
      className="flex justify-center md:justify-start md:pl-10 -my-1 pointer-events-none"
    >
      <svg
        width="120"
        height="28"
        viewBox="0 0 120 28"
        fill="none"
        className="overflow-visible"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={isPassed ? '#38BDF8' : '#1E293B'} stopOpacity="0.2" />
            <stop
              offset="50%"
              stopColor={activeIndex === 3 && isPassed ? '#10B981' : '#38BDF8'}
              stopOpacity={isPassed || isLeading ? '1' : '0.35'}
            />
            <stop
              offset="100%"
              stopColor={idx === 2 && isPassed ? '#10B981' : '#38BDF8'}
              stopOpacity="0.2"
            />
          </linearGradient>
        </defs>
        <path
          d={pathD}
          stroke="rgba(148,163,184,0.16)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <motion.path
          d={pathD}
          stroke={`url(#${gradId})`}
          strokeWidth={isPassed ? '2' : '1.5'}
          strokeLinecap="round"
          strokeDasharray={shouldAnimate ? '18 76' : 'none'}
          initial={false}
          animate={
            shouldAnimate && (isPassed || isLeading)
              ? {
                  strokeDashoffset: [94, 0],
                  opacity: isPassed ? 0.95 : 0.72,
                }
              : {
                  strokeDashoffset: 0,
                  opacity: isPassed ? 0.7 : 0.18,
                }
          }
          transition={
            shouldAnimate && (isPassed || isLeading)
              ? {
                  strokeDashoffset: {
                    duration: isPassed ? 1.5 : 2.1,
                    repeat: Infinity,
                    ease: 'linear',
                  },
                  opacity: { duration: 0.3 },
                }
              : { duration: 0.3 }
          }
        />
      </svg>
    </div>
  );
}

export function ScrollytellingRescue() {
  const sectionRef = useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { amount: 0.08 });
  const prefersReduced = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const current = CHAPTERS[activeIndex];
  const shouldAnimate = isInView && !prefersReduced;

  const haloBackground =
    activeIndex === 0
      ? 'radial-gradient(circle at 50% 45%, rgba(239, 68, 68, 0.34), rgba(245, 158, 11, 0.22) 48%, transparent 74%)'
      : activeIndex === 3
      ? 'radial-gradient(circle at 50% 45%, rgba(16, 185, 129, 0.38), rgba(56, 189, 248, 0.12) 52%, transparent 76%)'
      : 'radial-gradient(circle at 50% 45%, rgba(56, 189, 248, 0.34), rgba(37, 99, 235, 0.24) 48%, transparent 75%)';

  return (
    <section
      ref={sectionRef}
      id="how-it-works"
      className="relative py-14 sm:py-20 md:py-32 px-4 sm:px-6 max-w-6xl mx-auto"
    >
      <div className="mb-8 md:mb-16 max-w-2xl">
        <span className="inline-flex items-center gap-2 text-xs font-mono-num uppercase tracking-widest text-sky-300 bg-sky-500/10 border border-sky-500/25 px-3 py-1 rounded-full">
          <Sparkles className="w-3.5 h-3.5" />
          The 30-Second Job Rescue
        </span>
        <h2 className="mt-4 font-display text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-slate-50">
          From missed ring to booked job before you finish rinsing.
        </h2>
        <p className="mt-3 text-slate-400 text-sm sm:text-lg">
          Scroll or tap each moment to watch how Pocket Desk rescues revenue while
          you work.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-start">
        {/* Left column: Scroll-triggered chapters linked by animated SVG signal beams */}
        <div className="lg:col-span-6">
          {CHAPTERS.map((ch, idx) => {
            const isActive = idx === activeIndex;
            const isLast = idx === CHAPTERS.length - 1;
            const activeBorder =
              idx === 0
                ? 'border-red-400/45 shadow-[0_0_40px_-16px_rgba(239,68,68,0.42)]'
                : idx === 3
                ? 'border-emerald-400/50 shadow-[0_0_42px_-16px_rgba(16,185,129,0.45)]'
                : 'border-sky-400/45 shadow-[0_0_40px_-15px_rgba(56,189,248,0.42)]';
            return (
              <React.Fragment key={ch.time}>
                <motion.div
                  onViewportEnter={() => setActiveIndex(idx)}
                  viewport={{ amount: 0.35 }}
                  onClick={() => setActiveIndex(idx)}
                  className={`cursor-pointer rounded-2xl p-4 sm:p-5 md:p-6 transition-all duration-300 border ${
                    isActive
                      ? `bg-white/[0.05] ${activeBorder}`
                      : 'bg-white/[0.02] border-white/10 opacity-75 hover:opacity-95'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 mb-2 md:mb-3">
                    <span className="font-mono-num tabular-nums text-xs font-semibold px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-slate-200">
                      {ch.time}
                    </span>
                    <span
                      className={`text-xs font-medium px-2.5 py-1 rounded-full border ${ch.badgeColor}`}
                    >
                      {ch.badge}
                    </span>
                  </div>
                  <h3 className="font-display text-lg md:text-xl font-semibold text-slate-50">
                    {ch.title}
                  </h3>
                  <p className="mt-1.5 md:mt-2 text-xs sm:text-sm text-slate-400 leading-relaxed">
                    {ch.subtitle}
                  </p>
                </motion.div>
                {!isLast && (
                  <SignalBeamConnector
                    idx={idx}
                    activeIndex={activeIndex}
                    shouldAnimate={shouldAnimate}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Right column: Sticky phone preview with reactive ambient state glow */}
        <div className="lg:col-span-6 lg:sticky lg:top-28">
          <div className="relative mx-auto max-w-[360px]">
            {/* Reactive State Halo behind sticky phone */}
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-6 sm:-inset-8 rounded-[3rem] blur-[55px] -z-10"
              initial={false}
              animate={{
                background: haloBackground,
                opacity: activeIndex === 0 && shouldAnimate ? [0.78, 1, 0.78] : 0.92,
                scale: activeIndex === 3 ? 1.04 : 1,
              }}
              transition={{
                background: { duration: 0.45, ease: 'easeOut' },
                scale: { type: 'spring', stiffness: 200, damping: 26 },
                opacity:
                  activeIndex === 0 && shouldAnimate
                    ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
                    : { duration: 0.35 },
              }}
            />

            <div className="mkt-liquid-glass rounded-[2.25rem] bg-[#11131D]/90 border border-white/15 p-3">
              <div className="rounded-[1.75rem] bg-[#07080D] border border-white/10 overflow-hidden">
                {/* Notch + Status bar */}
                <div className="px-5 pt-3 pb-2.5 border-b border-white/10 bg-white/[0.02] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        activeIndex === 0
                          ? `bg-red-500 ${shouldAnimate ? 'animate-pulse' : ''}`
                          : activeIndex === 3
                          ? 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.85)]'
                          : `bg-sky-400 ${shouldAnimate ? 'animate-pulse' : ''}`
                      }`}
                    />
                    <span className="text-xs font-medium text-slate-200">
                      Pocket Desk Rescue
                    </span>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${
                      activeIndex === 0
                        ? 'text-red-300 bg-red-500/10 border-red-500/25'
                        : activeIndex === 3
                        ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25'
                        : 'text-sky-300 bg-sky-500/10 border-sky-500/25'
                    }`}
                  >
                    <PrecisionTimer time={current.time} reduced={Boolean(prefersReduced)} />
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
                    <MessageSquare className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  )}
                  {activeIndex === 2 && (
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  )}
                  {activeIndex === 3 && (
                    <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  )}
                </div>

                {/* Animated message stream */}
                <div className="p-4 min-h-[140px] md:min-h-[330px] flex flex-col justify-center md:justify-end gap-3">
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
                            ? 'self-end bg-blue-600/25 border border-sky-400/35 text-slate-100'
                            : 'self-start bg-white/[0.06] border border-white/10 text-slate-200'
                        }`}
                      >
                        {isAI && (
                          <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-sky-300 mb-1">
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
    </div>

      {/* Owner Peace-of-Mind Badges */}
      <div className="mt-10 md:mt-14 grid grid-cols-1 md:grid-cols-3 gap-4">
        {PEACE_OF_MIND_BADGES.map(({ icon: Icon, title, description, accent }) => (
          <div
            key={title}
            className="rounded-2xl bg-[#11131D]/85 border border-white/10 p-5 flex items-start gap-3.5 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]"
          >
            <span
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${accent}`}
            >
              <Icon className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-50">
                {title}
              </h3>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                {description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
