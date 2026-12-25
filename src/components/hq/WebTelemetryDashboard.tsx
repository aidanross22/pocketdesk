'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  Cpu,
  Globe,
  Monitor,
  Radar,
  RefreshCw,
  Send,
  Smartphone,
  Tablet,
  Terminal,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import {
  SPATIAL_SPRING,
  SpatialCard,
  StatusBadge,
} from '@/components/ui/spatial';
import type {
  TelemetryBreakdownItem,
  TelemetryDashboardResponse,
  TelemetryTimeframe,
} from '@/lib/telemetryTypes';

const TIMEFRAMES: { id: TelemetryTimeframe; label: string }[] = [
  { id: '24h', label: '24H' },
  { id: '7d', label: '7D' },
  { id: '30d', label: '30D' },
  { id: '90d', label: '90D' },
];

function InlineSparkline({
  data,
  stroke,
  id,
}: {
  data: number[];
  stroke: string;
  id: string;
}) {
  const geo = useMemo(() => {
    const w = 68;
    const h = 24;
    const pts = data.length > 1 ? data : [0, ...data, 0];
    const max = Math.max(1, ...pts);
    const coords = pts.map((v, i) => ({
      x: (i / Math.max(1, pts.length - 1)) * w,
      y: h - 3 - (v / max) * (h - 6),
    }));
    const line = coords
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L ${w} ${h} L 0 ${h} Z`;
    return { line, area, end: coords[coords.length - 1] };
  }, [data]);

  return (
    <svg width="68" height="24" viewBox="0 0 68 24" className="shrink-0 overflow-visible" aria-hidden="true">
      <defs>
        <linearGradient id={`tel-sp-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={geo.area} fill={`url(#tel-sp-${id})`} />
      <path
        d={geo.line}
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={geo.end.x} cy={geo.end.y} r="2.2" fill={stroke} />
    </svg>
  );
}

function DeltaPill({ value, suffix = '%' }: { value: number; suffix?: string }) {
  const positive = value >= 0;
  const Icon = positive ? TrendingUp : TrendingDown;
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono-num text-[10px] font-semibold border ${
        positive
          ? 'bg-[#10B981]/10 border-[#10B981]/25 text-emerald-300'
          : 'bg-[#EF4444]/10 border-[#EF4444]/25 text-red-300'
      }`}
    >
      <Icon className="w-2.5 h-2.5" />
      {positive ? '+' : ''}
      {value}
      {suffix}
    </span>
  );
}

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

function TelemetryTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl bg-[#0A0B10]/92 backdrop-blur-xl border border-white/[0.14] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_16px_38px_-10px_rgba(0,0,0,0.9)] px-3 py-2 font-mono-num text-[11px] space-y-1">
      <p className="text-[10px] uppercase tracking-wider text-slate-400">
        {label}
      </p>
      {payload.map((entry, idx) => (
        <div key={`${entry.name}-${idx}`} className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-200">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: entry.color || '#00E5FF' }}
            />
            {entry.name}
          </span>
          <span className="font-bold text-white tabular-nums">
            {Number(entry.value ?? 0).toLocaleString('en-CA')}
          </span>
        </div>
      ))}
    </div>
  );
}

function BreakdownList({
  items,
  emptyLabel,
  accentColor,
}: {
  items: TelemetryBreakdownItem[];
  emptyLabel: string;
  accentColor: string;
}) {
  if (items.length === 0) {
    return (
      <p className="py-6 text-center font-mono-num text-[11px] text-slate-500">
        {emptyLabel}
      </p>
    );
  }
  return (
    <div className="space-y-1.5">
      {items.map((item) => (
        <div
          key={item.label}
          className="relative overflow-hidden rounded-lg bg-[#07080C] border border-white/[0.06] px-3 py-2 flex items-center justify-between gap-3 text-xs"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 opacity-20"
            style={{
              width: `${Math.max(4, item.sharePct)}%`,
              background: `linear-gradient(90deg, ${accentColor}, transparent)`,
            }}
          />
          <span className="relative z-10 font-mono-num text-[11px] text-slate-100 truncate">
            {item.label}
          </span>
          <span className="relative z-10 font-mono-num text-[11px] text-slate-300 tabular-nums shrink-0">
            {item.count.toLocaleString('en-CA')}{' '}
            <span className="text-slate-500 text-[10px]">({item.sharePct}%)</span>
          </span>
        </div>
      ))}
    </div>
  );
}

export function WebTelemetryDashboard() {
  const { hydrated, workspaceMode, pushToast } = usePocketDesk();
  const [siteId, setSiteId] = useState('getpocketdesk.ca');
  const [timeframe, setTimeframe] = useState<TelemetryTimeframe>('7d');
  const [data, setData] = useState<TelemetryDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendingTest, setSendingTest] = useState(false);
  const [breakdownTab, setBreakdownTab] = useState<'pages' | 'referrers' | 'utm'>('pages');

  const fetchTelemetry = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      try {
        const res = await fetch(
          `/api/telemetry?site_id=${encodeURIComponent(siteId)}&timeframe=${timeframe}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const json = (await res.json()) as TelemetryDashboardResponse;
        setData(json);
      } catch {
        // leave previous snapshot rendered
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [siteId, timeframe]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(
          `/api/telemetry?site_id=${encodeURIComponent(siteId)}&timeframe=${timeframe}`,
          { cache: 'no-store' }
        );
        if (!res.ok || !active) return;
        const json = (await res.json()) as TelemetryDashboardResponse;
        if (active) setData(json);
      } catch {
        // leave previous snapshot rendered
      } finally {
        if (active) setLoading(false);
      }
    })();
    const id = window.setInterval(() => {
      void fetchTelemetry(true);
    }, 15_000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [siteId, timeframe, fetchTelemetry]);

  async function handleSendTestSignal() {
    if (sendingTest) return;
    setSendingTest(true);
    try {
      const res = await fetch('/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'test_signal', site_id: siteId }),
      });
      if (res.ok) {
        const info = (await res.json()) as {
          storage?: 'supabase' | 'memory';
          insertedEvents?: number;
        };
        pushToast({
          tone: 'success',
          title: `Test Signal Received (${info.insertedEvents || 4} events)`,
          description:
            info.storage === 'supabase'
              ? 'Stored directly in Supabase site_events & site_web_vitals.'
              : 'Stored in live memory buffer (configure Supabase env vars for persistent storage).',
        });
        await fetchTelemetry(true);
      }
    } catch {
      pushToast({ tone: 'error', title: 'Could not send test signal' });
    } finally {
      setSendingTest(false);
    }
  }

  const isEmpty = !loading && (!data || data.totalEventsInStore === 0);
  const isTruck = workspaceMode === 'truck';

  const breakdownItems = useMemo(() => {
    if (!data) return [];
    if (breakdownTab === 'pages') return data.breakdowns.pages;
    if (breakdownTab === 'referrers') return data.breakdowns.referrers;
    return data.breakdowns.utmCampaigns;
  }, [data, breakdownTab]);

  return (
    <div className="space-y-4 max-w-[1480px] mx-auto">
      {/* CONTROL BAR & LIVE PULSE HEADER */}
      <SpatialCard className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#00E5FF]/10 border border-[#00E5FF]/30 flex items-center justify-center text-[#00E5FF]">
              <BarChart3 className="w-4 h-4" />
            </span>
            <div>
              <h1 className="font-mono-num text-base sm:text-lg font-bold tracking-[0.06em] text-white uppercase">
                Web Telemetry
              </h1>
              <p className="text-[11px] text-slate-400">
                Cookieless first-party traffic, conversion funnel &amp; Core Web Vitals.
              </p>
            </div>
          </div>

          <StatusBadge tone="emerald" pulse>
            LIVE · {data?.activeNow ?? 0} ACTIVE NOW
          </StatusBadge>

          {data && (
            <StatusBadge tone={data.storage === 'supabase' ? 'cyan' : 'slate'}>
              {data.storage === 'supabase' ? 'SUPABASE' : 'LIVE BUFFER'}
            </StatusBadge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Site Selector */}
          <div className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#07080C] border border-white/[0.1]">
            <Globe className="w-3.5 h-3.5 text-[#00E5FF] shrink-0" />
            <select
              value={siteId}
              aria-label="Filter by site"
              onChange={(e) => setSiteId(e.target.value)}
              className="bg-transparent font-mono-num text-[11px] text-slate-100 focus:outline-none cursor-pointer"
            >
              {(data?.availableSites || ['getpocketdesk.ca']).map((site) => (
                <option key={site} value={site} className="bg-[#0A0B10] text-slate-100">
                  {site}
                </option>
              ))}
            </select>
          </div>

          {/* Timeframe Switcher */}
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#07080C] border border-white/[0.09]">
            {TIMEFRAMES.map((tf) => {
              const active = timeframe === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`relative px-2.5 py-1 rounded-md font-mono-num text-[11px] font-semibold transition-colors cursor-pointer ${
                    active ? 'text-[#030305]' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="telemetry-timeframe-pill"
                      transition={SPATIAL_SPRING}
                      className="absolute inset-0 rounded-md bg-[#00E5FF] shadow-[0_0_12px_-2px_rgba(0,229,255,0.75)]"
                    />
                  )}
                  <span className="relative z-10">{tf.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void fetchTelemetry(false)}
            aria-label="Refresh telemetry"
            className="h-8 w-8 rounded-lg pd-btn-secondary inline-flex items-center justify-center cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#00E5FF]' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => void handleSendTestSignal()}
            disabled={sendingTest}
            className="h-8 px-3 rounded-lg pd-btn-secondary font-mono-num text-[11px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3 h-3 text-[#00E5FF]" />
            <span className="hidden sm:inline">Test Signal</span>
          </button>
        </div>
      </SpatialCard>

      {/* GRACEFUL EMPTY STATE: AWAITING FIRST SIGNAL */}
      {isEmpty ? (
        <SpatialCard className="p-10 sm:p-14 text-center space-y-4">
          <div className="relative w-16 h-16 mx-auto flex items-center justify-center">
            <span className="absolute inset-0 rounded-full border border-[#00E5FF]/35 animate-ping" />
            <span className="absolute inset-2 rounded-full border border-[#00E5FF]/50" />
            <Radar className="relative w-7 h-7 text-[#00E5FF]" />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-display text-lg font-bold text-white">
              Awaiting First Signal
            </h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
              No cookieless telemetry events recorded for{' '}
              <span className="font-mono-num text-slate-200">{siteId}</span> in this window yet.
              Visit the public site or fire a synthetic test signal to verify ingestion end-to-end.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => void handleSendTestSignal()}
              disabled={sendingTest}
              className="btn-cyan-core px-4 py-2 rounded-lg font-mono-num text-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingTest ? 'Emitting Signal...' : 'Send Test Signal'}
            </button>
          </div>
        </SpatialCard>
      ) : isTruck ? (
        /* TRUCK MODE: High-Contrast Condensed Summary View */
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <SpatialCard activeTone="emerald" className="p-5">
              <p className="font-mono-num text-xs uppercase tracking-wider text-emerald-300">
                Active Now
              </p>
              <p className="mt-2 font-mono-num tabular-nums text-5xl font-bold text-white">
                {data?.activeNow ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-300">Live in last 5 min</p>
            </SpatialCard>
            <SpatialCard activeTone="cyan" className="p-5">
              <p className="font-mono-num text-xs uppercase tracking-wider text-[#7CF0FF]">
                Today&apos;s Visitors
              </p>
              <p className="mt-2 font-mono-num tabular-nums text-5xl font-bold text-white">
                {data?.todaySummary.visitors ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-300">Unique cookieless sessions</p>
            </SpatialCard>
            <SpatialCard activeTone="amber" className="p-5">
              <p className="font-mono-num text-xs uppercase tracking-wider text-amber-300">
                Today&apos;s Conversions
              </p>
              <p className="mt-2 font-mono-num tabular-nums text-5xl font-bold text-white">
                {data?.todaySummary.conversions ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-300">CTA clicks &amp; form signups</p>
            </SpatialCard>
          </div>

          <SpatialCard className="p-5 space-y-3">
            <h2 className="font-mono-num text-xs uppercase tracking-wider text-slate-200">
              Latest High-Intent Signals
            </h2>
            {(data?.todaySummary.latestLeads.length ?? 0) === 0 ? (
              <p className="text-sm text-slate-300">
                No conversion clicks or lead forms yet today.
              </p>
            ) : (
              <div className="divide-y divide-white/[0.08]">
                {data?.todaySummary.latestLeads.map((ev) => (
                  <div key={ev.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-mono-num text-sm font-bold text-[#00E5FF]">
                        {ev.event_type.toUpperCase()}
                      </p>
                      <p className="text-xs text-slate-300">
                        {ev.path} · {ev.device_type} · {ev.country || 'Local'}
                      </p>
                    </div>
                    <span className="font-mono-num text-xs text-slate-300">
                      {new Date(ev.created_at).toLocaleTimeString('en-CA', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </SpatialCard>
        </div>
      ) : (
        /* DESK MODE: Full Telemetry Dashboard */
        <>
          {/* TOP 4-COLUMN KPI TELEMETRY STRIP */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                id: 'visitors',
                label: 'Unique Visitors',
                display: (data?.kpis.uniqueVisitors.value ?? 0).toLocaleString('en-CA'),
                delta: data?.kpis.uniqueVisitors.deltaPct ?? 0,
                spark: data?.kpis.uniqueVisitors.sparkline ?? [],
                stroke: '#00E5FF',
                accent: 'text-[#00E5FF]',
              },
              {
                id: 'pageviews',
                label: 'Total Pageviews',
                display: (data?.kpis.totalPageviews.value ?? 0).toLocaleString('en-CA'),
                delta: data?.kpis.totalPageviews.deltaPct ?? 0,
                spark: data?.kpis.totalPageviews.sparkline ?? [],
                stroke: '#7C3AED',
                accent: 'text-[#A78BFA]',
              },
              {
                id: 'conversion',
                label: 'Conversion Rate',
                display: `${data?.kpis.conversionRate.value ?? 0}%`,
                delta: data?.kpis.conversionRate.deltaPct ?? 0,
                spark: data?.kpis.conversionRate.sparkline ?? [],
                stroke: '#10B981',
                accent: 'text-[#10B981]',
                deltaSuffix: 'pp',
              },
              {
                id: 'engagement',
                label: 'Sandbox Engagement',
                display: `${data?.kpis.sandboxEngagement.value ?? 0}%`,
                delta: data?.kpis.sandboxEngagement.deltaPct ?? 0,
                spark: data?.kpis.sandboxEngagement.sparkline ?? [],
                stroke: '#00E5FF',
                accent: 'text-[#7CF0FF]',
                deltaSuffix: 'pp',
              },
            ].map((kpi) => (
              <SpatialCard key={kpi.id} className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[10px] uppercase tracking-[0.09em] text-slate-400">
                    {kpi.label}
                  </span>
                  <DeltaPill value={kpi.delta} suffix={kpi.deltaSuffix} />
                </div>
                <div className="mt-3 flex items-end justify-between gap-3">
                  <span
                    className={`font-mono-num tabular-nums text-2xl xl:text-[28px] font-bold leading-none ${kpi.accent}`}
                  >
                    {kpi.display}
                  </span>
                  <InlineSparkline data={kpi.spark} stroke={kpi.stroke} id={kpi.id} />
                </div>
              </SpatialCard>
            ))}
          </div>

          {/* PRIMARY TRAFFIC & CONVERSION GRAPH (RECHARTS DUAL-SERIES AREACHART) */}
          <SpatialCard className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#00E5FF]">
                  {'// TRAFFIC & CONVERSION TELEMETRY'}
                </p>
                <h2 className="font-display text-sm font-bold text-white mt-0.5">
                  Unique Visitors vs. High-Intent Conversions ({timeframe.toUpperCase()})
                </h2>
              </div>
              <div className="flex items-center gap-4 font-mono-num text-[10px] text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 rounded bg-[#00E5FF]" />
                  Unique Visitors
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-0.5 rounded bg-[#10B981]" />
                  Conversions
                </span>
              </div>
            </div>

            <div className="h-[270px] w-full min-w-0">
              {hydrated && data ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={data.series}
                    margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="telVisitorsFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#00E5FF" stopOpacity={0.32} />
                        <stop offset="100%" stopColor="#00E5FF" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="telConvFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10B981" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      stroke="rgba(255,255,255,0.05)"
                      strokeDasharray="3 4"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748B', fontSize: 10, fontFamily: 'JetBrains Mono, monospace' }}
                    />
                    <Tooltip content={<TelemetryTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="visitors"
                      name="Unique Visitors"
                      stroke="#00E5FF"
                      strokeWidth={2}
                      fill="url(#telVisitorsFill)"
                    />
                    <Area
                      type="monotone"
                      dataKey="conversions"
                      name="Conversions"
                      stroke="#10B981"
                      strokeWidth={2}
                      fill="url(#telConvFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full rounded-xl skeleton-shimmer" />
              )}
            </div>
          </SpatialCard>

          {/* CONVERSION FUNNEL (7) & CORE WEB VITALS HUD (5) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <SpatialCard className="lg:col-span-7 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#7C3AED]">
                    {'// INTERACTIVE CONVERSION FUNNEL'}
                  </p>
                  <h2 className="font-display text-sm font-bold text-white mt-0.5">
                    Visitor Journey &amp; Drop-Off
                  </h2>
                </div>
                <StatusBadge tone="violet">SESSION-DEDUPED</StatusBadge>
              </div>

              <div className="space-y-3">
                {(data?.funnel || []).map((step, idx) => {
                  const colors = [
                    'from-[#00E5FF] to-[#0284C7]',
                    'from-[#7C3AED] to-[#00E5FF]',
                    'from-[#00E5FF] to-[#10B981]',
                    'from-[#10B981] to-emerald-300',
                  ];
                  return (
                    <div key={step.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-200 flex items-center gap-2">
                          <span className="font-mono-num text-[10px] text-slate-500">
                            0{idx + 1}
                          </span>
                          {step.label}
                        </span>
                        <span className="font-mono-num text-[11px] text-slate-300 tabular-nums">
                          <strong className="text-white">
                            {step.count.toLocaleString('en-CA')}
                          </strong>{' '}
                          <span className="text-slate-500">({step.pctOfTop}%)</span>
                          {idx > 0 && (
                            <span className="ml-2 text-[#00E5FF] text-[10px]">
                              {step.stepRate}% conv
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#07080C] border border-white/[0.06] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(step.count > 0 ? 4 : 0, step.pctOfTop)}%` }}
                          transition={{ duration: 0.45, delay: idx * 0.05 }}
                          className={`h-full rounded-full bg-gradient-to-r ${colors[idx % colors.length]}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </SpatialCard>

            <SpatialCard className="lg:col-span-5 p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-mono-num text-[10px] uppercase tracking-[0.12em] text-[#10B981]">
                    {'// CORE WEB VITALS · P75'}
                  </p>
                  <h2 className="font-display text-sm font-bold text-white mt-0.5 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-[#10B981]" />
                    Performance Diagnostics
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(data?.vitals || []).map((v) => {
                  const tone =
                    v.rating === 'good'
                      ? 'emerald'
                      : v.rating === 'needs-improvement'
                      ? 'amber'
                      : v.rating === 'poor'
                      ? 'red'
                      : 'slate';
                  const tagText =
                    v.rating === 'good'
                      ? 'GOOD'
                      : v.rating === 'needs-improvement'
                      ? 'WARN'
                      : v.rating === 'poor'
                      ? 'POOR'
                      : 'NO DATA';
                  return (
                    <div
                      key={v.metric}
                      className="rounded-xl bg-[#07080C] border border-white/[0.07] p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-num text-xs font-bold text-white">
                          {v.metric}
                        </span>
                        <StatusBadge tone={tone}>{tagText}</StatusBadge>
                      </div>
                      <p className="font-mono-num tabular-nums text-xl font-bold text-white leading-none">
                        {v.p75 === null ? '—' : `${v.p75}${v.unit}`}
                      </p>
                      <p className="font-mono-num text-[9.5px] text-slate-500">
                        {v.target} · {v.samples} samples
                      </p>
                    </div>
                  );
                })}
              </div>
            </SpatialCard>
          </div>

          {/* 3-COLUMN BREAKDOWN GRID & LIVE EVENT TERMINAL */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* 1. Top Pages, Referrers, UTM */}
            <SpatialCard className="p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-200">
                  Acquisition
                </h3>
                <div className="inline-flex p-0.5 rounded-lg bg-[#07080C] border border-white/[0.08]">
                  {(
                    [
                      { id: 'pages', label: 'Pages' },
                      { id: 'referrers', label: 'Ref' },
                      { id: 'utm', label: 'UTM' },
                    ] as const
                  ).map((t) => {
                    const active = breakdownTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setBreakdownTab(t.id)}
                        className={`relative px-2 py-0.5 rounded-md font-mono-num text-[10px] font-semibold cursor-pointer ${
                          active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="telemetry-acq-tab"
                            transition={SPATIAL_SPRING}
                            className="absolute inset-0 rounded-md bg-[#11131B] border border-[#00E5FF]/35"
                          />
                        )}
                        <span className="relative z-10">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <BreakdownList
                items={breakdownItems}
                emptyLabel="No attribution records in window."
                accentColor={breakdownTab === 'utm' ? '#7C3AED' : '#00E5FF'}
              />
            </SpatialCard>

            {/* 2. Audience & Tech Breakdown */}
            <SpatialCard className="p-4 space-y-3">
              <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-200 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-[#7C3AED]" />
                Audience &amp; Tech
              </h3>

              <div className="grid grid-cols-3 gap-2">
                {(['desktop', 'mobile', 'tablet'] as const).map((dev) => {
                  const found = data?.breakdowns.devices.find((d) => d.label === dev);
                  const Icon =
                    dev === 'desktop' ? Monitor : dev === 'mobile' ? Smartphone : Tablet;
                  return (
                    <div
                      key={dev}
                      className="rounded-lg bg-[#07080C] border border-white/[0.06] p-2.5 text-center space-y-1"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#00E5FF] mx-auto" />
                      <p className="font-mono-num text-sm font-bold text-white tabular-nums">
                        {found?.sharePct ?? 0}%
                      </p>
                      <p className="font-mono-num text-[9px] uppercase text-slate-500">
                        {dev}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1.5 pt-1">
                <p className="font-mono-num text-[9.5px] uppercase tracking-wider text-slate-500">
                  Top Browsers &amp; OS
                </p>
                <BreakdownList
                  items={[
                    ...(data?.breakdowns.browsers.slice(0, 3) || []),
                    ...(data?.breakdowns.os.slice(0, 2) || []),
                  ]}
                  emptyLabel="No client agent telemetry yet."
                  accentColor="#10B981"
                />
              </div>
            </SpatialCard>

            {/* 3. Live Event Stream Terminal */}
            <SpatialCard className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-mono-num text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-200 flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-[#10B981]" />
                  Live Event Stream
                </h3>
                <span className="font-mono-num text-[9.5px] text-slate-500">
                  LAST 15
                </span>
              </div>

              <div className="rounded-lg bg-[#030305] border border-white/[0.07] p-2.5 max-h-[250px] overflow-y-auto space-y-1.5 font-mono-num text-[10.5px]">
                {(data?.recentEvents || []).map((ev) => {
                  const timeStr = new Date(ev.created_at).toLocaleTimeString('en-CA', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false,
                  });
                  const colorCls =
                    ev.event_type === 'cta_founding_click' || ev.event_type === 'lead_submitted'
                      ? 'text-[#10B981]'
                      : ev.event_type === 'sandbox_triggered' || ev.event_type === 'mode_toggled'
                      ? 'text-[#00E5FF]'
                      : 'text-slate-300';
                  return (
                    <div
                      key={ev.id}
                      className="leading-snug py-0.5 border-b border-white/[0.04] last:border-b-0 truncate"
                      title={`${ev.event_type} · ${ev.path} · ${ev.device_type}`}
                    >
                      <span className="text-slate-600 mr-1.5">[{timeStr}]</span>
                      <span className={`font-semibold ${colorCls}`}>
                        {ev.event_type.toUpperCase()}
                      </span>
                      <span className="text-slate-500">
                        {' '}
                        · {ev.path} · {ev.device_type} · {ev.country || '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </SpatialCard>
          </div>
        </>
      )}
    </div>
  );
}
