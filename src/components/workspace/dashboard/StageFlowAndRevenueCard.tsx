'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Share2 } from 'lucide-react';
import { buildSmoothSvgPath } from './dashboardUtils';

export interface StageStep {
  id: string;
  label: string;
  count: number;
  subtext: string;
  accent: 'emerald' | 'teal' | 'violet' | 'indigo' | 'emerald_solid';
  onClick?: () => void;
}

export interface RevenuePoint {
  label: string;
  primary: number; // HQ: MRR / Client: Gained or Booked Revenue
  secondary: number; // HQ: Rescued Client Revenue / Client: Sent Estimates Value
}

interface StageFlowAndRevenueCardProps {
  isHQ: boolean;
  title: string;
  chartTitle: string;
  primarySeriesLabel: string;
  secondarySeriesLabel: string;
  stages: StageStep[];
  series: RevenuePoint[];
  emptyChartCtaLabel: string;
  onEmptyChartCta: () => void;
  onOpenValueReport?: () => void;
}

const STAGE_STYLES: Record<
  StageStep['accent'],
  { bg: string; border: string; widthPct: number }
> = {
  teal: {
    bg: 'from-[#00E5FF]/18 via-[#00E5FF]/8 to-transparent',
    border: 'border-[#00E5FF]/35',
    widthPct: 100,
  },
  indigo: {
    bg: 'from-[#7C3AED]/22 via-[#00E5FF]/10 to-transparent',
    border: 'border-[#7C3AED]/40',
    widthPct: 86,
  },
  violet: {
    bg: 'from-[#7C3AED]/28 via-[#7C3AED]/10 to-transparent',
    border: 'border-[#7C3AED]/50',
    widthPct: 74,
  },
  emerald: {
    bg: 'from-[#00E5FF]/18 via-[#10B981]/12 to-transparent',
    border: 'border-[#10B981]/40',
    widthPct: 62,
  },
  emerald_solid: {
    bg: 'from-[#10B981]/28 via-[#10B981]/12 to-transparent',
    border: 'border-[#10B981]/55',
    widthPct: 52,
  },
};

