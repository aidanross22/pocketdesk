export const SITE_DOMAIN = 'getpocketdesk.ca';
export const APP_DOMAIN = 'getpocketdesk.app';
export const SITE_ORIGIN = `https://${SITE_DOMAIN}`;
export const APP_ORIGIN = `https://${APP_DOMAIN}`;

export const DEFAULT_SUPPORT_EMAIL = `support@${SITE_DOMAIN}`;
export const DEFAULT_AGENCY_WEBSITE = SITE_ORIGIN;

const SITE_HOSTS = new Set([SITE_DOMAIN, `www.${SITE_DOMAIN}`]);
const APP_HOSTS = new Set([APP_DOMAIN, `www.${APP_DOMAIN}`]);

export function normalizeHost(rawHost: string | null | undefined): string {
  if (!rawHost) return '';
  const first = rawHost.split(',')[0]?.trim().toLowerCase() ?? '';
  // Strip port (handles hostname:port and [ipv6]:port)
  if (first.startsWith('[')) {
    const end = first.indexOf(']');
    return end >= 0 ? first.slice(0, end + 1) : first;
  }
  const colonIdx = first.indexOf(':');
  return colonIdx >= 0 ? first.slice(0, colonIdx) : first;
}

export function isSiteHost(rawHost: string | null | undefined): boolean {
  return SITE_HOSTS.has(normalizeHost(rawHost));
}

export function isAppHost(rawHost: string | null | undefined): boolean {
  return APP_HOSTS.has(normalizeHost(rawHost));
}

export function isProductionSplitHost(rawHost: string | null | undefined): boolean {
  const host = normalizeHost(rawHost);
  return SITE_HOSTS.has(host) || APP_HOSTS.has(host);
}

function resolveBrowserOrigin(explicitOrigin?: string): string {
  if (explicitOrigin) return explicitOrigin;
  if (typeof window !== 'undefined') return window.location.origin;
  return '';
}

function ensureLeadingSlash(path: string): string {
  if (!path) return '/';
  return path.startsWith('/') ? path : `/${path}`;
}

/**
 * Returns the canonical public website origin (`https://getpocketdesk.ca`)
 * when running on either production domain (or SSR), while preserving
 * localhost / `*.run.app` origins during development and preview.
 */
export function getSiteOrigin(explicitOrigin?: string): string {
  const origin = resolveBrowserOrigin(explicitOrigin);
  if (!origin) return SITE_ORIGIN;
  try {
    const parsed = new URL(origin);
    if (isProductionSplitHost(parsed.host)) return SITE_ORIGIN;
    return parsed.origin;
  } catch {
    return SITE_ORIGIN;
  }
}

/**
 * Returns the canonical app OS origin (`https://getpocketdesk.app`)
 * when running on either production domain (or SSR), while preserving
 * localhost / `*.run.app` origins during development and preview.
 */
export function getAppOrigin(explicitOrigin?: string): string {
  const origin = resolveBrowserOrigin(explicitOrigin);
  if (!origin) return APP_ORIGIN;
  try {
    const parsed = new URL(origin);
    if (isProductionSplitHost(parsed.host)) return APP_ORIGIN;
    return parsed.origin;
  } catch {
    return APP_ORIGIN;
  }
}

export function buildSiteUrl(path: string, explicitOrigin?: string): string {
  return `${getSiteOrigin(explicitOrigin)}${ensureLeadingSlash(path)}`;
}

export function buildAppUrl(path: string, explicitOrigin?: string): string {
  return `${getAppOrigin(explicitOrigin)}${ensureLeadingSlash(path)}`;
}

export function buildPortalUrl(token: string, explicitOrigin?: string): string {
  return buildSiteUrl(`/portal/${encodeURIComponent(token)}`, explicitOrigin);
}

export function buildBookingUrl(slug: string, explicitOrigin?: string): string {
  return buildSiteUrl(`/book/${encodeURIComponent(slug)}`, explicitOrigin);
}
