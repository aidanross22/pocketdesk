'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { decodeMagicConfig, dataService } from '@/services/dataService';
import { MarketingSite } from './MarketingSite';
import { WorkspaceShell } from '@/components/workspace/WorkspaceShell';
import { Tenant } from '@/types/pocketdesk';

export function RootRouter() {
  const searchParams = useSearchParams();
  const configParam = searchParams.get('config');

  const decodedConfig = useMemo(() => {
    if (!configParam) return null;
    return decodeMagicConfig(configParam);
  }, [configParam]);

  const [magicTenant, setMagicTenant] = useState<Tenant | null>(null);

  useEffect(() => {
    if (!decodedConfig) return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const tenant = dataService.createSubAccountFromConfig(decodedConfig, {
        planTier: 'full_os',
        isMagicConfig: true,
      });
      if (active) setMagicTenant(tenant);
    });
    return () => {
      active = false;
    };
  }, [decodedConfig]);

  if (decodedConfig && !magicTenant) {
    return (
      <div className="min-h-screen bg-[#07080D] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-[#11131D] border border-white/10 p-6 text-center space-y-3">
          <div className="h-5 w-48 mx-auto rounded skeleton-shimmer" />
          <div className="h-3 w-64 mx-auto rounded skeleton-shimmer" />
        </div>
      </div>
    );
  }

  if (decodedConfig && magicTenant) {
    return (
      <WorkspaceShell
        tenantSlug={magicTenant.slug}
        magicWelcomeBusinessName={magicTenant.name}
      />
    );
  }

  return <MarketingSite />;
}
