'use client';

import React from 'react';
import { ContactsPageView } from '@/components/contacts/ContactsPageView';
import { useWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';

export default function FounderHQContactsPage() {
  const { tenant, navigateView } = useWorkspaceRoute();

  return <ContactsPageView tenant={tenant} onNavigate={navigateView} />;
}
