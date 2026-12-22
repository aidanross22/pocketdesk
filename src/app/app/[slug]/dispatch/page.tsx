'use client';

import React from 'react';
import { CrewDispatchView } from '@/components/client/ClientModules';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientDispatchPage() {
  const { tenant } = useWorkspaceRoute();

  return <CrewDispatchView tenant={tenant} />;
}
