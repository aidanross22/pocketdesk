'use client';

import React from 'react';
import { ThreePaneInbox } from '@/components/workspace/ThreePaneInbox';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function FounderHQOutreachPage() {
  const { tenant, targetConvId, navigateView, openDrawer } =
    useWorkspaceRoute();

  return (
    <ThreePaneInbox
      tenant={tenant}
      initialConversationId={targetConvId}
      onNavigate={navigateView}
      onOpenSnippetsDrawer={() => openDrawer('snippets')}
    />
  );
}
