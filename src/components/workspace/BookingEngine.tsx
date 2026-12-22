'use client';

import React from 'react';
import { CalendarWorkspace } from '@/components/booking/CalendarWorkspace';
import { Tenant, WorkspaceView } from '@/types/pocketdesk';

interface BookingEngineProps {
  tenant: Tenant;
  onOpenAvailabilityDrawer: () => void;
  onNavigate?: (view: WorkspaceView, targetId?: string) => void;
}

export function BookingEngine({
  tenant,
  onOpenAvailabilityDrawer,
  onNavigate,
}: BookingEngineProps) {
  return (
    <CalendarWorkspace
      tenant={tenant}
      onOpenAvailabilityDrawer={onOpenAvailabilityDrawer}
      onNavigate={onNavigate}
    />
  );
}
