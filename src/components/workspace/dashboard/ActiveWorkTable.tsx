'use client';

import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Copy, Building2, Wrench } from 'lucide-react';
import { EmptyState, LINEAR_SPRING } from '@/components/ui';

export interface ActiveWorkRow {
  id: string;
  name: string;
  subtitle: string;
  valueText: string;
  statusLabel: string;
  statusTone: 'emerald' | 'violet' | 'amber' | 'sky' | 'slate';
  healthPct: number;
  healthLabel: string;
  ownerName: string;
  nextStep: string;
  timeAgo: string;
  onRowClick: () => void;
  secondaryAction?: {
    label: string;
    onClick: () => void;
    icon?: 'copy' | 'arrow';
  };
}

interface ActiveWorkTableProps {
  isHQ: boolean;
  title: string;
  rows: ActiveWorkRow[];
  tabs?: { id: string; label: string; count: number }[];
  activeTab?: string;
  onTabChange?: (tabId: string) => void;
  emptyTitle: string;
  emptySubtitle: string;
  emptyCtaLabel: string;
  onEmptyCta: () => void;
}

const STATUS_TONE: Record<ActiveWorkRow['statusTone'], string> = {
  emerald: 'bg-[#10B981]/12 border-[#10B981]/30 text-emerald-300',
  violet: 'bg-[#7C3AED]/14 border-[#7C3AED]/35 text-violet-200',
  amber: 'bg-[#F59E0B]/12 border-[#F59E0B]/30 text-amber-300',
  sky: 'bg-[#00E5FF]/10 border-[#00E5FF]/30 text-[#7CF0FF]',
  slate: 'bg-[#11131B] border-white/[0.1] text-slate-300',
};

function getHealthBarStyle(pct: number): { bar: string; text: string } {
  if (pct >= 80) return { bar: 'bg-[#10B981]', text: 'text-[#10B981]' };
  if (pct >= 55) return { bar: 'bg-[#00E5FF]', text: 'text-[#7CF0FF]' };
  return { bar: 'bg-[#F59E0B]', text: 'text-amber-300' };
}

export function ActiveWorkTable({
  isHQ,
  title,
  rows,
  tabs,
  activeTab,
  onTabChange,
  emptyTitle,
  emptySubtitle,
  emptyCtaLabel,
  onEmptyCta,
}: ActiveWorkTableProps) {
  return (
    <section className="os-panel p-4 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          {isHQ ? (
            <Building2 className="w-4 h-4 text-[#00E5FF]" />
          ) : (
            <Wrench className="w-4 h-4 text-[#10B981]" />
          )}
          <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-100">
            {title}
          </h3>
        </div>

        {tabs && tabs.length > 0 && onTabChange && (
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#07080C] border border-white/[0.08]">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`relative px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="hqActiveWorkTab"
                      transition={LINEAR_SPRING}
                      className="absolute inset-0 rounded-md bg-[#11131B] border border-[#00E5FF]/35"
                    />
                  )}
                  <span className="relative z-10">
                    {tab.label}{' '}
                    <span className="font-mono-num text-[10px] opacity-80">
                      ({tab.count})
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Table or Refined Minimal Empty State */}
      {rows.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptySubtitle}
          icon={isHQ ? <Building2 className="w-4 h-4" /> : <Wrench className="w-4 h-4" />}
          action={
            <button
              type="button"
              onClick={onEmptyCta}
              className="px-4 py-2 rounded-lg os-btn-primary text-xs cursor-pointer"
            >
              {emptyCtaLabel}
            </button>
          }
          className="bg-[#07080C]"
        />
      ) : (
        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full min-w-[680px] text-left border-collapse">
            <thead>
              <tr className="sticky top-0 bg-[#0A0B10]/90 backdrop-blur-md border-b border-white/[0.07] text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                <th className="pb-2.5 pr-3 font-medium">Name</th>
                <th className="pb-2.5 pr-3 font-medium">Value</th>
                <th className="pb-2.5 pr-3 font-medium">Status</th>
                <th className="pb-2.5 pr-3 font-medium">
                  {isHQ ? 'Health' : 'Priority'}
                </th>
                <th className="pb-2.5 pr-3 font-medium">Owner</th>
                <th className="pb-2.5 pr-3 font-medium">Next Step</th>
                <th className="pb-2.5 text-right font-medium">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs">
              {rows.map((row) => {
                const health = getHealthBarStyle(row.healthPct);
                const clampedHealth = Math.max(8, Math.min(100, row.healthPct));
                const initials = row.ownerName
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();

                return (
                  <tr
                    key={row.id}
                    onClick={row.onRowClick}
                    className="hq-grid-row group hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 pr-3 max-w-[200px]">
                      <p className="font-semibold text-slate-100 truncate group-hover:text-[#00E5FF] transition-colors">
                        {row.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {row.subtitle}
                      </p>
                    </td>

                    <td className="py-2.5 pr-3 font-mono-num font-semibold text-[#10B981] whitespace-nowrap">
                      {row.valueText}
                    </td>

                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-medium font-mono-num ${STATUS_TONE[row.statusTone]}`}
                      >
                        {row.statusLabel}
                      </span>
                    </td>

                    <td className="py-3 pr-3 min-w-[115px]">
                      <div className="flex items-center justify-between text-[10px] font-mono-num mb-1">
                        <span className={`font-semibold ${health.text}`}>
                          {row.healthLabel}
                        </span>
                      </div>
                      <div className="h-1 w-24 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${health.bar}`}
                          style={{ width: `${clampedHealth}%` }}
                        />
                      </div>
                    </td>

                    <td className="py-3 pr-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-[#161B22] border border-white/[0.08] text-[10px] font-mono-num font-semibold text-sky-300 flex items-center justify-center shrink-0">
                          {initials || 'AI'}
                        </span>
                        <span className="text-slate-300 truncate max-w-[95px]">
                          {row.ownerName}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 pr-3 max-w-[190px]">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-300 truncate">
                          {row.nextStep}
                        </span>
                        {row.secondaryAction && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              row.secondaryAction?.onClick();
                            }}
                            className="shrink-0 px-2 py-1 rounded-md pd-btn-secondary text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer"
                          >
                            {row.secondaryAction.icon === 'copy' ? (
                              <Copy className="w-2.5 h-2.5" />
                            ) : (
                              <ArrowUpRight className="w-2.5 h-2.5" />
                            )}
                            {row.secondaryAction.label}
                          </button>
                        )}
                      </div>
                    </td>

                    <td className="py-3 text-right font-mono-num text-[11px] text-slate-500 whitespace-nowrap">
                      {row.timeAgo}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
