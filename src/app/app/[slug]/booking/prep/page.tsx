'use client';

import React from 'react';
import { AppointmentBookingHub } from '@/components/booking/AppointmentBookingHub';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientAppointmentPrepPage() {
  const { tenant, openDrawer, navigateView } = useWorkspaceRoute();

  return (
    <AppointmentBookingHub
      tenant={tenant}
      initialSubPage="prep"
      onOpenAvailabilityDrawer={() => openDrawer('availability')}
      onNavigate={navigateView}
    />
  );
}
