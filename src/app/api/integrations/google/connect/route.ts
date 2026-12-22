import { NextRequest, NextResponse } from 'next/server';
import {
  GOOGLE_OAUTH_SCOPES,
  encodeOAuthState,
  getGoogleRedirectUri,
  isGoogleOAuthConfigured,
} from '@/lib/googleOAuth';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const tenantId = searchParams.get('tenantId') || 'hq';
  const returnTo =
    searchParams.get('returnTo') ||
    (tenantId === 'hq' ? '/hq/settings' : `/app/${tenantId}/settings`);
  const scope = searchParams.get('scope') || 'all';
  const format = searchParams.get('format');
  const redirectUri = getGoogleRedirectUri(request);

  if (!isGoogleOAuthConfigured()) {
    if (format === 'json') {
      return NextResponse.json({
        mode: 'firebase_oauth',
        oauthConfigured: false,
        firebaseOAuthReady: true,
        redirectUri,
        scopes: GOOGLE_OAUTH_SCOPES,
      });
    }
    const target = new URL(returnTo, request.url);
    target.searchParams.set('google_connect_firebase', '1');
    target.searchParams.set('google_tenant', tenantId);
    target.searchParams.set('google_scope', scope);
    return NextResponse.redirect(target);
  }

  const state = encodeOAuthState({ tenantId, returnTo, scope });
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID!);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', GOOGLE_OAUTH_SCOPES.join(' '));
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'consent');
  authUrl.searchParams.set('state', state);

  if (format === 'json') {
    return NextResponse.json({
      mode: 'oauth',
      oauthConfigured: true,
      url: authUrl.toString(),
      redirectUri,
      scopes: GOOGLE_OAUTH_SCOPES,
    });
  }

  return NextResponse.redirect(authUrl.toString());
}
