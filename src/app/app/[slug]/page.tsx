import React, { Suspense } from 'react';
import { WorkspaceShell } from '@/components/workspace/WorkspaceShell';

async function ResolvedClientApp({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <WorkspaceShell tenantSlug={slug} />;
}

export default function ClientAppPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#07080D] flex items-center justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
        </div>
      }
    >
      <ResolvedClientApp params={params} />
    </Suspense>
  );
}
