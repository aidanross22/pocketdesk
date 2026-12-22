'use client';

import React from 'react';
import { VoiceReceptionistView } from '@/components/client/ClientModules';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function ClientVoiceAiPage() {
  const { tenant } = useWorkspaceRoute();

  return <VoiceReceptionistView tenant={tenant} />;
}
