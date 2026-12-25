'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  Conversation,
  ConversationSentiment,
  ThreadAiBrief,
} from '@/types/pocketdesk';

interface AiThreadBriefBannerProps {
  conversation: Conversation;
  brief: ThreadAiBrief;
  loading: boolean;
  nowMs: number;
  isHQ: boolean;
  onRefresh: () => void;
  onRunNextBestAction: (brief: ThreadAiBrief) => void;
}

const SENTIMENT_STYLE: Record<ConversationSentiment, string> = {
  Warm: 'bg-emerald-500/12 border-emerald-400/25 text-emerald-300',
  Urgent: 'bg-red-500/12 border-red-400/30 text-red-300',
  'Price Sensitive': 'bg-amber-500/12 border-amber-400/30 text-amber-300',
  'Ready to Book': 'bg-sky-500/15 border-sky-400/35 text-sky-300',
  Cold: 'bg-[#11131B] border-white/[0.08] text-slate-300',
};

function formatWaitDuration(iso: string, nowMs: number): {
  label: string;
  tone: 'ok' | 'warn' | 'overdue';
} {
  const ts = new Date(iso).getTime();
  if (!nowMs || Number.isNaN(ts)) {
    return { label: 'Active', tone: 'ok' };
  }
  const diffMins = Math.max(0, Math.round((nowMs - ts) / 60000));
  if (diffMins < 15) {
    return { label: `SLA ${diffMins}m`, tone: 'ok' };
  }
  if (diffMins < 60) {
    return { label: `Waiting ${diffMins}m`, tone: 'warn' };
  }
  const hrs = Math.round(diffMins / 60);
  if (hrs < 24) {
    return { label: `Waiting ${hrs}h · Follow-up due`, tone: 'overdue' };
  }
  const days = Math.round(hrs / 24);
  return { label: `Waiting ${days}d · Follow-up overdue`, tone: 'overdue' };
}

export function AiThreadBriefBanner({
  conversation,
  brief,
  loading,
  nowMs,
  isHQ,
  onRefresh,
  onRunNextBestAction,
}: AiThreadBriefBannerProps) {
  const [collapsed, setCollapsed] = useState(false);

  const needsWait =
    !conversation.resolved &&
    conversation.status !== 'booked' &&
    conversation.status !== 'ai_handling';

  const sla = formatWaitDuration(conversation.lastMessageAt, nowMs);
  const slaClasses =
    sla.tone === 'overdue'
      ? 'bg-red-500/12 border-red-400/30 text-red-300'
      : sla.tone === 'warn'
      ? 'bg-amber-500/12 border-amber-400/30 text-amber-300'
      : 'bg-emerald-500/10 border-emerald-400/25 text-emerald-300';

  return (
    <div className="bg-[#07080C]/95 border-b border-white/[0.06] px-4 py-2 transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-100 hover:text-white cursor-pointer shrink-0"
          >
            <span className="w-5 h-5 rounded-md bg-sky-500/12 border border-sky-400/25 flex items-center justify-center">
              <Sparkles className="w-3 h-3 text-[#38BDF8]" />
            </span>
            <span>{isHQ ? 'AI Thread Brief' : 'AI Job Brief'}</span>
            {collapsed ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          <span
            className={`px-2 py-0.5 rounded-full border text-[10px] font-mono-num font-medium ${SENTIMENT_STYLE[brief.sentiment]}`}
          >
            {brief.sentiment}
          </span>

          {needsWait && (
            <span
              className={`px-2 py-0.5 rounded-full border text-[10px] font-mono-num inline-flex items-center gap-1 tabular-nums ${slaClasses}`}
            >
              <Clock className="w-2.5 h-2.5" />
              {sla.label}
            </span>
          )}

          {conversation.resolved && (
            <span className="px-2 py-0.5 rounded-full border border-emerald-400/25 bg-emerald-500/12 text-[10px] font-mono-num text-emerald-300">
              Resolved
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onRunNextBestAction(brief)}
            className="px-2.5 py-1 rounded-lg pd-btn-secondary hover:border-[#00E5FF]/40 text-[11px] font-medium text-sky-200 inline-flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Zap className="w-3 h-3 text-[#38BDF8]" />
            {brief.nextBestActionLabel}
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh AI thread brief"
            title="Refresh AI brief"
            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-zinc-300 hover:text-white cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <p className="pt-1.5 text-[11.5px] leading-relaxed text-zinc-300">
              {loading ? (
                <span className="inline-block h-3.5 w-3/4 rounded skeleton-shimmer align-middle" />
              ) : (
                brief.summary
              )}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
