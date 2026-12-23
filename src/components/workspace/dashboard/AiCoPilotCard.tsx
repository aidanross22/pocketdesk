'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Sparkles,
  RefreshCw,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Zap,
} from 'lucide-react';
import { DailyBriefingResult, WorkspaceView } from '@/types/pocketdesk';
import { ToggleSwitch } from '@/components/ui';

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
  const [autoPilotActive, setAutoPilotActive] = useState(true);
  const prefersReduced = useReducedMotion();

  const primaryAction = briefing?.actions?.[0];
  const secondaryActions = briefing?.actions?.slice(1) ?? [];
  const isUrgent = Boolean(primaryAction?.urgency === 'high');

  return (
    <section
      className={`relative overflow-hidden os-panel p-4 transition-all ${
        autoPilotActive ? 'hq-ai-breathing' : ''
      }`}
    >
      {/* Header */}
      <div className="relative flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="pd-icon-badge bg-sky-500/12 border border-sky-400/25 text-[#38BDF8]">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-xs font-semibold tracking-[-0.02em] text-slate-100 truncate">
              {isHQ ? 'Founder Auto-Pilot' : 'Pocket Desk AI Co-Pilot'}
            </h3>
            <p className="font-mono-num text-[10px] text-slate-500">
              {autoPilotActive ? 'Monitoring live queue' : 'Standby mode'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ToggleSwitch
            checked={autoPilotActive}
            onChange={setAutoPilotActive}
            label="Toggle Founder Auto-Pilot"
            accent="sky"
          />
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh AI Daily Action Overview"
            aria-label="Refresh AI Daily Action Overview"
            className="p-1.5 rounded-lg bg-[#161B22] hover:bg-[#1E2633] border border-white/[0.08] text-slate-300 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#38BDF8]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Deep Obsidian Glass Well + Smooth Cyan Waveform */}
      <div className="relative rounded-xl bg-[#06070A] border border-white/[0.06] px-3 py-3.5 flex flex-col items-center justify-center overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.12),transparent_68%)]"
        />
        <div className="relative w-full h-20 flex items-center justify-center">
          <svg
            viewBox="0 0 280 72"
            className="absolute inset-0 w-full h-full"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="hq-cyan-wave" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="rgba(56,189,248,0)" />
                <stop offset="25%" stopColor="rgba(56,189,248,0.75)" />
                <stop offset="50%" stopColor="rgba(37,99,235,0.9)" />
                <stop offset="75%" stopColor="rgba(16,185,129,0.65)" />
                <stop offset="100%" stopColor="rgba(16,185,129,0)" />
              </linearGradient>
            </defs>
            <motion.path
              d="M 10 36 Q 40 22, 65 36 T 110 36 T 140 18 T 170 36 T 215 36 T 270 36"
              fill="none"
              stroke="url(#hq-cyan-wave)"
              strokeWidth="1.75"
              animate={
                prefersReduced || !autoPilotActive
                  ? undefined
                  : {
                      d: [
                        'M 10 36 Q 40 22, 65 36 T 110 36 T 140 18 T 170 36 T 215 36 T 270 36',
                        'M 10 36 Q 40 50, 65 36 T 110 36 T 140 52 T 170 36 T 215 36 T 270 36',
                        'M 10 36 Q 40 22, 65 36 T 110 36 T 140 18 T 170 36 T 215 36 T 270 36',
                      ],
                    }
              }
              transition={{
                duration: loading ? 1.5 : 4.2,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
            <motion.path
              d="M 20 36 Q 55 46, 85 36 T 140 44 T 195 36 T 260 36"
              fill="none"
              stroke="url(#hq-cyan-wave)"
              strokeWidth="1"
              strokeOpacity="0.45"
              animate={
                prefersReduced || !autoPilotActive
                  ? undefined
                  : {
                      d: [
                        'M 20 36 Q 55 46, 85 36 T 140 44 T 195 36 T 260 36',
                        'M 20 36 Q 55 26, 85 36 T 140 26 T 195 36 T 260 36',
                        'M 20 36 Q 55 46, 85 36 T 140 44 T 195 36 T 260 36',
                      ],
                    }
              }
              transition={{
                duration: loading ? 1.2 : 3.4,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          </svg>

          {/* Precision Cyan Core Orb */}
          <motion.div
            animate={
              prefersReduced || !autoPilotActive
                ? undefined
                : {
                    scale: loading ? [1, 1.12, 1] : [1, 1.05, 1],
                    rotate: [0, 360],
                  }
            }
            transition={{
              scale: { duration: loading ? 1.0 : 3.2, repeat: Infinity, ease: 'easeInOut' },
              rotate: { duration: loading ? 3.0 : 18, repeat: Infinity, ease: 'linear' },
            }}
            style={{
              background: autoPilotActive
                ? 'conic-gradient(from 40deg, #38BDF8, #2563EB, #10B981, #38BDF8)'
                : 'conic-gradient(from 40deg, #334155, #1E293B, #475569, #334155)',
            }}
            className={`relative w-12 h-12 rounded-full flex items-center justify-center transition-shadow ${
              autoPilotActive
                ? 'shadow-[0_0_28px_rgba(56,189,248,0.45)]'
                : 'opacity-50'
            }`}
          >
            <div className="w-7 h-7 rounded-full bg-[#06070A]/75 backdrop-blur-sm border border-white/25" />
          </motion.div>
        </div>

        <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0E1117] border border-white/[0.08]">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              !autoPilotActive
                ? 'bg-slate-500'
                : loading
                ? `bg-[#38BDF8] ${prefersReduced ? '' : 'animate-ping'}`
                : `bg-emerald-400 ${prefersReduced ? '' : 'animate-pulse'}`
            }`}
          />
          <span className="font-mono-num text-[10px] font-semibold uppercase tracking-widest text-slate-200">
            {!autoPilotActive
              ? 'AUTO-PILOT: PAUSED'
              : loading
              ? 'ANALYZING WORKSPACE'
              : 'AI ACTIVE'}
          </span>
        </div>
      </div>

      {/* Primary Recommendation Box */}
      <div className="mt-3 rounded-xl bg-[#090B10] border border-white/[0.07] p-3">
        {loading ? (
          <div className="space-y-2">
            <div className="h-3 w-3/4 rounded skeleton-shimmer" />
            <div className="h-3 w-1/2 rounded skeleton-shimmer" />
          </div>
        ) : primaryAction ? (
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[11px] text-slate-300 leading-snug">
                <span
                  className={`inline-flex items-center gap-1 font-semibold mr-1 ${
                    isUrgent ? 'text-amber-400' : 'text-[#38BDF8]'
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  {isUrgent ? 'Urgent:' : 'Next Action:'}
                </span>
                <span className="text-slate-100 font-medium">{primaryAction.title}.</span>{' '}
                <span className="text-slate-400">{primaryAction.detail}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onExecuteAction(primaryAction)}
              className="shrink-0 px-2.5 py-1.5 rounded-lg os-btn-primary text-[11px] inline-flex items-center gap-1 cursor-pointer"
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
              className="shrink-0 px-2.5 py-1.5 rounded-lg os-btn-primary text-[11px] cursor-pointer"
            >
              {fallbackLabel}
            </button>
          </div>
        )}
      </div>

      {/* Expandable Daily Action Overview */}
      {!loading && briefing && (
        <div className="mt-2.5">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="w-full py-1.5 px-2.5 rounded-lg hover:bg-white/[0.03] text-[11px] text-slate-400 hover:text-slate-200 flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="font-mono-num uppercase tracking-wider text-[10px]">
              Daily Overview ({briefing.actions.length} item
              {briefing.actions.length === 1 ? '' : 's'})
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
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="pt-2 space-y-1.5">
                  <p className="text-[11px] text-slate-400 px-1 leading-relaxed">
                    {briefing.summary}
                  </p>
                  {secondaryActions.map((act) => (
                    <div
                      key={act.id}
                      className="rounded-xl bg-[#090B10] border border-white/[0.06] px-2.5 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-200 truncate">
                          {act.title}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate">
                          {act.detail}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onExecuteAction(act)}
                        className="shrink-0 px-2 py-1 rounded-lg pd-btn-secondary text-[10px] font-medium cursor-pointer"
                      >
                        {act.ctaLabel}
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
