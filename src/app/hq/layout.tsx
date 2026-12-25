import React, { Suspense } from 'react';
import { FounderGate } from '@/components/hq/FounderGate';

export default function FounderHQLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="hq-spatial-shell hq-spatial-canvas min-h-screen bg-[#030305] flex items-center justify-center font-mono-num text-xs uppercase tracking-[0.1em] text-slate-400">
          Initializing Founder HQ...
        </div>
      }
    >
      <FounderGate>{children}</FounderGate>
    </Suspense>
  );
}
