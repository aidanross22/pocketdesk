'use client';

import React, { Suspense, useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useReportWebVitals } from 'next/web-vitals';

const DEFAULT_SITE_ID = 'getpocketdesk.ca';
const TELEMETRY_ENDPOINT = '/api/telemetry';

function sendTelemetryPayload(body: Record<string, unknown>): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(body);
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([serialized], { type: 'application/json' });
      const sent = navigator.sendBeacon(TELEMETRY_ENDPOINT, blob);
      if (sent) return;
    }
    void fetch(TELEMETRY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: serialized,
      keepalive: true,
    }).catch(() => {
      // non-blocking telemetry — ignore network errors
    });
  } catch {
    // never disrupt UX
  }
}

/**
 * Lightweight, cookieless custom event tracker safe to invoke from any
 * public marketing component interaction.
 */
export function trackEvent(
  eventName: string,
  metadata?: Record<string, unknown>,
  siteId = DEFAULT_SITE_ID
): void {
  if (typeof window === 'undefined') return;
  const path = window.location.pathname || '/';
  if (path.startsWith('/hq') || path.startsWith('/api')) return;
  sendTelemetryPayload({
    type: 'event',
    site_id: siteId,
    event_type: eventName,
    path,
    metadata: metadata || {},
  });
}

function TelemetryBeaconInner({ siteId = DEFAULT_SITE_ID }: { siteId?: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedRef = useRef<string>('');
  const reportedVitalsRef = useRef<Set<string>>(new Set());

  const queryKey = searchParams?.toString() || '';

  // Auto-track pageviews on initial load and App Router soft navigations
  useEffect(() => {
    if (!pathname || pathname.startsWith('/hq') || pathname.startsWith('/api')) {
      return;
    }
    const dedupeKey = `${pathname}?${queryKey}`;
    if (lastTrackedRef.current === dedupeKey) return;
    lastTrackedRef.current = dedupeKey;

    const params = new URLSearchParams(queryKey);
    sendTelemetryPayload({
      type: 'event',
      site_id: siteId,
      event_type: 'pageview',
      path: pathname,
      referrer: typeof document !== 'undefined' ? document.referrer || null : null,
      utm_source: params.get('utm_source'),
      utm_medium: params.get('utm_medium'),
      utm_campaign: params.get('utm_campaign'),
      metadata: {},
    });
  }, [pathname, queryKey, siteId]);

  // Report Core Web Vitals once per page load
  useReportWebVitals((metric) => {
    if (!pathname || pathname.startsWith('/hq')) return;
    if (
      metric.name !== 'LCP' &&
      metric.name !== 'INP' &&
      metric.name !== 'CLS' &&
      metric.name !== 'FCP' &&
      metric.name !== 'TTFB'
    ) {
      return;
    }
    const key = `${pathname}:${metric.name}`;
    if (reportedVitalsRef.current.has(key)) return;
    reportedVitalsRef.current.add(key);

    sendTelemetryPayload({
      type: 'vital',
      site_id: siteId,
      path: pathname,
      metric_name: metric.name,
      value: metric.value,
      rating: metric.rating,
    });
  });

  return null;
}

export function TelemetryBeacon({ siteId = DEFAULT_SITE_ID }: { siteId?: string }) {
  return (
    <Suspense fallback={null}>
      <TelemetryBeaconInner siteId={siteId} />
    </Suspense>
  );
}
