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
        <div className="min-h-screen bg-[#07080D] flex items-center justify-center text-slate-400 text-sm">
          Loading Founder HQ...
        </div>
      }
    >
      <FounderGate>{children}</FounderGate>
    </Suspense>
  );
}
