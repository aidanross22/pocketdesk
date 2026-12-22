'use client';

import React from 'react';
import { LandingPageStudio } from '@/components/landing/LandingPageStudio';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientWebsitePage() {
  const { tenant } = useWorkspaceRoute();

  return <LandingPageStudio tenant={tenant} />;
}
