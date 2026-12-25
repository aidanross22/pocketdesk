import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import type {
  TelemetryBreakdownItem,
  TelemetryDashboardResponse,
  TelemetryDeviceType,
  TelemetryEventRecord,
  TelemetrySeriesPoint,
  TelemetryTimeframe,
  TelemetryVitalName,
  TelemetryVitalRating,
  TelemetryVitalRecord,
  TelemetryVitalSummary,
} from '@/lib/telemetryTypes';

const DEFAULT_SITE_ID = 'getpocketdesk.ca';
const MAX_MEMORY_EVENTS = 5000;
const MAX_MEMORY_VITALS = 2000;

interface TelemetryGlobalStore {
  __pdTelemetryEvents?: TelemetryEventRecord[];
  __pdTelemetryVitals?: TelemetryVitalRecord[];
}

const g = globalThis as unknown as TelemetryGlobalStore;
if (!g.__pdTelemetryEvents) g.__pdTelemetryEvents = [];
if (!g.__pdTelemetryVitals) g.__pdTelemetryVitals = [];

const BOT_UA_PATTERN =
  /(bot|crawler|spider|slurp|mediapartners|facebookexternalhit|whatsapp|bingpreview|lighthouse|gtmetrix|pingdom|uptimerobot|headlesschrome|phantomjs|puppeteer|playwright)/i;

const VALID_VITALS = new Set<TelemetryVitalName>([
  'LCP',
  'INP',
  'CLS',
  'FCP',
  'TTFB',
]);

const CONVERSION_EVENTS = new Set(['cta_founding_click', 'lead_submitted']);
const ENGAGED_EVENTS = new Set([
  'sandbox_triggered',
  'mode_toggled',
  'command_k_opened',
]);

function getSupabaseCreds(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ''), key };
}

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) {
    const first = fwd.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || '0.0.0.0';
}

function computeDailySessionHash(ip: string, ua: string): string {
  const day = new Date().toISOString().slice(0, 10);
  const salt =
    process.env.TELEMETRY_SALT?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    'pocketdesk-cookieless-telemetry-v1';
  return crypto
    .createHash('sha256')
    .update(`${ip}|${ua}|${day}|${salt}`)
    .digest('hex')
    .slice(0, 32);
}

function parseDeviceType(ua: string): TelemetryDeviceType {
  if (/(ipad|tablet|(android(?!.*mobile)))/i.test(ua)) return 'tablet';
  if (/(mobi|iphone|ipod|android.*mobile|windows phone)/i.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

function parseBrowser(ua: string): string {
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/OPR\/|Opera/i.test(ua)) return 'Opera';
  if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) return 'Chrome';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari';
  return 'Other';
}

function parseOs(ua: string): string {
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Linux/i.test(ua)) return 'Linux';
  return 'Other';
}

function extractCountry(req: NextRequest): string | null {
  const raw =
    req.headers.get('x-vercel-ip-country') ||
    req.headers.get('cf-ipcountry') ||
    req.headers.get('x-appengine-country') ||
    req.headers.get('x-country-code');
  const cleaned = raw?.trim().toUpperCase();
  if (!cleaned || cleaned === 'XX' || cleaned === 'ZZ' || cleaned.length !== 2) {
    return null;
  }
  return cleaned;
}

function sanitizePath(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const trimmed = raw.trim().split('?')[0].slice(0, 180);
  if (!trimmed.startsWith('/')) return `/${trimmed}`;
  return trimmed || '/';
}

function isInternalPath(path: string): boolean {
  return (
    path.startsWith('/hq') ||
    path.startsWith('/api') ||
    path.startsWith('/_next')
  );
}

function normalizeSiteId(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_SITE_ID;
  const cleaned = raw.trim().toLowerCase().slice(0, 80);
  return cleaned || DEFAULT_SITE_ID;
}

