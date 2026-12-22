import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { PocketDeskLogo, PocketDeskWordmark } from '@/components/ui/PocketDeskLogo';
import { DEFAULT_SUPPORT_EMAIL } from '@/lib/domains';

interface LegalPageShellProps {
  badge: string;
  title: string;
  effectiveDate: string;
  summary: string;
  children: React.ReactNode;
}

export function LegalPageShell({
  badge,
  title,
  effectiveDate,
  summary,
  children,
}: LegalPageShellProps) {
  return (
    <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] flex flex-col relative overflow-x-clip">
      <div className="pointer-events-none fixed inset-0 dot-grid-bg opacity-35" />

      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#07080D]/85 backdrop-blur-xl">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <PocketDeskLogo size={30} />
            <PocketDeskWordmark className="text-base" />
          </Link>

          <div className="flex items-center gap-3 text-xs font-medium text-slate-300">
            <Link
              href="/privacy"
              className="hover:text-white transition-colors hidden sm:inline"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="hover:text-white transition-colors hidden sm:inline"
            >
              Terms
            </Link>
            <Link
              href="/book/pocket-desk"
              className="px-3.5 py-1.5 rounded-full bg-violet-600 hover:bg-violet-500 text-white font-semibold transition-colors whitespace-nowrap"
            >
              Book a Demo
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors mb-5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </Link>
          <span className="block w-fit text-[11px] font-mono-num uppercase tracking-widest text-sky-300 bg-sky-500/10 border border-sky-400/25 px-3 py-1 rounded-full">
            {badge}
          </span>
          <h1 className="mt-4 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-50">
            {title}
          </h1>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed max-w-2xl">
            {summary}
          </p>
          <p className="mt-3 text-xs font-mono-num text-slate-500">
            Effective Date: {effectiveDate} · Operated in Calgary, AB, Canada
          </p>
        </div>

        <article className="space-y-6">{children}</article>
      </main>

      <footer className="relative z-10 border-t border-white/10 py-8 px-4 sm:px-6 max-w-4xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <PocketDeskLogo size={20} />
          <PocketDeskWordmark className="text-xs" />
          <span className="text-slate-600">·</span>
          <span>Calgary, AB, Canada</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/privacy" className="hover:text-slate-200 transition-colors">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-slate-200 transition-colors">
            Terms of Service
          </Link>
          <a
            href={`mailto:${DEFAULT_SUPPORT_EMAIL}`}
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-sky-300 transition-colors"
          >
            <Mail className="w-3.5 h-3.5 text-sky-400" />
            <span>{DEFAULT_SUPPORT_EMAIL}</span>
          </a>
        </div>
      </footer>
    </div>
  );
}
