import React, { Suspense } from 'react';
import { PublicBookingFlow } from '@/components/booking/PublicBookingFlow';

async function ResolvedBookingFlow({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PublicBookingFlow slug={slug} />;
}

export default function PublicBookPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#07080D] flex items-center justify-center p-6">
          <div className="w-full max-w-xl h-96 rounded-3xl skeleton-shimmer border border-white/10" />
        </div>
      }
    >
      <ResolvedBookingFlow params={params} />
    </Suspense>
  );
}
