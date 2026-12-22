'use client';

import React from 'react';
import { CalendarWorkspace } from '@/components/booking/CalendarWorkspace';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function FounderHQCalendarPage() {
  const { tenant, openDrawer, navigateView } = useWorkspaceRoute();

  return (
    <CalendarWorkspace
      tenant={tenant}
      onOpenAvailabilityDrawer={() => openDrawer('availability')}
      onNavigate={navigateView}
    />
  );
}