function rateVital(metric: TelemetryVitalName, val: number): TelemetryVitalRating {
  if (metric === 'LCP') return val <= 2500 ? 'good' : val <= 4000 ? 'needs-improvement' : 'poor';
  if (metric === 'INP') return val <= 200 ? 'good' : val <= 500 ? 'needs-improvement' : 'poor';
  if (metric === 'CLS') return val <= 0.1 ? 'good' : val <= 0.25 ? 'needs-improvement' : 'poor';
  if (metric === 'FCP') return val <= 1800 ? 'good' : val <= 3000 ? 'needs-improvement' : 'poor';
  // TTFB
  return val <= 800 ? 'good' : val <= 1800 ? 'needs-improvement' : 'poor';
}

function cleanMetadata(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const entries = Object.entries(raw as Record<string, unknown>).slice(0, 12);
  const out: Record<string, unknown> = {};
  for (const [k, v] of entries) {
    const key = k.slice(0, 40);
    if (typeof v === 'string') out[key] = v.slice(0, 180);
    else if (typeof v === 'number' && Number.isFinite(v)) out[key] = v;
    else if (typeof v === 'boolean') out[key] = v;
  }
  return out;
}

async function persistEvent(row: TelemetryEventRecord): Promise<'supabase' | 'memory'> {
  const sb = getSupabaseCreds();
  if (sb) {
    try {
      const res = await fetch(`${sb.url}/rest/v1/site_events`, {
        method: 'POST',
        headers: {
          apikey: sb.key,
          Authorization: `Bearer ${sb.key}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          site_id: row.site_id,
          session_hash: row.session_hash,
          event_type: row.event_type,
          path: row.path,
          referrer: row.referrer,
          utm_source: row.utm_source,
          utm_medium: row.utm_medium,
          utm_campaign: row.utm_campaign,
          device_type: row.device_type,
          browser: row.browser,
          os: row.os,
          country: row.country,
          metadata: row.metadata,
          created_at: row.created_at,
        }),
        cache: 'no-store',
      });
      if (res.ok) return 'supabase';
    } catch {
      // fall through to bounded in-memory ring buffer
    }
  }
  g.__pdTelemetryEvents!.push(row);
  if (g.__pdTelemetryEvents!.length > MAX_MEMORY_EVENTS) {
    g.__pdTelemetryEvents = g.__pdTelemetryEvents!.slice(-MAX_MEMORY_EVENTS);
  }
  return 'memory';
}

async function persistVital(row: TelemetryVitalRecord): Promise<'supabase' | 'memory'> {
  const sb = getSupabaseCreds();
  if (sb) {
    try {
      const res = await fetch(`${sb.url}/rest/v1/site_web_vitals`, {
        method: 'POST',
        headers: {
          apikey: sb.key,
          Authorization: `Bearer ${sb.key}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          site_id: row.site_id,
          path: row.path,
          metric_name: row.metric_name,
          value: row.value,
          rating: row.rating,
          created_at: row.created_at,
        }),
        cache: 'no-store',
      });
      if (res.ok) return 'supabase';
    } catch {
      // fall through to bounded in-memory ring buffer
    }
  }
  g.__pdTelemetryVitals!.push(row);
  if (g.__pdTelemetryVitals!.length > MAX_MEMORY_VITALS) {
    g.__pdTelemetryVitals = g.__pdTelemetryVitals!.slice(-MAX_MEMORY_VITALS);
  }
  return 'memory';
}

