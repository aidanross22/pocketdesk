import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  APP_DOMAIN,
  APP_ORIGIN,
  SITE_DOMAIN,
  SITE_ORIGIN,
  isAppHost,
  isSiteHost,
  normalizeHost,
} from '@/lib/domains';

function isAppOnlyPath(pathname: string, hasMagicConfig: boolean): boolean {
  return (
    pathname === '/hq' ||
    pathname.startsWith('/hq/') ||
    pathname === '/app' ||
    pathname.startsWith('/app/') ||
    pathname === '/setup' ||
    pathname.startsWith('/setup/') ||
    (pathname === '/' && hasMagicConfig)
  );
}

function isSiteOnlyPath(pathname: string): boolean {
  return (
    pathname === '/book' ||
    pathname.startsWith('/book/') ||
    pathname === '/site' ||
    pathname.startsWith('/site/') ||
    pathname === '/portal' ||
    pathname.startsWith('/portal/') ||
    pathname === '/privacy' ||
    pathname.startsWith('/privacy/') ||
    pathname === '/terms' ||
    pathname.startsWith('/terms/')
  );
}

function buildCrossDomainRedirect(
  origin: string,
  pathname: string,
  search: string,
  status: 307 | 308 = 307
): NextResponse {
  const target = new URL(`${pathname}${search}`, origin);
  return NextResponse.redirect(target, status);
}

export function proxy(request: NextRequest) {
  const { pathname, search, searchParams } = request.nextUrl;
  const host = normalizeHost(
    request.headers.get('x-forwarded-host') ||
      request.headers.get('host') ||
      request.nextUrl.hostname
  );
  const hasMagicConfig = searchParams.has('config');
  const isApiRoute = pathname.startsWith('/api/');
  const isSeoAsset =
    pathname === '/favicon.ico' ||
    pathname === '/icon.png' ||
    pathname === '/icon-512.png' ||
    pathname === '/apple-icon.png' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/llms.txt' ||
    pathname === '/manifest.webmanifest';
  const isPreviewHost =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host.endsWith('.run.app') ||
    host === 'getpocketdesk.cloud.run';

  // Enforce strict domain separation between getpocketdesk.ca (site) and getpocketdesk.app (app).
  // Use 308 Permanent Redirect for www -> apex canonicalization to consolidate SEO authority.
  // Bare getpocketdesk.app/ goes straight to Founder HQ (/hq), while /?config=... stays on .app.
  // API routes, SEO files, static assets, localhost, *.run.app, and getpocketdesk.cloud.run pass through.
  if (!isApiRoute && !isSeoAsset && !isPreviewHost) {
    if (host === `www.${SITE_DOMAIN}`) {
      return buildCrossDomainRedirect(SITE_ORIGIN, pathname, search, 308);
    }
    if (host === `www.${APP_DOMAIN}`) {
      const targetPath = pathname === '/' && !hasMagicConfig ? '/hq' : pathname;
      return buildCrossDomainRedirect(APP_ORIGIN, targetPath, search, 308);
    }
    if (isSiteHost(host) && isAppOnlyPath(pathname, hasMagicConfig)) {
      return buildCrossDomainRedirect(APP_ORIGIN, pathname, search, 307);
    }
    if (isAppHost(host)) {
      if (pathname === '/' && !hasMagicConfig) {
        return buildCrossDomainRedirect(APP_ORIGIN, '/hq', search, 307);
      }
      if (isSiteOnlyPath(pathname)) {
        return buildCrossDomainRedirect(SITE_ORIGIN, pathname, search, 307);
      }
    }
  }

  const requestHeaders = new Headers(request.headers);

  if (pathname.startsWith('/hq')) {
    requestHeaders.set('x-pocketdesk-mode', 'founder-hq');
    requestHeaders.set('x-pocketdesk-tenant', 'hq');
  } else if (pathname.startsWith('/app/')) {
    const slug = pathname.split('/')[2] || '';
    requestHeaders.set('x-pocketdesk-mode', 'client-os');
    requestHeaders.set('x-pocketdesk-tenant', slug);
  } else if (pathname.startsWith('/book/')) {
    const slug = pathname.split('/')[2] || 'pocket-desk';
    requestHeaders.set('x-pocketdesk-mode', 'public-booking');
    requestHeaders.set('x-pocketdesk-tenant', slug);
  } else if (pathname.startsWith('/site/')) {
    const slug = pathname.split('/')[2] || '';
    requestHeaders.set('x-pocketdesk-mode', 'public-site');
    requestHeaders.set('x-pocketdesk-tenant', slug);
  } else if (pathname.startsWith('/portal/')) {
    requestHeaders.set('x-pocketdesk-mode', 'customer-portal');
  } else if (pathname === '/privacy' || pathname === '/terms') {
    requestHeaders.set('x-pocketdesk-mode', 'legal');
  } else if (pathname === '/' && hasMagicConfig) {
    requestHeaders.set('x-pocketdesk-mode', 'magic-link');
  } else {
    requestHeaders.set('x-pocketdesk-mode', 'marketing');
  }

  // Webhook protection check for Twilio routes when TWILIO_AUTH_TOKEN is configured
  if (pathname.startsWith('/api/webhooks/twilio')) {
    const hasSecret = Boolean(process.env.TWILIO_AUTH_TOKEN);
    const sig = request.headers.get('x-twilio-signature');
    if (hasSecret && !sig && request.method === 'POST') {
      return NextResponse.json(
        { error: 'Missing X-Twilio-Signature header' },
        { status: 401 }
      );
    }
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  response.headers.set(
    'x-pocketdesk-mode',
    requestHeaders.get('x-pocketdesk-mode') || 'marketing'
  );
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|icon\\.png|icon-512\\.png|apple-icon\\.png|robots\\.txt|sitemap\\.xml|llms\\.txt|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|webmanifest|xml)$).*)',
  ],
};