export function StageFlowAndRevenueCard({
  isHQ,
  title,
  chartTitle,
  primarySeriesLabel,
  secondarySeriesLabel,
  stages,
  series,
  emptyChartCtaLabel,
  onEmptyChartCta,
  onOpenValueReport,
}: StageFlowAndRevenueCardProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const chart = useMemo(() => {
    const W = 440;
    const H = 195;
    const padL = 12;
    const padR = 12;
    const padT = 26;
    const padB = 26;
    const usableW = W - padL - padR;
    const usableH = H - padT - padB;

    const maxVal = Math.max(
      0,
      ...series.map((p) => Math.max(p.primary, p.secondary))
    );
    const hasData = maxVal > 0;
    const scaleMax = hasData ? maxVal * 1.18 : 100;

    const mapPoints = (getter: (p: RevenuePoint) => number) =>
      series.map((p, i) => {
        const x =
          series.length > 1
            ? padL + (i / (series.length - 1)) * usableW
            : padL + usableW / 2;
        const val = getter(p);
        const y = hasData
          ? padT + (1 - val / scaleMax) * usableH
          : H - padB - 6;
        return { x, y, val, label: p.label };
      });

    const primaryPts = mapPoints((p) => p.primary);
    const secondaryPts = mapPoints((p) => p.secondary);

    const primaryLine = buildSmoothSvgPath(primaryPts);
    const secondaryLine = buildSmoothSvgPath(secondaryPts);

    const baselineY = H - padB;
    const primaryArea =
      primaryPts.length > 1
        ? `${primaryLine} L ${primaryPts[primaryPts.length - 1].x.toFixed(
            1
          )} ${baselineY} L ${primaryPts[0].x.toFixed(1)} ${baselineY} Z`
        : '';
    const secondaryArea =
      secondaryPts.length > 1
        ? `${secondaryLine} L ${secondaryPts[secondaryPts.length - 1].x.toFixed(
            1
          )} ${baselineY} L ${secondaryPts[0].x.toFixed(1)} ${baselineY} Z`
        : '';

    const gridLines = [0.25, 0.5, 0.75, 1].map((ratio) => padT + ratio * usableH);

    return {
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      baselineY,
      hasData,
      primaryPts,
      secondaryPts,
      primaryLine,
      secondaryLine,
      primaryArea,
      secondaryArea,
      gridLines,
    };
  }, [series]);

  const activeIdx =
    hoveredIdx !== null
      ? hoveredIdx
      : Math.max(0, chart.primaryPts.length - 1);
  const activePoint = chart.primaryPts[activeIdx];
  const activeSecondary = chart.secondaryPts[activeIdx];

  return (
    <section className="os-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-slate-100">
          {title}
        </h3>
        {!isHQ && onOpenValueReport && (
          <button
            type="button"
            onClick={onOpenValueReport}
            className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-medium text-emerald-300 inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Share2 className="w-3 h-3" />
            Value Report
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Left: 5-Stage Tapered Stack */}
        <div className="lg:col-span-5 space-y-2">
          {stages.map((stage, idx) => {
            const st = STAGE_STYLES[stage.accent];
            return (
              <motion.div
                key={stage.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={stage.onClick}
                  style={{ width: `${st.widthPct}%` }}
                  className={`group text-left rounded-xl bg-gradient-to-r ${st.bg} border ${st.border} px-3 py-2 transition-all hover:brightness-125 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] cursor-pointer min-w-[165px]`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {stage.label}
                    </span>
                    <span className="font-mono-num tabular-nums text-xs font-bold text-white shrink-0">
                      {stage.count}
                    </span>
                  </div>
                  <p className="text-[10px] font-mono-num tabular-nums text-slate-300/80 truncate mt-0.5">
                    {stage.subtext}
                  </p>
                </button>
                {idx < stages.length - 1 && (
                  <ArrowRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                )}
              </motion.div>
            );
          })}
        </div>

        {/* Right: Luminous Pure SVG Revenue & Forecast Area Chart */}
        <div className="lg:col-span-7 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <p className="text-[10px] font-mono-num uppercase tracking-[0.14em] text-slate-400">
              {chartTitle}
            </p>
            {chart.hasData && activePoint && (
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[#090B12]/90 backdrop-blur-md border border-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] text-[11px] font-mono-num tabular-nums">
                <span className="text-slate-400">{activePoint.label}:</span>
                <span className="text-emerald-400 font-semibold">
                  ${activePoint.val.toLocaleString()}
                </span>
                {activeSecondary && activeSecondary.val > 0 && (
                  <span className="text-sky-300">
                    / ${activeSecondary.val.toLocaleString()}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="relative rounded-xl bg-[#07080D]/85 border border-white/[0.08] p-3">
            {/* Optical-glass floating hover tooltip */}
            {chart.hasData && hoveredIdx !== null && activePoint && (
              <div
                style={{
                  left: `${Math.min(Math.max((activePoint.x / chart.W) * 100, 14), 86)}%`,
                }}
                className="pointer-events-none absolute top-2 -translate-x-1/2 z-10 px-2.5 py-1.5 rounded-xl bg-[#11131D]/90 backdrop-blur-xl border border-sky-400/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_10px_24px_-8px_rgba(0,0,0,0.7)] text-[10px] font-mono-num tabular-nums whitespace-nowrap"
              >
                <p className="text-slate-400 mb-0.5">{activePoint.label}</p>
                <p className="text-emerald-300 font-semibold">
                  {primarySeriesLabel}: ${activePoint.val.toLocaleString()}
                </p>
                {activeSecondary && (
                  <p className="text-sky-300">
                    {secondarySeriesLabel}: ${activeSecondary.val.toLocaleString()}
                  </p>
                )}
              </div>
            )}

            <svg
              viewBox={`0 0 ${chart.W} ${chart.H}`}
              className="w-full h-[185px] overflow-visible"
              role="img"
              aria-label={chartTitle}
            >
              <defs>
                <linearGradient id="rev-primary-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(16, 185, 129, 0.36)" />
                  <stop offset="100%" stopColor="rgba(16, 185, 129, 0.0)" />
                </linearGradient>
                <linearGradient id="rev-secondary-grad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(56, 189, 248, 0.3)" />
                  <stop offset="100%" stopColor="rgba(37, 99, 235, 0.0)" />
                </linearGradient>
              </defs>

              {/* Horizontal gridlines */}
              {chart.gridLines.map((y, idx) => (
                <line
                  key={idx}
                  x1={chart.padL}
                  y1={y}
                  x2={chart.W - chart.padR}
                  y2={y}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 4"
                />
              ))}

              {/* Vertical guide for active hovered point */}
              {chart.hasData && activePoint && (
                <line
                  x1={activePoint.x}
                  y1={chart.padT}
                  x2={activePoint.x}
                  y2={chart.baselineY}
                  stroke="rgba(56,189,248,0.42)"
                  strokeDasharray="2 3"
                />
              )}

              {/* Area Fills */}
              {chart.hasData && chart.secondaryArea && (
                <path d={chart.secondaryArea} fill="url(#rev-secondary-grad)" />
              )}
              {chart.hasData && chart.primaryArea && (
                <path d={chart.primaryArea} fill="url(#rev-primary-grad)" />
              )}

              {/* Secondary Line (Sky Blue luminous glow + dashed stroke) */}
              {chart.hasData && (
                <path
                  d={chart.secondaryLine}
                  fill="none"
                  stroke="#38BDF8"
                  strokeOpacity="0.2"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
              )}
              <path
                d={chart.secondaryLine}
                fill="none"
                stroke={chart.hasData ? '#38BDF8' : 'rgba(148,163,184,0.2)'}
                strokeWidth="2"
                strokeDasharray={chart.hasData ? '5 4' : undefined}
                strokeLinecap="round"
              />

              {/* Primary Line (Emerald luminous glow + crisp top stroke) */}
              {chart.hasData && (
                <path
                  d={chart.primaryLine}
                  fill="none"
                  stroke="#10B981"
                  strokeOpacity="0.24"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
              )}
              <path
                d={chart.primaryLine}
                fill="none"
                stroke={chart.hasData ? '#10B981' : 'rgba(148,163,184,0.28)'}
                strokeWidth="2.4"
                strokeLinecap="round"
              />

              {/* Interactive Hover Targets & Dots */}
              {chart.primaryPts.map((pt, idx) => {
                const sec = chart.secondaryPts[idx];
                const isActive = idx === activeIdx;
                return (
                  <g
                    key={pt.label}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={pt.x - 24}
                      y={chart.padT}
                      width="48"
                      height={chart.baselineY - chart.padT}
                      fill="transparent"
                    />
                    {chart.hasData && sec && (
                      <circle
                        cx={sec.x}
                        cy={sec.y}
                        r={isActive ? 4.2 : 2.6}
                        fill="#38BDF8"
                        stroke="#07080D"
                        strokeWidth="1.5"
                      />
                    )}
                    {chart.hasData && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isActive ? 5 : 3.1}
                        fill="#10B981"
                        stroke="#07080D"
                        strokeWidth="1.5"
                      />
                    )}
                    <text
                      x={pt.x}
                      y={chart.H - 6}
                      textAnchor="middle"
                      fill={isActive ? '#E2E8F0' : '#64748B'}
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Clean Zero-Data Overlay with subtle radial glow backdrop */}
            {!chart.hasData && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090B10]/90 rounded-xl p-4 text-center overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 -top-10 h-28 bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.12),transparent_70%)]"
                />
                <p className="relative text-xs font-semibold text-slate-200 tracking-[-0.02em]">
                  No revenue activity recorded yet
                </p>
                <p className="relative text-[11px] text-slate-500 mt-1 max-w-xs">
                  {isHQ
                    ? 'Provision a client sub-account or log a demo to populate your MRR & rescued revenue curve.'
                    : 'Book a job or send an estimate to populate your revenue outlook.'}
                </p>
                <button
                  type="button"
                  onClick={onEmptyChartCta}
                  className="relative mt-3 px-3.5 py-1.5 rounded-lg os-btn-primary text-[11px] cursor-pointer"
                >
                  {emptyChartCtaLabel}
                </button>
              </div>
            )}
          </div>

          {/* Legend */}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 rounded-full bg-emerald-400" />
              {primarySeriesLabel}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 border-t border-dashed border-sky-400" />
              {secondarySeriesLabel}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
