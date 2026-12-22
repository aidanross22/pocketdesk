'use client';

import React from 'react';
import { AppointmentBookingHub } from '@/components/booking/AppointmentBookingHub';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function HQAppointmentBookingPage() {
  const { tenant, openDrawer, navigateView } = useWorkspaceRoute();

  return (
    <AppointmentBookingHub
      tenant={tenant}
      initialSubPage="book"
      onOpenAvailabilityDrawer={() => openDrawer('availability')}
      onNavigate={navigateView}
    />
  );
}