async function loadTelemetryRows(
  siteId: string,
  sinceIso: string
): Promise<{
  events: TelemetryEventRecord[];
  vitals: TelemetryVitalRecord[];
  availableSites: string[];
  storage: 'supabase' | 'memory';
}> {
  const sb = getSupabaseCreds();
  if (sb) {
    try {
      const encodedSite = encodeURIComponent(siteId);
      const encodedSince = encodeURIComponent(sinceIso);
      const [evRes, vtRes] = await Promise.all([
        fetch(
          `${sb.url}/rest/v1/site_events?select=*&site_id=eq.${encodedSite}&created_at=gte.${encodedSince}&order=created_at.desc&limit=5000`,
          {
            headers: { apikey: sb.key, Authorization: `Bearer ${sb.key}` },
            cache: 'no-store',
          }
        ),
        fetch(
          `${sb.url}/rest/v1/site_web_vitals?select=*&site_id=eq.${encodedSite}&created_at=gte.${encodedSince}&order=created_at.desc&limit=2000`,
          {
            headers: { apikey: sb.key, Authorization: `Bearer ${sb.key}` },
            cache: 'no-store',
          }
        ),
      ]);
      if (evRes.ok && vtRes.ok) {
        const events = (await evRes.json()) as TelemetryEventRecord[];
        const vitals = (await vtRes.json()) as TelemetryVitalRecord[];
        const sites = new Set<string>([DEFAULT_SITE_ID, siteId]);
        events.forEach((e) => sites.add(e.site_id));
        return {
          events,
          vitals,
          availableSites: Array.from(sites),
          storage: 'supabase',
        };
      }
    } catch {
      // fall through to memory buffer
    }
  }

  const sinceMs = new Date(sinceIso).getTime();
  const allEvents = g.__pdTelemetryEvents || [];
  const allVitals = g.__pdTelemetryVitals || [];
  const sites = new Set<string>([DEFAULT_SITE_ID, siteId]);
  allEvents.forEach((e) => sites.add(e.site_id));

  const events = allEvents
    .filter(
      (e) =>
        e.site_id === siteId && new Date(e.created_at).getTime() >= sinceMs
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  const vitals = allVitals
    .filter(
      (v) =>
        v.site_id === siteId && new Date(v.created_at).getTime() >= sinceMs
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  return {
    events,
    vitals,
    availableSites: Array.from(sites),
    storage: 'memory',
  };
}

function pctDelta(current: number, previous: number): number {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function computeP75(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.ceil(sorted.length * 0.75) - 1
  );
  return sorted[Math.max(0, idx)];
}

function buildBreakdown(
  values: (string | null | undefined)[],
  limit = 6
): TelemetryBreakdownItem[] {
  const counts = new Map<string, number>();
  let total = 0;
  for (const raw of values) {
    const label = raw && raw.trim() ? raw.trim() : null;
    if (!label) continue;
    counts.set(label, (counts.get(label) || 0) + 1);
    total += 1;
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({
      label,
      count,
      sharePct: total > 0 ? Math.round((count / total) * 100) : 0,
    }));
}

function parseReferrerHost(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return raw.slice(0, 60);
  }
}

export async function POST(req: NextRequest) {
  const ua = req.headers.get('user-agent') || '';
  let payload: Record<string, unknown> = {};

  try {
    const rawText = await req.text();
    if (!rawText || rawText.length > 16_384) {
      return new NextResponse(null, { status: 204 });
    }
    payload = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    return new NextResponse(null, { status: 204 });
  }

  const kind = payload.type;

  // Explicit admin/dev test signal helper from /hq/analytics empty state
  if (kind === 'test_signal') {
    const siteId = normalizeSiteId(payload.site_id);
    const now = Date.now();
    const sessionId = crypto
      .createHash('sha256')
      .update(`test-${now}-${Math.random()}`)
      .digest('hex')
      .slice(0, 32);

    const sampleEvents: TelemetryEventRecord[] = [
      {
        id: crypto.randomUUID(),
        site_id: siteId,
        session_hash: sessionId,
        event_type: 'pageview',
        path: '/',
        referrer: 'https://google.ca',
        utm_source: 'google',
        utm_medium: 'organic',
        utm_campaign: 'calgary-trades',
        device_type: 'desktop',
        browser: 'Chrome',
        os: 'macOS',
        country: 'CA',
        metadata: { test_signal: true },
        created_at: new Date(now - 90_000).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        site_id: siteId,
        session_hash: sessionId,
        event_type: 'mode_toggled',
        path: '/',
        referrer: 'https://google.ca',
        utm_source: 'google',
        utm_medium: 'organic',
        utm_campaign: 'calgary-trades',
        device_type: 'desktop',
        browser: 'Chrome',
        os: 'macOS',
        country: 'CA',
        metadata: { mode: 'desk', test_signal: true },
        created_at: new Date(now - 45_000).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        site_id: siteId,
        session_hash: sessionId,
        event_type: 'sandbox_triggered',
        path: '/',
        referrer: 'https://google.ca',
        utm_source: 'google',
        utm_medium: 'organic',
        utm_campaign: 'calgary-trades',
        device_type: 'mobile',
        browser: 'Safari',
        os: 'iOS',
        country: 'CA',
        metadata: { scenario: 'missed-call-roof', test_signal: true },
        created_at: new Date(now - 20_000).toISOString(),
      },
      {
        id: crypto.randomUUID(),
        site_id: siteId,
        session_hash: sessionId,
        event_type: 'cta_founding_click',
        path: '/',
        referrer: 'https://google.ca',
        utm_source: 'google',
        utm_medium: 'organic',
        utm_campaign: 'calgary-trades',
        device_type: 'mobile',
        browser: 'Safari',
        os: 'iOS',
        country: 'CA',
        metadata: { placement: 'pricing_flagship', test_signal: true },
        created_at: new Date(now - 5_000).toISOString(),
      },
    ];

    const sampleVitals: TelemetryVitalRecord[] = [
      { id: crypto.randomUUID(), site_id: siteId, path: '/', metric_name: 'LCP', value: 1480, rating: 'good', created_at: new Date(now - 10_000).toISOString() },
      { id: crypto.randomUUID(), site_id: siteId, path: '/', metric_name: 'INP', value: 92, rating: 'good', created_at: new Date(now - 10_000).toISOString() },
      { id: crypto.randomUUID(), site_id: siteId, path: '/', metric_name: 'CLS', value: 0.03, rating: 'good', created_at: new Date(now - 10_000).toISOString() },
      { id: crypto.randomUUID(), site_id: siteId, path: '/', metric_name: 'FCP', value: 840, rating: 'good', created_at: new Date(now - 10_000).toISOString() },
      { id: crypto.randomUUID(), site_id: siteId, path: '/', metric_name: 'TTFB', value: 210, rating: 'good', created_at: new Date(now - 10_000).toISOString() },
    ];

    let storage: 'supabase' | 'memory' = 'memory';
    for (const ev of sampleEvents) {
      storage = await persistEvent(ev);
    }
    for (const vt of sampleVitals) {
      await persistVital(vt);
    }

    return NextResponse.json({
      ok: true,
      storage,
      insertedEvents: sampleEvents.length,
      insertedVitals: sampleVitals.length,
    });
  }

  // Bot & internal route filtering for real beacon payloads
  if (BOT_UA_PATTERN.test(ua)) {
    return new NextResponse(null, { status: 204 });
  }

  const path = sanitizePath(payload.path);
  if (isInternalPath(path)) {
    return new NextResponse(null, { status: 204 });
  }

  const siteId = normalizeSiteId(payload.site_id);
  const nowIso = new Date().toISOString();

  if (kind === 'vital') {
    const metricRaw =
      typeof payload.metric_name === 'string'
        ? payload.metric_name.toUpperCase()
        : '';
    if (!VALID_VITALS.has(metricRaw as TelemetryVitalName)) {
      return new NextResponse(null, { status: 204 });
    }
    const metricName = metricRaw as TelemetryVitalName;
    const val = Number(payload.value);
    if (!Number.isFinite(val) || val < 0 || val > 120_000) {
      return new NextResponse(null, { status: 204 });
    }
    const rating: TelemetryVitalRating =
      payload.rating === 'good' ||
      payload.rating === 'needs-improvement' ||
      payload.rating === 'poor'
        ? payload.rating
        : rateVital(metricName, val);

    await persistVital({
      id: crypto.randomUUID(),
      site_id: siteId,
      path,
      metric_name: metricName,
      value: Math.round(val * 1000) / 1000,
      rating,
      created_at: nowIso,
    });

    return new NextResponse(null, { status: 204 });
  }

  if (kind === 'event') {
    const rawType =
      typeof payload.event_type === 'string'
        ? payload.event_type.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 60)
        : '';
    if (!rawType) {
      return new NextResponse(null, { status: 204 });
    }

    const ip = getClientIp(req);
    const sessionHash = computeDailySessionHash(ip, ua);
    const referrer =
      typeof payload.referrer === 'string' && payload.referrer.trim()
        ? payload.referrer.trim().slice(0, 300)
        : null;

    await persistEvent({
      id: crypto.randomUUID(),
      site_id: siteId,
      session_hash: sessionHash,
      event_type: rawType,
      path,
      referrer,
      utm_source:
        typeof payload.utm_source === 'string' && payload.utm_source.trim()
          ? payload.utm_source.trim().slice(0, 80)
          : null,
      utm_medium:
        typeof payload.utm_medium === 'string' && payload.utm_medium.trim()
          ? payload.utm_medium.trim().slice(0, 80)
          : null,
      utm_campaign:
        typeof payload.utm_campaign === 'string' && payload.utm_campaign.trim()
          ? payload.utm_campaign.trim().slice(0, 120)
          : null,
      device_type: parseDeviceType(ua),
      browser: parseBrowser(ua),
      os: parseOs(ua),
      country: extractCountry(req),
      metadata: cleanMetadata(payload.metadata),
      created_at: nowIso,
    });

    return new NextResponse(null, { status: 204 });
  }

  return new NextResponse(null, { status: 204 });
}

