'use client';

import React from 'react';
import { CreateContactPage } from '@/components/contacts/CreateContactPage';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function FounderHQNewContactPage() {
  const { tenant } = useWorkspaceRoute();
  return <CreateContactPage tenant={tenant} />;
}
