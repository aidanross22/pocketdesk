'use client';

import React from 'react';
import { SalesPipelinesWorkspace } from '@/components/hq/SalesPipelinesWorkspace';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function HqPipelinesPage() {
  const { tenant } = useWorkspaceRoute();

  return <SalesPipelinesWorkspace tenant={tenant} />;
}
