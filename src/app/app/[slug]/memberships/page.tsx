'use client';

import React from 'react';
import { MaintenanceClubsView } from '@/components/client/ClientModules';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientMembershipsPage() {
  const { tenant } = useWorkspaceRoute();

  return <MaintenanceClubsView tenant={tenant} />;
}
