'use client';

import React from 'react';
import { ClientSettingsView } from '@/components/client/ClientSettingsView';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientSettingsPage() {
  const { tenant } = useWorkspaceRoute();
  return <ClientSettingsView tenant={tenant} />;
}
