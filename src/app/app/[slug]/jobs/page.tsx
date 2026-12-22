'use client';

import React from 'react';
import { JobsAndReviewsView } from '@/components/client/ClientModules';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientJobsPage() {
  const { tenant } = useWorkspaceRoute();

  return <JobsAndReviewsView tenant={tenant} />;
}
