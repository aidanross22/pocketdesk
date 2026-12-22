import React, { Suspense } from 'react';
import { PublicServiceWebsite } from '@/components/landing/PublicServiceWebsite';

async function ResolvedPublicSite({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ p?: string }>;
}) {
  const { slug } = await params;
  const { p } = await searchParams;
  return <PublicServiceWebsite slug={slug} encodedPayload={p} />;
}

export default function PublicSitePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ p?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#07080D] flex items-center justify-center p-6">
          <div className="w-full max-w-4xl h-[540px] rounded-3xl skeleton-shimmer border border-white/10" />
        </div>
      }
    >
      <ResolvedPublicSite params={params} searchParams={searchParams} />
    </Suspense>
  );
}
