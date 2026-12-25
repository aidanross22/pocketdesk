'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { motion, useSpring, useTransform } from 'motion/react';
import {
  Activity,
  CalendarCheck2,
  DollarSign,
  MessageSquare,
  Users,
} from 'lucide-react';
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
    pillClass: string;
    iconClass: string;
  }
> = {
  emerald: {
    stroke: '#10B981',
    gradStart: 'rgba(16, 185, 129, 0.3)',
    barClass: 'from-[#10B981] to-emerald-300',
    pillClass: 'bg-[#10B981]/10 border-[#10B981]/25 text-emerald-300',
    iconClass: 'text-[#10B981]',
  },
  violet: {
    stroke: '#7C3AED',
    gradStart: 'rgba(124, 58, 237, 0.3)',
    barClass: 'from-[#7C3AED] to-[#00E5FF]',
    pillClass: 'bg-[#7C3AED]/12 border-[#7C3AED]/30 text-violet-200',
    iconClass: 'text-[#A78BFA]',
  },
  cyan: {
    stroke: '#00E5FF',
    gradStart: 'rgba(0, 229, 255, 0.28)',
    barClass: 'from-[#00E5FF] to-[#7C3AED]',
    pillClass: 'bg-[#00E5FF]/10 border-[#00E5FF]/25 text-[#7CF0FF]',
    iconClass: 'text-[#00E5FF]',
  },
  amber: {
    stroke: '#F59E0B',
    gradStart: 'rgba(245, 158, 11, 0.26)',
    barClass: 'from-[#F59E0B] to-amber-300',
    pillClass: 'bg-[#F59E0B]/10 border-[#F59E0B]/25 text-amber-300',
    iconClass: 'text-[#F59E0B]',
  },
};

function getKpiIcon(label: string) {
  const lower = label.toLowerCase();
  if (lower.includes('revenue') || lower.includes('mrr') || lower.includes('value')) {
    return DollarSign;
  }
  if (lower.includes('client') || lower.includes('account')) {
    return Users;
  }
  if (lower.includes('book') || lower.includes('appointment') || lower.includes('job')) {
    return CalendarCheck2;
  }
  if (lower.includes('reply') || lower.includes('call') || lower.includes('outreach')) {
    return MessageSquare;
  }
  return Activity;
}

function parseKpiValue(raw: string): {
  numeric: number | null;
  prefix: string;
  suffix: string;
  decimals: number;
  hasComma: boolean;
} {
  const match = raw.trim().match(/^([^\d-]*)(-?[\d,]+(?:\.(\d+))?)(.*)$/);
  if (!match) {
    return { numeric: null, prefix: '', suffix: '', decimals: 0, hasComma: false };
  }
  const numStr = match[2].replace(/,/g, '');
  const parsed = Number(numStr);
  if (!Number.isFinite(parsed)) {
    return { numeric: null, prefix: '', suffix: '', decimals: 0, hasComma: false };
  }
  return {
    numeric: parsed,
    prefix: match[1] || '',
    suffix: match[4] || '',
    decimals: match[3]?.length ?? 0,
    hasComma: match[2].includes(',') || Math.abs(parsed) >= 1000,
  };
}

function SpringKpiValue({ value }: { value: string }) {
  const parsed = useMemo(() => parseKpiValue(value), [value]);
  const spring = useSpring(parsed.numeric ?? 0, {
    stiffness: 140,
    damping: 24,
    mass: 0.7,
  });

  useEffect(() => {
    if (parsed.numeric !== null) {
      spring.set(parsed.numeric);
    }
  }, [parsed.numeric, spring]);

  const formatted = useTransform(spring, (latest) => {
    if (parsed.numeric === null) return value;
    const rounded =
      parsed.decimals > 0
        ? latest.toFixed(parsed.decimals)
        : String(Math.round(latest));
    const [intPart, decPart] = rounded.split('.');
    const intFormatted = parsed.hasComma
      ? Number(intPart).toLocaleString('en-CA')
      : intPart;
    return `${parsed.prefix}${intFormatted}${decPart ? `.${decPart}` : ''}${parsed.suffix}`;
  });

  if (parsed.numeric === null) {
    return <>{value}</>;
  }
  return <motion.span>{formatted}</motion.span>;
}

