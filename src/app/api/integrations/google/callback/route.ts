import { NextRequest, NextResponse } from 'next/server';
import {
  decodeOAuthState,
  getGoogleRedirectUri,
  isGoogleOAuthConfigured,
  writeTenantGoogleTokenCookie,
} from '@/lib/googleOAuth';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const rawState = searchParams.get('state') || '';
  const oauthError = searchParams.get('error');

  const decoded = decodeOAuthState(rawState);
  const tenantId = decoded?.tenantId || 'hq';
  const returnTo =
    decoded?.returnTo ||
    (tenantId === 'hq' ? '/hq/settings' : `/app/${tenantId}/settings`);

  const target = new URL(returnTo, request.url);

  if (oauthError) {
    target.searchParams.set('google_error', oauthError);
    return NextResponse.redirect(target);
  }

  if (!code || !isGoogleOAuthConfigured()) {
    target.searchParams.set('google_error', 'oauth_not_configured');
    target.searchParams.set('google_tenant', tenantId);
    return NextResponse.redirect(target);
  }

  try {
    const redirectUri = getGoogleRedirectUri(request);
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      target.searchParams.set('google_error', 'token_exchange_failed');
      return NextResponse.redirect(target);
    }

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };

    if (!tokenJson.access_token) {
      target.searchParams.set('google_error', 'missing_access_token');
      return NextResponse.redirect(target);
    }

    let email = '';

    try {
      const userRes = await fetch(
        'https://www.googleapis.com/oauth2/v2/userinfo',
        {
          headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        }
      );
      if (userRes.ok) {
        const userJson = (await userRes.json()) as { email?: string };
        if (userJson.email) email = userJson.email;
      }
    } catch {
      // Keep fallback email if userinfo lookup fails
    }

    target.searchParams.set('google_connected', '1');
    target.searchParams.set('google_email', email);
    target.searchParams.set('google_tenant', tenantId);
    if (decoded?.scope) {
      target.searchParams.set('google_scope', decoded.scope);
    }

    const response = NextResponse.redirect(target);
    writeTenantGoogleTokenCookie(request, response, tenantId, {
      accessToken: tokenJson.access_token,
      refreshToken: tokenJson.refresh_token,
      expiresAt: Date.now() + (tokenJson.expires_in || 3600) * 1000,
      email,
    });

    return response;
  } catch {
    target.searchParams.set('google_error', 'oauth_callback_exception');
    return NextResponse.redirect(target);
  }
}
