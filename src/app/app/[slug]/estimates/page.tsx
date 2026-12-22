'use client';

import React from 'react';
import { QuoteToCashView } from '@/components/client/ClientModules';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientEstimatesPage() {
  const { tenant, navigateView } = useWorkspaceRoute();

  return <QuoteToCashView tenant={tenant} onNavigate={navigateView} />;
}