export function DashboardKpiRow({ items, compact = false }: DashboardKpiRowProps) {
  const canHoverRef = useRef(false);

  useEffect(() => {
    canHoverRef.current =
      window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;
  }, []);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
      {items.map((item, index) => {
        const theme = ACCENT_MAP[item.accent];
        const Icon = getKpiIcon(item.label);
        const geo = buildSparklineGeometry(item.sparkline, 72, 26);
        const gradId = `kpi-spark-${item.id}`;
        const clampedProgress = Math.max(0, Math.min(100, Math.round(item.progressPct)));
        const isMoneyValue = item.value.includes('$');

        return (
          <motion.button
            key={item.id}
            type="button"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, delay: index * 0.03, ease: [0.22, 1, 0.36, 1] }}
            onClick={item.onClick}
            onMouseMove={(e) => {
              if (!canHoverRef.current) return;
              const rect = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
              e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
              e.currentTarget.style.setProperty('--specular-active', '1');
            }}
            onMouseLeave={(e) => {
              if (!canHoverRef.current) return;
              e.currentTarget.style.setProperty('--specular-active', '0');
            }}
            className={`mkt-specular-card group relative text-left os-panel pd-card-hover ${
              compact ? 'p-3.5' : 'p-4'
            } cursor-pointer`}
          >
            <div className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden">
              <div className="mkt-specular-surface absolute inset-0" />
            </div>

            <div className="relative z-10 flex flex-col justify-between h-full min-w-0">
              {/* Top Row: Eyebrow + Subtle Micro-Icon */}
              <div className="flex items-start justify-between gap-2 min-w-0">
                <p className="pd-eyebrow !text-[10px] !tracking-[0.07em] leading-snug min-w-0">
                  {item.label}
                </p>
                <span className="w-6 h-6 rounded-lg bg-[#161B22] border border-white/[0.06] flex items-center justify-center shrink-0">
                  <Icon className={`w-3.5 h-3.5 ${theme.iconClass}`} />
                </span>
              </div>

              {/* Oversized JetBrains Mono Value + Subtle Sparkline */}
              <div className="mt-2.5 flex items-end justify-between gap-2 min-w-0">
                <p
                  className={`font-mono-num tabular-nums text-[24px] xl:text-[26px] leading-none font-bold tracking-tight truncate min-w-0 ${
                    isMoneyValue ? 'text-emerald-400' : 'text-slate-50'
                  }`}
                >
                  <SpringKpiValue value={item.value} />
                </p>

                <svg
                  width="64"
                  height="24"
                  viewBox="0 0 72 26"
                  className="shrink-0 overflow-visible opacity-85"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={theme.gradStart} />
                      <stop offset="100%" stopColor="rgba(14, 17, 23, 0)" />
                    </linearGradient>
                  </defs>
                  <path d={geo.areaPath} fill={`url(#${gradId})`} />
                  <path
                    d={geo.linePath}
                    fill="none"
                    stroke={geo.hasData ? theme.stroke : 'rgba(148,163,184,0.25)'}
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {geo.hasData && (
                    <circle
                      cx={geo.endPoint.x}
                      cy={geo.endPoint.y}
                      r="2.5"
                      fill={theme.stroke}
                      stroke="#0E1117"
                      strokeWidth="1.2"
                    />
                  )}
                </svg>
              </div>

              {/* Clean Emerald / Zinc Delta Pill */}
              <div className="mt-2.5 min-w-0">
                <span
                  title={item.deltaText}
                  className={`inline-block max-w-full truncate align-middle px-2 py-0.5 rounded-full border text-[10px] font-mono-num font-medium ${theme.pillClass}`}
                >
                  {item.deltaText}
                </span>
              </div>

              {/* Minimal Progress Hairline */}
              <div className="mt-2.5 h-1 w-full rounded-full bg-white/[0.05] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${clampedProgress}%` }}
                  transition={{ duration: 0.4, delay: index * 0.04, ease: [0.22, 1, 0.36, 1] }}
                  className={`h-full rounded-full bg-gradient-to-r ${theme.barClass}`}
                />
              </div>

              <p className="mt-2 text-[11px] text-slate-500 leading-snug line-clamp-2">
                {item.caption}
              </p>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}
