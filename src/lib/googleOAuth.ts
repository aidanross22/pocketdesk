import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

export const GOOGLE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/userinfo.email',
];

export interface StoredGoogleToken {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  email: string;
}

const COOKIE_NAME = 'pd_g_tokens';

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  );
}

export function getGoogleRedirectUri(request: NextRequest): string {
  if (process.env.GOOGLE_REDIRECT_URI) {
    return process.env.GOOGLE_REDIRECT_URI;
  }
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host')?.split(',')[0]?.trim();
  if (host) {
    const forwardedProto = request.headers
      .get('x-forwarded-proto')
      ?.split(',')[0]
      ?.trim();
    const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');
    const proto = forwardedProto || (isLocal ? 'http' : 'https');
    return `${proto}://${host}/api/integrations/google/callback`;
  }
  const url = new URL(request.url);
  return `${url.origin}/api/integrations/google/callback`;
}

export function encodeOAuthState(payload: {
  tenantId: string;
  returnTo: string;
  scope?: string;
}): string {
  return Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
}

export function decodeOAuthState(
  raw: string
): { tenantId: string; returnTo: string; scope?: string } | null {
  try {
    const parsed = JSON.parse(
      Buffer.from(raw, 'base64url').toString('utf-8')
    ) as { tenantId?: string; returnTo?: string; scope?: string };
    if (!parsed?.tenantId) return null;
    return {
      tenantId: parsed.tenantId,
      returnTo: parsed.returnTo || (parsed.tenantId === 'hq' ? '/hq/settings' : `/app/${parsed.tenantId}/settings`),
      scope: parsed.scope,
    };
  } catch {
    return null;
  }
}

function getEncryptionKey(): Buffer {
  const secret =
    process.env.TOKEN_ENCRYPTION_KEY ||
    process.env.GOOGLE_CLIENT_SECRET ||
    'pocketdesk-local-dev-encryption-key-32';
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptTokenPayload(data: unknown): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(data), 'utf-8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptTokenPayload<T>(raw: string): T | null {
  try {
    const [ivB64, tagB64, encB64] = raw.split('.');
    if (!ivB64 || !tagB64 || !encB64) return null;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(ivB64, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(encB64, 'base64url')),
      decipher.final(),
    ]);
    return JSON.parse(decrypted.toString('utf-8')) as T;
  } catch {
    return null;
  }
}

export function readTenantGoogleToken(
  request: NextRequest,
  tenantId: string
): StoredGoogleToken | null {
  const cookieVal = request.cookies.get(COOKIE_NAME)?.value;
  if (!cookieVal) return null;
  const map = decryptTokenPayload<Record<string, StoredGoogleToken>>(cookieVal);
  if (!map || !map[tenantId]) return null;
  return map[tenantId];
}

export function writeTenantGoogleTokenCookie(
  request: NextRequest,
  response: NextResponse,
  tenantId: string,
  token: StoredGoogleToken
): void {
  const cookieVal = request.cookies.get(COOKIE_NAME)?.value;
  const existing =
    (cookieVal
      ? decryptTokenPayload<Record<string, StoredGoogleToken>>(cookieVal)
      : null) || {};
  const nextMap: Record<string, StoredGoogleToken> = {
    ...existing,
    [tenantId]: token,
  };
  response.cookies.set(COOKIE_NAME, encryptTokenPayload(nextMap), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function clearTenantGoogleTokenCookie(
  request: NextRequest,
  response: NextResponse,
  tenantId: string
): void {
  const cookieVal = request.cookies.get(COOKIE_NAME)?.value;
  const existing =
    (cookieVal
      ? decryptTokenPayload<Record<string, StoredGoogleToken>>(cookieVal)
      : null) || {};
  const nextMap: Record<string, StoredGoogleToken> = { ...existing };
  delete nextMap[tenantId];
  response.cookies.set(COOKIE_NAME, encryptTokenPayload(nextMap), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function getValidAccessToken(
  request: NextRequest,
  tenantId: string
): Promise<StoredGoogleToken | null> {
  const token = readTenantGoogleToken(request, tenantId);
  if (!token) return null;
  if (token.expiresAt > Date.now() + 60_000) {
    return token;
  }
  if (!token.refreshToken || !isGoogleOAuthConfigured()) {
    return null;
  }

  try {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        refresh_token: token.refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      access_token?: string;
      expires_in?: number;
    };
    if (!data.access_token) return null;
    return {
      ...token,
      accessToken: data.access_token,
      expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
    };
  } catch {
    return null;
  }
}
