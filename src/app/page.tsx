import React, { Suspense } from 'react';
import { RootRouter } from '@/components/marketing/RootRouter';

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#07080D] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
        </div>
      }
    >
      <RootRouter />
    </Suspense>
  );
}
