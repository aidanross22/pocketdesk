'use client';

import React from 'react';
import { DatabaseReactivationView } from '@/components/client/ClientModules';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientReactivationPage() {
  const { tenant } = useWorkspaceRoute();

  return <DatabaseReactivationView tenant={tenant} />;
}
