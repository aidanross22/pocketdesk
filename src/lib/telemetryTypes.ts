export type TelemetryTimeframe = '24h' | '7d' | '30d' | '90d';

export type TelemetryDeviceType = 'desktop' | 'mobile' | 'tablet';

export type TelemetryVitalName = 'LCP' | 'INP' | 'CLS' | 'FCP' | 'TTFB';

export type TelemetryVitalRating = 'good' | 'needs-improvement' | 'poor';

export interface TelemetryEventRecord {
  id: string;
  site_id: string;
  session_hash: string;
  event_type: string;
  path: string;
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  device_type: TelemetryDeviceType;
  browser: string | null;
  os: string | null;
  country: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface TelemetryVitalRecord {
  id: string;
  site_id: string;
  path: string;
  metric_name: TelemetryVitalName;
  value: number;
  rating: TelemetryVitalRating;
  created_at: string;
}

export interface TelemetryKpi {
  value: number;
  deltaPct: number;
  sparkline: number[];
}

export interface TelemetrySeriesPoint {
  label: string;
  visitors: number;
  conversions: number;
  pageviews: number;
}

export interface TelemetryFunnelStep {
  id: string;
  label: string;
  count: number;
  pctOfTop: number;
  stepRate: number;
}

export interface TelemetryVitalSummary {
  metric: TelemetryVitalName;
  label: string;
  unit: string;
  p75: number | null;
  rating: TelemetryVitalRating | 'none';
  samples: number;
  target: string;
}

export interface TelemetryBreakdownItem {
  label: string;
  count: number;
  sharePct: number;
}

export interface TelemetryRecentEvent {
  id: string;
  event_type: string;
  path: string;
  device_type: TelemetryDeviceType;
  country: string | null;
  browser: string | null;
  created_at: string;
  metadata: Record<string, unknown>;
}

export interface TelemetryDashboardResponse {
  siteId: string;
  availableSites: string[];
  timeframe: TelemetryTimeframe;
  storage: 'supabase' | 'memory';
  generatedAt: string;
  totalEventsInStore: number;
  activeNow: number;
  kpis: {
    uniqueVisitors: TelemetryKpi;
    totalPageviews: TelemetryKpi;
    conversionRate: TelemetryKpi;
    sandboxEngagement: TelemetryKpi;
  };
  series: TelemetrySeriesPoint[];
  funnel: TelemetryFunnelStep[];
  vitals: TelemetryVitalSummary[];
  breakdowns: {
    pages: TelemetryBreakdownItem[];
    referrers: TelemetryBreakdownItem[];
    utmCampaigns: TelemetryBreakdownItem[];
    devices: TelemetryBreakdownItem[];
    browsers: TelemetryBreakdownItem[];
    os: TelemetryBreakdownItem[];
  };
  recentEvents: TelemetryRecentEvent[];
  todaySummary: {
    visitors: number;
    conversions: number;
    latestLeads: TelemetryRecentEvent[];
  };
}
