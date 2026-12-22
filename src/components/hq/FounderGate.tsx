'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Lock,
  ArrowLeft,
  LogOut,
  Mail,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { PocketDeskLogo } from '@/components/ui/PocketDeskLogo';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { FOUNDER_EMAIL, isFounderUser } from '@/config/access';
import { buildSiteUrl } from '@/lib/domains';
import { WorkspaceShell } from '@/components/workspace/WorkspaceShell';

export function FounderGate({ children }: { children?: React.ReactNode }) {
  const router = useRouter();
  const {
    db,
    hydrated,
    cloudHydrated,
    authUser,
    needsBrowserSignIn,
    signInError,
    clearSignInError,
    signInCloud,
    signInWithPassword,
    sendPasswordReset,
    sendVerificationEmail,
    signOutCloud,
  } = usePocketDesk();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const isFounder = isFounderUser(authUser);
  const isUnverifiedFounder =
    Boolean(authUser?.email) &&
    authUser!.email!.toLowerCase() === FOUNDER_EMAIL.toLowerCase() &&
    authUser!.emailVerified !== true;
  const setupCompleted = Boolean(db.agencySettings?.setupCompleted);
  const needsSetupRedirect =
    hydrated && cloudHydrated && isFounder && !setupCompleted;

  useEffect(() => {
    if (needsSetupRedirect) {
      router.replace('/setup');
    }
  }, [needsSetupRedirect, router]);

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setResetSent(false);
    setSubmitting(true);
    try {
      await signInWithPassword(email, password);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgotPassword() {
    if (submitting) return;
    setResetSent(false);
    setSubmitting(true);
    try {
      const res = await sendPasswordReset(email);
      if (res.ok) setResetSent(true);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRefreshVerification() {
    if (!authUser || refreshing) return;
    setRefreshing(true);
    try {
      await authUser.reload();
      window.location.reload();
    } finally {
      setRefreshing(false);
    }
  }

  if (!hydrated || !cloudHydrated || needsSetupRedirect) {
    return (
      <div className="min-h-screen bg-[#07080D] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  if (isFounder) {
    return (
      <WorkspaceShell tenantSlug="hq" routeMode={Boolean(children)}>
        {children}
      </WorkspaceShell>
    );
  }

  return (
    <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] flex items-center justify-center p-4 dot-grid-bg">
      <div className="w-full max-w-md rounded-3xl bg-[#11131D]/95 backdrop-blur-xl border border-white/15 p-7 shadow-[0_25px_70px_-20px_rgba(124,58,237,0.45)] space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-violet-600/20 border border-violet-400/40 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6 text-violet-300" />
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono-num uppercase tracking-wider text-violet-300 mb-1">
              <PocketDeskLogo size={18} />
              Pocket Desk Internal
            </div>
            <h1 className="font-display text-2xl font-bold text-slate-50">
              Founder HQ Access Restricted
            </h1>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              This command center is private to the Pocket Desk founder. Clients
              access their workspaces only through their specialized links.
            </p>
          </div>
        </div>

        {signInError && (
          <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{signInError}</span>
          </div>
        )}

        {resetSent && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">
              Password reset link sent to <strong>{email.trim()}</strong>. Check
              your inbox to set or reset your password.
            </span>
          </div>
        )}

        {isUnverifiedFounder ? (
          <div className="space-y-3">
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-200 leading-relaxed">
              Signed in as <strong>{authUser?.email}</strong>, but your email
              address is not verified yet. Verify your inbox once, then refresh
              to enter Founder HQ.
            </div>
            <button
              type="button"
              onClick={() => void sendVerificationEmail()}
              className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              Resend Verification Email
            </button>
            <button
              type="button"
              onClick={() => void handleRefreshVerification()}
              disabled={refreshing}
              className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
              />
              Refresh Verification Status
            </button>
            <button
              type="button"
              onClick={() => void signOutCloud()}
              className="w-full py-2 text-xs text-slate-400 hover:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        ) : authUser && !isFounderUser(authUser) ? (
          <div className="space-y-3">
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-200">
              Signed in as <strong>{authUser.email}</strong>, which is not
              authorized for Founder HQ.
            </div>
            <button
              type="button"
              onClick={() => void signOutCloud()}
              className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Switch Account
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {needsBrowserSignIn && typeof window !== 'undefined' ? (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                Open in Browser to Sign In with Google
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setResetSent(false);
                  void signInCloud();
                }}
                className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                Sign in with Google
              </button>
            )}

            <div className="relative flex items-center gap-3">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[10px] font-mono-num uppercase tracking-wider text-slate-500">
                or email & password
              </span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="founder-email"
                  className="block text-[11px] font-medium text-slate-400 mb-1"
                >
                  Email Address
                </label>
                <input
                  id="founder-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (signInError) clearSignInError();
                  }}
                  placeholder={FOUNDER_EMAIL}
                  className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="founder-password"
                    className="text-[11px] font-medium text-slate-400"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleForgotPassword()}
                    disabled={submitting}
                    className="text-[11px] text-violet-300 hover:text-violet-200 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Forgot / set password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="founder-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (signInError) clearSignInError();
                    }}
                    placeholder="Enter your password"
                    className="w-full rounded-xl bg-[#07080D] border border-white/15 pl-3.5 pr-10 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:border-violet-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-sm font-semibold text-slate-100 inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Mail className="w-4 h-4 text-violet-300" />
                {submitting ? 'Signing in...' : 'Sign in with Email'}
              </button>
            </form>
          </div>
        )}

        <div className="pt-2 border-t border-white/10 text-center">
          <a
            href={buildSiteUrl('/')}
            className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Pocket Desk
          </a>
        </div>
      </div>
    </div>
  );
}
