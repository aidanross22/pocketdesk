'use client';

import React from 'react';
import { SnapshotsManager } from '@/components/hq/FounderHQModules';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function FounderHQSnapshotsPage() {
  const { openDrawer } = useWorkspaceRoute();

  return (
    <SnapshotsManager
      onOpenCustomValues={(tenantId) => openDrawer('custom_values', tenantId)}
    />
  );
}
