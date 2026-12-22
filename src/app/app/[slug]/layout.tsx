import React, { Suspense } from 'react';
import { ClientAccessGate } from '@/components/workspace/ClientAccessGate';

async function ResolvedClientLayout({
  params,
  children,
}: {
  params: Promise<{ slug: string }>;
  children: React.ReactNode;
}) {
  const { slug } = await params;
  return <ClientAccessGate slug={slug}>{children}</ClientAccessGate>;
}

export default function ClientAppLayout({
  params,
  children,
}: {
  params: Promise<{ slug: string }>;
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#07080D] flex items-center justify-center text-slate-400 text-sm">
          Loading Pocket Desk workspace...
        </div>
      }
    >
      <ResolvedClientLayout params={params}>{children}</ResolvedClientLayout>
    </Suspense>
  );
}
