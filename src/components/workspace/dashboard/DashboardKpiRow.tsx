'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { motion, useSpring, useTransform } from 'motion/react';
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
    gradStart: 'rgba(16, 185, 129, 0.36)',
    barClass: 'from-emerald-500 to-teal-300',
    deltaClass: 'text-emerald-400',
    borderHover: 'hover:border-emerald-500/40',
    glowClass: 'bg-emerald-500/12',
  },
  violet: {
    // Primary OS brand slot aligned with Sky Blue -> Royal Blue (subtle violet sheen reserved for AI)
    stroke: '#38BDF8',
    gradStart: 'rgba(37, 99, 235, 0.38)',
    barClass: 'from-blue-600 to-sky-400',
    deltaClass: 'text-sky-300',
    borderHover: 'hover:border-sky-400/40',
    glowClass: 'bg-blue-500/12',
  },
  cyan: {
    stroke: '#38BDF8',
    gradStart: 'rgba(56, 189, 248, 0.34)',
    barClass: 'from-sky-400 to-emerald-400',
    deltaClass: 'text-sky-300',
    borderHover: 'hover:border-sky-400/40',
    glowClass: 'bg-sky-500/12',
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
    stiffness: 115,
    damping: 22,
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
            className={`mkt-specular-card group relative text-left os-panel pd-card-hover ${theme.borderHover} ${
              compact ? 'p-3.5' : 'p-4'
            } cursor-pointer`}
          >
            {/* Inner clipped glow + cursor-tracking specular surface */}
            <div className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden">
              <div className="mkt-specular-surface absolute inset-0" />
              <div
                className={`absolute -top-10 -right-10 w-24 h-24 rounded-full blur-2xl opacity-55 group-hover:opacity-90 transition-opacity ${theme.glowClass}`}
              />
            </div>

            <div className="relative z-10">
              <p className="pd-eyebrow">{item.label}</p>

              <div className="mt-1.5 flex items-end justify-between gap-2">
                <p className="font-mono-num tabular-nums text-2xl font-bold text-slate-50 tracking-tight truncate">
                  <SpringKpiValue value={item.value} />
                </p>

                {/* Mini Glowing Sparkline */}
                <svg
                  width="76"
                  height="28"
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
                  {geo.hasData && (
                    <path
                      d={geo.linePath}
                      fill="none"
                      stroke={theme.stroke}
                      strokeOpacity="0.25"
                      strokeWidth="5.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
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
                      r="3"
                      fill={theme.stroke}
                      stroke="#11131D"
                      strokeWidth="1.2"
                    />
                  )}
                </svg>
              </div>

              <p className={`text-[11px] font-medium mt-1 tabular-nums leading-snug ${theme.deltaClass}`}>
                {item.deltaText}
              </p>

              {/* Progress bar */}
              <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${clampedProgress}%` }}
                  transition={{ duration: 0.45, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className={`h-full rounded-full bg-gradient-to-r ${theme.barClass}`}
                />
              </div>

              <p className="mt-2 text-[11px] text-slate-400 leading-snug">{item.caption}</p>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}
