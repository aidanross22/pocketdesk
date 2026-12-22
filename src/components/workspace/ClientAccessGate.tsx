'use client';

import React, { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { Lock, ArrowLeft, Calendar, ShieldCheck } from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { isFounderUser } from '@/config/access';
import { buildSiteUrl } from '@/lib/domains';
import { WorkspaceShell } from '@/components/workspace/WorkspaceShell';

export function ClientAccessGate({
  slug,
  children,
}: {
  slug: string;
  children?: React.ReactNode;
}) {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const { db, hydrated, authUser, signInCloud, needsBrowserSignIn } =
    usePocketDesk();

  const tenant = useMemo(
    () =>
      db.tenants.find(
        (t) => (t.slug === slug || t.id === slug) && t.id !== 'hq'
      ),
    [db.tenants, slug]
  );

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#07080D] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-sky-400 border-t-transparent animate-spin" />
      </div>
    );
  }

  const founderAuthorized = isFounderUser(authUser);
  const tokenAuthorized = Boolean(
    tenant && tenant.accessToken && token && token === tenant.accessToken
  );

  if (tenant && (founderAuthorized || tokenAuthorized)) {
    return (
      <WorkspaceShell tenantSlug={tenant.slug} routeMode={Boolean(children)}>
        {children}
      </WorkspaceShell>
    );
  }

  return (
    <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] flex items-center justify-center p-4 dot-grid-bg os-ambient-wash">
      <div className="w-full max-w-md rounded-3xl os-panel !bg-[#11131D]/90 backdrop-blur-2xl p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_25px_70px_-20px_rgba(37,99,235,0.35)] space-y-5 text-center">
        <div className="w-12 h-12 rounded-2xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6 text-sky-300" />
        </div>

        <div>
          <p className="font-mono-num text-[11px] uppercase tracking-wider text-sky-300">
            Private Client Workspace
          </p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-50 mt-1">
            Specialized Link Required
          </h1>
          <p className="text-xs text-slate-400 mt-2 leading-relaxed">
            Client accounts are only accessible via your specialized Pocket Desk
            invite link. Want your own pre-built system?
          </p>
        </div>

        <div className="space-y-2.5">
          <a
            href={buildSiteUrl('/')}
            className="os-btn-primary w-full py-3 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            Build My Instant Preview
          </a>

          <a
            href={buildSiteUrl('/book/pocket-desk')}
            className="pd-btn-secondary w-full py-2.5 rounded-xl text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Calendar className="w-3.5 h-3.5 text-sky-300" />
            Book a 15-Min Walkthrough
          </a>
        </div>

        <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 text-[11px]">
          <a
            href={buildSiteUrl('/')}
            className="text-slate-400 hover:text-slate-200 inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3 h-3" />
            Home
          </a>

          {needsBrowserSignIn && typeof window !== 'undefined' ? (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-300 hover:underline"
            >
              Open in Browser to Sign In
            </a>
          ) : (
            <button
              type="button"
              onClick={() => void signInCloud()}
              className="text-slate-400 hover:text-sky-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-3 h-3" />
              Founder Sign-In
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
