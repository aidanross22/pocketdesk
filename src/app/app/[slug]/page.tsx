'use client';

import React from 'react';
import { CommandCenter } from '@/components/workspace/CommandCenter';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientAppHomePage() {
  const { tenant, navigateView, openNewRequestDrawer, openDrawer } =
    useWorkspaceRoute();

  return (
    <CommandCenter
      tenant={tenant}
      onNavigate={navigateView}
      onNewRequest={openNewRequestDrawer}
      onOpenNewSubAccountDrawer={() => openDrawer('new_account')}
    />
  );
}
