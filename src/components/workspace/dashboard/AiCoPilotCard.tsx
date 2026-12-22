'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  RefreshCw,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Zap,
} from 'lucide-react';
import { DailyBriefingResult, WorkspaceView } from '@/types/pocketdesk';

interface AiCoPilotCardProps {
  isHQ: boolean;
  briefing: DailyBriefingResult | null;
  loading: boolean;
  onRefresh: () => void;
  onExecuteAction: (action: DailyBriefingResult['actions'][number]) => void;
  onFallbackAction: () => void;
  fallbackLabel: string;
  onNavigate?: (view: WorkspaceView, targetId?: string) => void;
}

export function AiCoPilotCard({
  isHQ,
  briefing,
  loading,
  onRefresh,
  onExecuteAction,
  onFallbackAction,
  fallbackLabel,
}: AiCoPilotCardProps) {
  const [expanded, setExpanded] = useState(false);

  const primaryAction = briefing?.actions?.[0];
  const secondaryActions = briefing?.actions?.slice(1) ?? [];

  return (
    <section className="relative overflow-hidden rounded-2xl bg-[#11131D]/95 border border-violet-500/30 p-4 shadow-[0_18px_50px_-24px_rgba(124,58,237,0.55)]">
      {/* Subtle ambient glow */}
      <div className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-56 h-32 rounded-full bg-violet-600/20 blur-3xl" />

      {/* Header */}
      <div className="relative flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-violet-300" />
          <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-slate-100">
            {isHQ ? 'Founder AI Co-Pilot' : 'Pocket Desk AI Co-Pilot'}
          </h3>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          title="Refresh AI Daily Action Overview"
          aria-label="Refresh AI Daily Action Overview"
          className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Animated Glowing Orb + Wave Visualizer */}
      <div className="relative flex flex-col items-center justify-center py-3">
        <div className="relative w-full h-24 flex items-center justify-center">
          {/* Horizontal subtle audio/signal wave behind orb */}
          <svg
            viewBox="0 0 280 80"
            className="absolute inset-0 w-full h-full opacity-55"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="copilot-wave" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="rgba(124,58,237,0)" />
                <stop offset="28%" stopColor="rgba(16,185,129,0.65)" />
                <stop offset="50%" stopColor="rgba(124,58,237,0.9)" />
                <stop offset="72%" stopColor="rgba(16,185,129,0.65)" />
                <stop offset="100%" stopColor="rgba(124,58,237,0)" />
              </linearGradient>
            </defs>
            <motion.path
              d="M 10 40 Q 40 28, 65 40 T 110 40 T 140 24 T 170 40 T 215 40 T 270 40"
              fill="none"
              stroke="url(#copilot-wave)"
              strokeWidth="1.5"
              animate={{
                d: [
                  'M 10 40 Q 40 28, 65 40 T 110 40 T 140 24 T 170 40 T 215 40 T 270 40',
                  'M 10 40 Q 40 52, 65 40 T 110 40 T 140 54 T 170 40 T 215 40 T 270 40',
                  'M 10 40 Q 40 28, 65 40 T 110 40 T 140 24 T 170 40 T 215 40 T 270 40',
                ],
              }}
              transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.path
              d="M 20 40 Q 55 50, 85 40 T 140 48 T 195 40 T 260 40"
              fill="none"
              stroke="url(#copilot-wave)"
              strokeWidth="1"
              strokeOpacity="0.6"
              animate={{
                d: [
                  'M 20 40 Q 55 50, 85 40 T 140 48 T 195 40 T 260 40',
                  'M 20 40 Q 55 30, 85 40 T 140 30 T 195 40 T 260 40',
                  'M 20 40 Q 55 50, 85 40 T 140 48 T 195 40 T 260 40',
                ],
              }}
              transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
            />
          </svg>

          {/* Outer rotating halo */}
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
            className="relative w-20 h-20 rounded-full border border-violet-400/35 flex items-center justify-center"
          >
            <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_#10B981]" />
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-violet-400 shadow-[0_0_10px_#7C3AED]" />
          </motion.div>

          {/* Inner pulsing orb */}
          <motion.div
            animate={{ scale: [1, 1.07, 1], opacity: [0.88, 1, 0.88] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute w-14 h-14 rounded-full bg-gradient-to-br from-emerald-400/75 via-violet-500/85 to-indigo-600/90 blur-[1px] shadow-[0_0_32px_rgba(124,58,237,0.75)] flex items-center justify-center"
          >
            <div className="w-8 h-8 rounded-full bg-white/25 backdrop-blur-sm border border-white/40" />
          </motion.div>
        </div>

        <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              loading ? 'bg-amber-400 animate-ping' : 'bg-emerald-400 animate-pulse'
            }`}
          />
          <span className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
            {loading ? 'CO-PILOT: ANALYZING' : 'CO-PILOT: ENGAGED'}
          </span>
        </div>
      </div>

      {/* Primary Recommendation Box */}
      <div className="mt-2 rounded-xl bg-[#07080D]/85 border border-white/10 p-3">
        {loading ? (
          <div className="space-y-2">
            <div className="h-3 w-3/4 rounded skeleton-shimmer" />
            <div className="h-3 w-1/2 rounded skeleton-shimmer" />
          </div>
        ) : primaryAction ? (
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[11px] text-slate-300 leading-snug">
                <span className="inline-flex items-center gap-1 font-semibold text-violet-300 mr-1">
                  <Zap className="w-3 h-3" />
                  Recommendation:
                </span>
                <span className="text-slate-100 font-medium">{primaryAction.title}.</span>{' '}
                <span className="text-slate-400">{primaryAction.detail}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onExecuteAction(primaryAction)}
              className="shrink-0 px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-[11px] font-semibold text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              {primaryAction.ctaLabel}
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2.5">
            <p className="text-[11px] text-slate-400 leading-snug">
              {briefing?.summary ||
                (isHQ
                  ? 'All outreach threads and client accounts are up to date.'
                  : 'Inbox, jobs, and schedule are clear. Ready for your next request.')}
            </p>
            <button
              type="button"
              onClick={onFallbackAction}
              className="shrink-0 px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-[11px] font-semibold text-white transition-colors cursor-pointer"
            >
              {fallbackLabel}
            </button>
          </div>
        )}
      </div>

      {/* Expandable Daily Action Overview (preserves full briefing summary + remaining actions) */}
      {!loading && briefing && (
        <div className="mt-2.5">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="w-full flex items-center justify-between text-[11px] text-slate-400 hover:text-slate-200 px-1 py-0.5 transition-colors cursor-pointer"
          >
            <span>
              Daily Action Overview
              {secondaryActions.length > 0
                ? ` (+${secondaryActions.length} more)`
                : ''}
            </span>
            {expanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <AnimatePresence>
            {expanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-2 pt-2 border-t border-white/10 space-y-2">
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {briefing.summary}
                  </p>
                  {secondaryActions.map((act) => (
                    <div
                      key={act.id}
                      className="rounded-xl bg-white/[0.03] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              act.urgency === 'high'
                                ? 'bg-red-400'
                                : act.urgency === 'medium'
                                ? 'bg-amber-400'
                                : 'bg-emerald-400'
                            }`}
                          />
                          <p className="text-xs font-medium text-slate-100 truncate">
                            {act.title}
                          </p>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {act.detail}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onExecuteAction(act)}
                        className="shrink-0 px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-violet-600/80 border border-white/10 text-[10px] font-medium text-slate-100 inline-flex items-center gap-0.5 transition-colors cursor-pointer"
                      >
                        {act.ctaLabel}
                        <ArrowUpRight className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}
