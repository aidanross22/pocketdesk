import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const requestHeaders = new Headers(request.headers);

  if (pathname.startsWith('/hq')) {
    requestHeaders.set('x-pocketdesk-mode', 'founder-hq');
    requestHeaders.set('x-pocketdesk-tenant', 'hq');
  } else if (pathname.startsWith('/app/')) {
    const slug = pathname.split('/')[2] || 'apex-mobile-detailing';
    requestHeaders.set('x-pocketdesk-mode', 'client-os');
    requestHeaders.set('x-pocketdesk-tenant', slug);
  } else if (pathname.startsWith('/book/')) {
    const slug = pathname.split('/')[2] || 'pocket-desk';
    requestHeaders.set('x-pocketdesk-mode', 'public-booking');
    requestHeaders.set('x-pocketdesk-tenant', slug);
  } else if (pathname === '/' && searchParams.has('config')) {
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

  response.headers.set('x-pocketdesk-mode', requestHeaders.get('x-pocketdesk-mode') || 'marketing');
  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
