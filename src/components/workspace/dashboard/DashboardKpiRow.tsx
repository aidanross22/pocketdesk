'use client';

import React from 'react';
import { motion } from 'motion/react';
import { buildSparklineGeometry } from './dashboardUtils';

export interface DashboardKpiItem {
  id: string;
  label: string;
  value: string;
  deltaText: string;
  caption: string;
  progressPct: number;
  accent: 'emerald' | 'violet' | 'cyan' | 'amber';
  sparkline: number[];
  onClick?: () => void;
}

interface DashboardKpiRowProps {
  items: DashboardKpiItem[];
  compact?: boolean;
}

const ACCENT_MAP: Record<
  DashboardKpiItem['accent'],
  {
    stroke: string;
    gradStart: string;
    barClass: string;
    deltaClass: string;
    borderHover: string;
    glowClass: string;
  }
> = {
  emerald: {
    stroke: '#10B981',
    gradStart: 'rgba(16, 185, 129, 0.35)',
    barClass: 'from-emerald-500 to-teal-300',
    deltaClass: 'text-emerald-400',
    borderHover: 'hover:border-emerald-500/40',
    glowClass: 'bg-emerald-500/10',
  },
  violet: {
    stroke: '#8B5CF6',
    gradStart: 'rgba(124, 58, 237, 0.38)',
    barClass: 'from-violet-600 to-fuchsia-400',
    deltaClass: 'text-violet-300',
    borderHover: 'hover:border-violet-500/40',
    glowClass: 'bg-violet-500/10',
  },
  cyan: {
    stroke: '#38BDF8',
    gradStart: 'rgba(56, 189, 248, 0.32)',
    barClass: 'from-sky-500 to-emerald-400',
    deltaClass: 'text-sky-300',
    borderHover: 'hover:border-sky-400/40',
    glowClass: 'bg-sky-500/10',
  },
  amber: {
    stroke: '#F59E0B',
    gradStart: 'rgba(245, 158, 11, 0.32)',
    barClass: 'from-amber-500 to-emerald-400',
    deltaClass: 'text-amber-300',
    borderHover: 'hover:border-amber-400/40',
    glowClass: 'bg-amber-500/10',
  },
};

export function DashboardKpiRow({ items, compact = false }: DashboardKpiRowProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
      {items.map((item, index) => {
        const theme = ACCENT_MAP[item.accent];
        const geo = buildSparklineGeometry(item.sparkline, 86, 32);
        const gradId = `kpi-spark-${item.id}`;
        const clampedProgress = Math.max(0, Math.min(100, Math.round(item.progressPct)));

        return (
          <motion.button
            key={item.id}
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, delay: index * 0.04, ease: [0.22, 1, 0.36, 1] }}
            onClick={item.onClick}
            className={`group relative overflow-hidden text-left pd-card pd-card-hover ${theme.borderHover} ${
              compact ? 'p-3.5' : 'p-4'
            } cursor-pointer`}
          >
            {/* Subtle top-right corner radial glow */}
            <div
              className={`pointer-events-none absolute -top-10 -right-10 w-24 h-24 rounded-full blur-2xl opacity-50 group-hover:opacity-90 transition-opacity ${theme.glowClass}`}
            />

            <p className="pd-eyebrow truncate">{item.label}</p>

            <div className="mt-2 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="font-mono-num tabular-nums text-2xl font-bold text-slate-50 tracking-tight truncate">
                  {item.value}
                </p>
                <p className={`text-[11px] font-medium mt-0.5 truncate tabular-nums ${theme.deltaClass}`}>
                  {item.deltaText}
                </p>
              </div>

              {/* Mini Sparkline */}
              <svg
                width="86"
                height="32"
                viewBox="0 0 86 32"
                className="shrink-0 overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={theme.gradStart} />
                    <stop offset="100%" stopColor="rgba(17, 19, 29, 0)" />
                  </linearGradient>
                </defs>
                <path d={geo.areaPath} fill={`url(#${gradId})`} />
                <path
                  d={geo.linePath}
                  fill="none"
                  stroke={geo.hasData ? theme.stroke : 'rgba(148,163,184,0.3)'}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {geo.hasData && (
                  <circle
                    cx={geo.endPoint.x}
                    cy={geo.endPoint.y}
                    r="2.8"
                    fill={theme.stroke}
                    stroke="#11131D"
                    strokeWidth="1.2"
                  />
                )}
              </svg>
            </div>

            {/* Progress bar */}
            <div className="mt-3 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${theme.barClass} transition-all duration-500`}
                style={{ width: `${clampedProgress}%` }}
              />
            </div>

            <p className="mt-2 text-[11px] text-slate-400 truncate">{item.caption}</p>
          </motion.button>
        );
      })}
    </div>
  );
}
