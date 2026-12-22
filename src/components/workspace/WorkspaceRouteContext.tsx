'use client';

import React, { createContext, useContext } from 'react';
import { Tenant, WorkspaceView } from '@/types/pocketdesk';

export type WorkspaceDrawerType =
  | null
  | 'new_account'
  | 'new_request'
  | 'availability'
  | 'custom_values'
  | 'snippets';

export interface DialerLaunchTarget {
  phone?: string;
  contactName?: string;
  conversationId?: string;
}

interface WorkspaceRouteContextValue {
  tenant: Tenant;
  targetConvId?: string;
  navigateView: (view: WorkspaceView, targetId?: string) => void;
  openNewRequestDrawer: () => void;
  openDrawer: (drawer: WorkspaceDrawerType, customValuesTenantId?: string) => void;
  openDialer: (target?: DialerLaunchTarget) => void;
}

const WorkspaceRouteContext = createContext<WorkspaceRouteContextValue | null>(
  null
);

export function WorkspaceRouteProvider({
  value,
  children,
}: {
  value: WorkspaceRouteContextValue;
  children: React.ReactNode;
}) {
  return (
    <WorkspaceRouteContext.Provider value={value}>
      {children}
    </WorkspaceRouteContext.Provider>
  );
}

export function useWorkspaceRoute(): WorkspaceRouteContextValue {
  const ctx = useContext(WorkspaceRouteContext);
  if (!ctx) {
    throw new Error('useWorkspaceRoute must be used inside WorkspaceShell');
  }
  return ctx;
}

export function useOptionalWorkspaceRoute(): WorkspaceRouteContextValue | null {
  return useContext(WorkspaceRouteContext);
}
