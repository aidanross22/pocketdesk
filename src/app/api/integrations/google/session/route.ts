import { NextRequest, NextResponse } from 'next/server';
import {
  clearTenantGoogleTokenCookie,
  writeTenantGoogleTokenCookie,
} from '@/lib/googleOAuth';

interface SessionPostBody {
  tenantId?: string;
  accessToken?: string;
  email?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as SessionPostBody;
    const tenantId = body.tenantId || 'hq';
    const accessToken = body.accessToken?.trim();

    if (!accessToken) {
      return NextResponse.json(
        { error: 'Missing Google OAuth access token' },
        { status: 400 }
      );
    }

    // Verify token directly against Google OAuth2 tokeninfo
    const infoRes = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(
        accessToken
      )}`
    );

    if (!infoRes.ok) {
      return NextResponse.json(
        { error: 'Invalid or expired Google OAuth access token' },
        { status: 401 }
      );
    }

    const infoJson = (await infoRes.json()) as {
      email?: string;
      expires_in?: string | number;
      scope?: string;
    };

    let verifiedEmail = infoJson.email || body.email || '';
    if (!verifiedEmail) {
      try {
        const userRes = await fetch(
          'https://www.googleapis.com/oauth2/v2/userinfo',
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        if (userRes.ok) {
          const userJson = (await userRes.json()) as { email?: string };
          if (userJson.email) verifiedEmail = userJson.email;
        }
      } catch {
        // continue with available email
      }
    }

    const expiresInSecs = Math.max(300, Number(infoJson.expires_in) || 3500);
    const expiresAt = Date.now() + expiresInSecs * 1000;

    const response = NextResponse.json({
      ok: true,
      mode: 'firebase_oauth',
      email: verifiedEmail,
      expiresAt,
      scope: infoJson.scope || '',
    });

    writeTenantGoogleTokenCookie(request, response, tenantId, {
      accessToken,
      expiresAt,
      email: verifiedEmail,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: 'Failed to store Google Workspace session' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      tenantId?: string;
    };
    const tenantId = body.tenantId || 'hq';
    const response = NextResponse.json({ ok: true });
    clearTenantGoogleTokenCookie(request, response, tenantId);
    return response;
  } catch {
    return NextResponse.json({ ok: true });
  }
}
