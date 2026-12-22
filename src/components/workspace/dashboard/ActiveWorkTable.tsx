'use client';

import React from 'react';
import { ArrowUpRight, Copy, Building2, Wrench } from 'lucide-react';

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
  emerald: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
  violet: 'bg-violet-500/15 border-violet-500/35 text-violet-300',
  amber: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
  sky: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
  slate: 'bg-white/[0.06] border-white/15 text-slate-300',
};

function getHealthBarStyle(pct: number): { bar: string; text: string } {
  if (pct >= 80) return { bar: 'bg-emerald-400', text: 'text-emerald-300' };
  if (pct >= 55) return { bar: 'bg-violet-400', text: 'text-violet-300' };
  return { bar: 'bg-amber-400', text: 'text-amber-300' };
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
    <section className="rounded-2xl bg-[#11131D]/95 border border-white/10 p-4 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-2">
          {isHQ ? (
            <Building2 className="w-4 h-4 text-violet-400" />
          ) : (
            <Wrench className="w-4 h-4 text-emerald-400" />
          )}
          <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-slate-100">
            {title}
          </h3>
        </div>

        {tabs && tabs.length > 0 && onTabChange && (
          <div className="flex items-center gap-1.5">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-violet-600/25 border-violet-400/50 text-white'
                    : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}{' '}
                <span className="font-mono-num text-[10px] opacity-80">
                  ({tab.count})
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Table or Empty State */}
      {rows.length === 0 ? (
        <div className="rounded-xl bg-[#07080D]/80 border border-dashed border-white/10 px-5 py-8 text-center">
          <p className="text-sm font-medium text-slate-200">{emptyTitle}</p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            {emptySubtitle}
          </p>
          <button
            type="button"
            onClick={onEmptyCta}
            className="mt-3.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            {emptyCtaLabel}
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full min-w-[680px] text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[10px] font-mono-num uppercase tracking-wider text-slate-500">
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
            <tbody className="divide-y divide-white/[0.06] text-xs">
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
                    className="group hover:bg-white/[0.03] transition-colors cursor-pointer"
                  >
                    <td className="py-3 pr-3 max-w-[200px]">
                      <p className="font-semibold text-slate-100 truncate group-hover:text-violet-200 transition-colors">
                        {row.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {row.subtitle}
                      </p>
                    </td>

                    <td className="py-3 pr-3 font-mono-num font-semibold text-slate-100 whitespace-nowrap">
                      {row.valueText}
                    </td>

                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-medium ${STATUS_TONE[row.statusTone]}`}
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
                      <div className="h-1.5 w-24 rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${health.bar}`}
                          style={{ width: `${clampedHealth}%` }}
                        />
                      </div>
                    </td>

                    <td className="py-3 pr-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-violet-600/25 border border-violet-400/35 text-[10px] font-mono-num font-bold text-violet-200 flex items-center justify-center shrink-0">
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
                            className="shrink-0 px-2 py-1 rounded-md bg-white/[0.06] hover:bg-violet-600/80 border border-white/10 text-[10px] font-medium text-slate-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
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
