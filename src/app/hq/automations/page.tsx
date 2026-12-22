'use client';

import React from 'react';
import { WorkflowStudio } from '@/components/automations/WorkflowStudio';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function HqAutomationsPage() {
  const { tenant } = useWorkspaceRoute();

  return <WorkflowStudio tenant={tenant} />;
}
