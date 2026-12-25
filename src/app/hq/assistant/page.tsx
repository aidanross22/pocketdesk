'use client';

import React from 'react';
import { AiAssistantMissionControl } from '@/components/hq/AiAssistantMissionControl';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function HqAssistantPage() {
  const { tenant, navigateView } = useWorkspaceRoute();

  return <AiAssistantMissionControl tenant={tenant} onNavigate={navigateView} />;
}