export async function GET(req: NextRequest) {
  const siteId = normalizeSiteId(req.nextUrl.searchParams.get('site_id'));
  const tfRaw = (req.nextUrl.searchParams.get('timeframe') || '7d').toLowerCase();
  const timeframe: TelemetryTimeframe =
    tfRaw === '24h' || tfRaw === '7d' || tfRaw === '30d' || tfRaw === '90d'
      ? tfRaw
      : '7d';

  const nowMs = Date.now();
  const durationMs =
    timeframe === '24h'
      ? 24 * 3600_000
      : timeframe === '7d'
      ? 7 * 86_400_000
      : timeframe === '30d'
      ? 30 * 86_400_000
      : 90 * 86_400_000;

  const currentStartMs = nowMs - durationMs;
  const priorStartMs = currentStartMs - durationMs;

  const { events, vitals, availableSites, storage } = await loadTelemetryRows(
    siteId,
    new Date(priorStartMs).toISOString()
  );

  const curEvents = events.filter(
    (e) => new Date(e.created_at).getTime() >= currentStartMs
  );
  const prevEvents = events.filter((e) => {
    const t = new Date(e.created_at).getTime();
    return t >= priorStartMs && t < currentStartMs;
  });

  const curVitals = vitals.filter(
    (v) => new Date(v.created_at).getTime() >= currentStartMs
  );

  // Active Now (distinct session_hash in last 5 mins)
  const fiveMinsAgo = nowMs - 5 * 60_000;
  const activeSessions = new Set(
    curEvents
      .filter((e) => new Date(e.created_at).getTime() >= fiveMinsAgo)
      .map((e) => e.session_hash)
  );

  // Core KPIs
  const curSessions = new Set(curEvents.map((e) => e.session_hash));
  const prevSessions = new Set(prevEvents.map((e) => e.session_hash));

  const curPageviews = curEvents.filter((e) => e.event_type === 'pageview').length;
  const prevPageviews = prevEvents.filter((e) => e.event_type === 'pageview').length;

  const curConvSessions = new Set(
    curEvents
      .filter((e) => CONVERSION_EVENTS.has(e.event_type))
      .map((e) => e.session_hash)
  );
  const prevConvSessions = new Set(
    prevEvents
      .filter((e) => CONVERSION_EVENTS.has(e.event_type))
      .map((e) => e.session_hash)
  );

  const curEngagedSessions = new Set(
    curEvents
      .filter((e) => ENGAGED_EVENTS.has(e.event_type))
      .map((e) => e.session_hash)
  );
  const prevEngagedSessions = new Set(
    prevEvents
      .filter((e) => ENGAGED_EVENTS.has(e.event_type))
      .map((e) => e.session_hash)
  );

  const curConvRate =
    curSessions.size > 0
      ? Math.round((curConvSessions.size / curSessions.size) * 1000) / 10
      : 0;
  const prevConvRate =
    prevSessions.size > 0
      ? Math.round((prevConvSessions.size / prevSessions.size) * 1000) / 10
      : 0;

  const curEngRate =
    curSessions.size > 0
      ? Math.round((curEngagedSessions.size / curSessions.size) * 1000) / 10
      : 0;
  const prevEngRate =
    prevSessions.size > 0
      ? Math.round((prevEngagedSessions.size / prevSessions.size) * 1000) / 10
      : 0;

  // Dual-series time buckets
  const bucketCount =
    timeframe === '24h' ? 12 : timeframe === '7d' ? 7 : timeframe === '30d' ? 10 : 12;
  const bucketSpan = durationMs / bucketCount;
  const series: TelemetrySeriesPoint[] = [];
  const sparkVisitors: number[] = [];
  const sparkPageviews: number[] = [];
  const sparkConvRates: number[] = [];
  const sparkEngRates: number[] = [];

  for (let i = 0; i < bucketCount; i++) {
    const start = currentStartMs + i * bucketSpan;
    const end = start + bucketSpan;
    const bucketEvents = curEvents.filter((e) => {
      const t = new Date(e.created_at).getTime();
      return t >= start && (i === bucketCount - 1 ? t <= end : t < end);
    });
    const bSessions = new Set(bucketEvents.map((e) => e.session_hash));
    const bConv = new Set(
      bucketEvents
        .filter((e) => CONVERSION_EVENTS.has(e.event_type))
        .map((e) => e.session_hash)
    );
    const bEng = new Set(
      bucketEvents
        .filter((e) => ENGAGED_EVENTS.has(e.event_type))
        .map((e) => e.session_hash)
    );
    const bPv = bucketEvents.filter((e) => e.event_type === 'pageview').length;

    const dt = new Date(start);
    const label =
      timeframe === '24h'
        ? dt.toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', hour12: false })
        : dt.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });

    series.push({
      label,
      visitors: bSessions.size,
      conversions: bConv.size,
      pageviews: bPv,
    });
    sparkVisitors.push(bSessions.size);
    sparkPageviews.push(bPv);
    sparkConvRates.push(
      bSessions.size > 0 ? Math.round((bConv.size / bSessions.size) * 100) : 0
    );
    sparkEngRates.push(
      bSessions.size > 0 ? Math.round((bEng.size / bSessions.size) * 100) : 0
    );
  }

  // Conversion Funnel
  const visitedCount = curSessions.size;
  const engagedCount = curEngagedSessions.size;
  const ctaSessions = new Set(
    curEvents
      .filter((e) => e.event_type === 'cta_founding_click')
      .map((e) => e.session_hash)
  ).size;
  const leadSessions = new Set(
    curEvents
      .filter((e) => e.event_type === 'lead_submitted')
      .map((e) => e.session_hash)
  ).size;

  const top = Math.max(1, visitedCount);
  const funnel = [
    {
      id: 'visited',
      label: 'Visited Site',
      count: visitedCount,
      pctOfTop: visitedCount > 0 ? 100 : 0,
      stepRate: 100,
    },
    {
      id: 'engaged',
      label: 'Engaged (Sandbox / Toggle)',
      count: engagedCount,
      pctOfTop: Math.round((engagedCount / top) * 100),
      stepRate: visitedCount > 0 ? Math.round((engagedCount / visitedCount) * 100) : 0,
    },
    {
      id: 'cta',
      label: 'Clicked Founding CTA',
      count: ctaSessions,
      pctOfTop: Math.round((ctaSessions / top) * 100),
      stepRate: engagedCount > 0 ? Math.round((ctaSessions / engagedCount) * 100) : 0,
    },
    {
      id: 'lead',
      label: 'Lead / Signup',
      count: leadSessions,
      pctOfTop: Math.round((leadSessions / top) * 100),
      stepRate: ctaSessions > 0 ? Math.round((leadSessions / ctaSessions) * 100) : 0,
    },
  ];

  // Core Web Vitals p75
  const vitalSpecs: {
    metric: TelemetryVitalName;
    label: string;
    unit: string;
    target: string;
  }[] = [
    { metric: 'LCP', label: 'Largest Contentful Paint', unit: 'ms', target: '≤ 2.5s' },
    { metric: 'INP', label: 'Interaction to Next Paint', unit: 'ms', target: '≤ 200ms' },
    { metric: 'CLS', label: 'Cumulative Layout Shift', unit: '', target: '≤ 0.10' },
    { metric: 'TTFB', label: 'Time to First Byte', unit: 'ms', target: '≤ 800ms' },
  ];

  const vitalSummaries: TelemetryVitalSummary[] = vitalSpecs.map((spec) => {
    const samples = curVitals
      .filter((v) => v.metric_name === spec.metric)
      .map((v) => Number(v.value))
      .filter((n) => Number.isFinite(n));
    const p75 = computeP75(samples);
    return {
      metric: spec.metric,
      label: spec.label,
      unit: spec.unit,
      p75:
        p75 === null
          ? null
          : spec.metric === 'CLS'
          ? Math.round(p75 * 1000) / 1000
          : Math.round(p75),
      rating: p75 === null ? 'none' : rateVital(spec.metric, p75),
      samples: samples.length,
      target: spec.target,
    };
  });

  // Today summary (for Truck Mode)
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayEvents = curEvents.filter(
    (e) => new Date(e.created_at).getTime() >= startOfToday.getTime()
  );
  const todayVisitors = new Set(todayEvents.map((e) => e.session_hash)).size;
  const todayConversions = new Set(
    todayEvents
      .filter((e) => CONVERSION_EVENTS.has(e.event_type))
      .map((e) => e.session_hash)
  ).size;

  const recentEvents = curEvents.slice(0, 15).map((e) => ({
    id: e.id,
    event_type: e.event_type,
    path: e.path,
    device_type: e.device_type,
    country: e.country,
    browser: e.browser,
    created_at: e.created_at,
    metadata: e.metadata || {},
  }));

  const latestLeads = curEvents
    .filter((e) => CONVERSION_EVENTS.has(e.event_type))
    .slice(0, 5)
    .map((e) => ({
      id: e.id,
      event_type: e.event_type,
      path: e.path,
      device_type: e.device_type,
      country: e.country,
      browser: e.browser,
      created_at: e.created_at,
      metadata: e.metadata || {},
    }));

  const response: TelemetryDashboardResponse = {
    siteId,
    availableSites,
    timeframe,
    storage,
    generatedAt: new Date(nowMs).toISOString(),
    totalEventsInStore: curEvents.length,
    activeNow: activeSessions.size,
    kpis: {
      uniqueVisitors: {
        value: curSessions.size,
        deltaPct: pctDelta(curSessions.size, prevSessions.size),
        sparkline: sparkVisitors,
      },
      totalPageviews: {
        value: curPageviews,
        deltaPct: pctDelta(curPageviews, prevPageviews),
        sparkline: sparkPageviews,
      },
      conversionRate: {
        value: curConvRate,
        deltaPct: Math.round((curConvRate - prevConvRate) * 10) / 10,
        sparkline: sparkConvRates,
      },
      sandboxEngagement: {
        value: curEngRate,
        deltaPct: Math.round((curEngRate - prevEngRate) * 10) / 10,
        sparkline: sparkEngRates,
      },
    },
    series,
    funnel,
    vitals: vitalSummaries,
    breakdowns: {
      pages: buildBreakdown(curEvents.filter((e) => e.event_type === 'pageview').map((e) => e.path)),
      referrers: buildBreakdown(
        curEvents
          .filter((e) => e.event_type === 'pageview')
          .map((e) => parseReferrerHost(e.referrer))
      ),
      utmCampaigns: buildBreakdown(curEvents.map((e) => e.utm_campaign)),
      devices: buildBreakdown(curEvents.map((e) => e.device_type)),
      browsers: buildBreakdown(curEvents.map((e) => e.browser)),
      os: buildBreakdown(curEvents.map((e) => e.os)),
    },
    recentEvents,
    todaySummary: {
      visitors: todayVisitors,
      conversions: todayConversions,
      latestLeads,
    },
  };

  return NextResponse.json(response, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
