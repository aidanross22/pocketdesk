'use client';

import React from 'react';
import { WorkflowStudio } from '@/components/automations/WorkflowStudio';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientAutomationsPage() {
  const { tenant } = useWorkspaceRoute();

  return <WorkflowStudio tenant={tenant} />;
}
