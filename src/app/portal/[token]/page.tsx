import React, { Suspense } from 'react';
import { CustomerJobPortal } from '@/components/portal/CustomerJobPortal';

async function ResolvedPortal({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { token } = await params;
  const { tab } = await searchParams;
  return <CustomerJobPortal token={token} initialTab={tab} />;
}

export default function CustomerPortalPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#07080D] flex items-center justify-center p-6">
          <div className="w-full max-w-2xl h-96 rounded-3xl skeleton-shimmer border border-white/10" />
        </div>
      }
    >
      <ResolvedPortal params={params} searchParams={searchParams} />
    </Suspense>
  );
}
