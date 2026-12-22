'use client';

import React from 'react';
import { QuickQuoteWidgetView } from '@/components/client/ClientModules';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientQuoteFormPage() {
  const { tenant, navigateView } = useWorkspaceRoute();

  return <QuickQuoteWidgetView tenant={tenant} onNavigate={navigateView} />;
}
