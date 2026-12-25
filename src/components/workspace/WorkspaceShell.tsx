'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  MessageSquare,
  Calendar,
  CalendarCheck2,
  Zap,
  FileText,
  Star,
  CreditCard,
  Users,
  Truck,
  PhoneCall,
  Repeat,
  Layers,
  Megaphone,
  FlaskConical,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Search,
  Sparkles,
  Copy,
  Check,
  X,
  HelpCircle,
  SlidersHorizontal,
  ArrowLeft,
  Building2,
  FlaskRound,
  Command,
  Settings,
  Phone,
  Globe,
  Kanban,
  Bot,
  Camera,
  Mic,
  Navigation,
  BarChart3,
} from 'lucide-react';
import { PocketDeskLogo, PocketDeskWordmark } from '@/components/ui/PocketDeskLogo';
import { WorkspaceModeToggle } from '@/components/ui/spatial';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { isFounderUser } from '@/config/access';
import { buildAppUrl, buildSiteUrl } from '@/lib/domains';
import { dataService, encodeMagicConfig } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import {
  BusinessVertical,
  CustomValues,
  DayOfWeek,
  Tenant,
  WorkspaceView,
  ZeroOnboardingConfig,
} from '@/types/pocketdesk';
import { CommandCenter } from './CommandCenter';
import { ThreePaneInbox } from './ThreePaneInbox';
import { BookingEngine } from './BookingEngine';
import { AppointmentBookingHub } from '@/components/booking/AppointmentBookingHub';
import { LandingPageStudio } from '@/components/landing/LandingPageStudio';
import { ContactsPageView } from '@/components/contacts/ContactsPageView';
import { WorkflowStudio } from '@/components/automations/WorkflowStudio';
import {
  DialerLaunchTarget,
  WorkspaceRouteProvider,
} from './WorkspaceRouteContext';
import {
  FeatureLabManager,
  MarketingHubModule,
  SaaSRebillingTracker,
  SnapshotsManager,
} from '@/components/hq/FounderHQModules';
import { AgencySettingsView } from '@/components/hq/AgencySettingsView';
import { SalesPipelinesWorkspace } from '@/components/hq/SalesPipelinesWorkspace';
import { AiAssistantMissionControl } from '@/components/hq/AiAssistantMissionControl';
import { WebTelemetryDashboard } from '@/components/hq/WebTelemetryDashboard';
import {
  CrewDispatchView,
  DatabaseReactivationView,
  JobsAndReviewsView,
  MaintenanceClubsView,
  QuickQuoteWidgetView,
  QuoteToCashView,
  VoiceReceptionistView,
} from '@/components/client/ClientModules';
import { ClientSettingsView } from '@/components/client/ClientSettingsView';
import { PhoneDialerPopover } from '@/components/shell/PhoneDialerPopover';

interface WorkspaceShellProps {
  tenantSlug: string;
  magicWelcomeBusinessName?: string;
  routeMode?: boolean;
  children?: React.ReactNode;
}

type DrawerType =
  | null
  | 'new_account'
  | 'new_request'
  | 'availability'
  | 'custom_values'
  | 'snippets';

type NavGroupKey = 'CORE' | 'OPERATIONS' | 'GROWTH' | 'SYSTEM';

interface NavItem {
  id: WorkspaceView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  labTag?: boolean;
  group: NavGroupKey;
}

function viewFromPathname(pathname: string, isHQ: boolean): WorkspaceView {
  if (isHQ) {
    if (pathname.startsWith('/hq/assistant')) return 'assistant';
    if (pathname.startsWith('/hq/analytics')) return 'analytics';
    if (pathname.startsWith('/hq/outreach')) return 'inbox';
    if (pathname.startsWith('/hq/contacts')) return 'contacts';
    if (pathname.startsWith('/hq/pipelines')) return 'pipelines';
    if (pathname.startsWith('/hq/calendar')) return 'calendar';
    if (pathname.startsWith('/hq/booking')) return 'booking_hub';
    if (pathname.startsWith('/hq/landing-pages')) return 'landing_page';
    if (pathname.startsWith('/hq/automations')) return 'automations';
    if (pathname.startsWith('/hq/marketing')) return 'marketing_hub';
    if (pathname.startsWith('/hq/snapshots')) return 'snapshots';
    if (pathname.startsWith('/hq/feature-lab')) return 'feature_lab';
    if (pathname.startsWith('/hq/billing')) return 'saas_rebilling';
    if (pathname.startsWith('/hq/settings')) return 'settings';
    return 'command_center';
  }
  if (pathname.endsWith('/inbox')) return 'inbox';
  if (pathname.includes('/contacts')) return 'contacts';
  if (pathname.endsWith('/calendar')) return 'calendar';
  if (pathname.includes('/booking')) return 'booking_hub';
  if (pathname.endsWith('/website')) return 'landing_page';
  if (pathname.endsWith('/quote-form')) return 'quote_form';
  if (pathname.endsWith('/jobs')) return 'jobs_reviews';
  if (pathname.endsWith('/automations')) return 'automations';
  if (pathname.endsWith('/estimates')) return 'quote_to_cash';
  if (pathname.endsWith('/reactivation')) return 'reactivation';
  if (pathname.endsWith('/dispatch')) return 'crew_dispatch';
  if (pathname.endsWith('/voice-ai')) return 'voice_receptionist';
  if (pathname.endsWith('/memberships')) return 'maintenance_clubs';
  if (pathname.endsWith('/settings')) return 'settings';
  return 'command_center';
}

function getHqBreadcrumb(view: WorkspaceView, pathname: string): string[] {
  if (view === 'assistant') return ['HQ', 'ASSISTANT', 'MISSION CONTROL'];
  if (view === 'analytics') return ['HQ', 'TELEMETRY', 'WEB ANALYTICS'];
  if (view === 'inbox') return ['HQ', 'OUTREACH', 'THREADS'];
  if (view === 'contacts') {
    return pathname.endsWith('/new')
      ? ['HQ', 'CONTACTS', 'NEW']
      : ['HQ', 'CONTACTS', 'DIRECTORY'];
  }
  if (view === 'pipelines') return ['HQ', 'PIPELINES', 'DEALS'];
  if (view === 'calendar') return ['HQ', 'CALENDAR', 'SCHEDULE'];
  if (view === 'booking_hub') {
    if (pathname.endsWith('/links')) return ['HQ', 'BOOKING', 'LINKS'];
    if (pathname.endsWith('/prep')) return ['HQ', 'BOOKING', 'PREP'];
    return ['HQ', 'BOOKING', 'HUB'];
  }
  if (view === 'landing_page') return ['HQ', 'GROWTH', 'LANDING PAGES'];
  if (view === 'automations') return ['HQ', 'OPS', 'AUTOMATIONS'];
  if (view === 'marketing_hub') return ['HQ', 'GROWTH', 'MARKETING'];
  if (view === 'snapshots') return ['HQ', 'GROWTH', 'SNAPSHOTS'];
  if (view === 'feature_lab') return ['HQ', 'SYSTEM', 'FEATURE LAB'];
  if (view === 'saas_rebilling') return ['HQ', 'SYSTEM', 'BILLING'];
  if (view === 'settings') return ['HQ', 'SYSTEM', 'SETTINGS'];
  return ['HQ', 'DASHBOARD', 'OVERVIEW'];
}

function pathForView(
  view: WorkspaceView,
  isHQ: boolean,
  slug: string,
  token: string | null,
  convId?: string
): string {
  let base = '';
  if (isHQ) {
    switch (view) {
      case 'assistant':
        base = '/hq/assistant';
        break;
      case 'analytics':
        base = '/hq/analytics';
        break;
      case 'inbox':
        base = '/hq/outreach';
        break;
      case 'contacts':
        base = '/hq/contacts';
        break;
      case 'pipelines':
        base = '/hq/pipelines';
        break;
      case 'calendar':
        base = '/hq/calendar';
        break;
      case 'booking_hub':
        base = '/hq/booking';
        break;
      case 'landing_page':
        base = '/hq/landing-pages';
        break;
      case 'automations':
        base = '/hq/automations';
        break;
      case 'marketing_hub':
        base = '/hq/marketing';
        break;
      case 'snapshots':
        base = '/hq/snapshots';
        break;
      case 'feature_lab':
        base = '/hq/feature-lab';
        break;
      case 'saas_rebilling':
        base = '/hq/billing';
        break;
      case 'settings':
        base = '/hq/settings';
        break;
      default:
        base = '/hq';
    }
  } else {
    switch (view) {
      case 'inbox':
        base = `/app/${slug}/inbox`;
        break;
      case 'contacts':
        base = `/app/${slug}/contacts`;
        break;
      case 'calendar':
        base = `/app/${slug}/calendar`;
        break;
      case 'booking_hub':
        base = `/app/${slug}/booking`;
        break;
      case 'landing_page':
        base = `/app/${slug}/website`;
        break;
      case 'quote_form':
        base = `/app/${slug}/quote-form`;
        break;
      case 'jobs_reviews':
        base = `/app/${slug}/jobs`;
        break;
      case 'automations':
        base = `/app/${slug}/automations`;
        break;
      case 'quote_to_cash':
        base = `/app/${slug}/estimates`;
        break;
      case 'reactivation':
        base = `/app/${slug}/reactivation`;
        break;
      case 'crew_dispatch':
        base = `/app/${slug}/dispatch`;
        break;
      case 'voice_receptionist':
        base = `/app/${slug}/voice-ai`;
        break;
      case 'maintenance_clubs':
        base = `/app/${slug}/memberships`;
        break;
      case 'settings':
        base = `/app/${slug}/settings`;
        break;
      default:
        base = `/app/${slug}`;
    }
  }
  const params = new URLSearchParams();
  if (token) params.set('token', token);
  if (convId && view === 'inbox') params.set('conv', convId);
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function WorkspaceShell({
  tenantSlug,
  magicWelcomeBusinessName,
  routeMode = false,
  children,
}: WorkspaceShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tokenParam = searchParams.get('token');
  const convParam = searchParams.get('conv') || undefined;
  const {
    db,
    density,
    setDensity,
    workspaceMode,
    setWorkspaceMode,
    awayModeTier,
    setAwayModeTier,
    pushToast,
    authUser,
    cloudSynced,
    needsBrowserSignIn,
    signInCloud,
    signOutCloud,
  } = usePocketDesk();

  const tenant: Tenant = useMemo(() => {
    return (
      db.tenants.find((t) => t.slug === tenantSlug || t.id === tenantSlug) ??
      db.tenants[0]
    );
  }, [db.tenants, tenantSlug]);

  const isHQ = tenant.id === 'hq';

  const [localView, setLocalView] = useState<WorkspaceView>('command_center');
  const [localConvId, setLocalConvId] = useState<string | undefined>(undefined);
  const activeView = routeMode ? viewFromPathname(pathname, isHQ) : localView;
  const targetConvId = routeMode ? convParam ?? localConvId : localConvId;

  const setActiveView = (view: WorkspaceView, convId?: string) => {
    if (convId) setLocalConvId(convId);
    if (routeMode) {
      router.push(pathForView(view, isHQ, tenant.slug, tokenParam, convId));
    } else {
      setLocalView(view);
    }
  };
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdActiveIdx, setCmdActiveIdx] = useState(0);
  const [activeDrawer, setActiveDrawer] = useState<DrawerType>(null);
  const [customValuesTenantId, setCustomValuesTenantId] = useState(tenant.id);
  const [helpOpen, setHelpOpen] = useState(false);
  const [magicBannerDismissed, setMagicBannerDismissed] = useState(false);
  const [copiedBannerMagic, setCopiedBannerMagic] = useState(false);
  const [dialerOpen, setDialerOpen] = useState(false);
  const [dialerTarget, setDialerTarget] = useState<DialerLaunchTarget | null>(null);
  const [aiCoPilotActive, setAiCoPilotActive] = useState(true);
  const oauthHandledRef = useRef<string | null>(null);

  // Drawer states
  const [newAccMode, setNewAccMode] = useState<'ai' | 'snapshot' | 'prospect'>('ai');
  const [aiQuery, setAiQuery] = useState('');
  const [aiCreating, setAiCreating] = useState(false);
  const [snapNewName, setSnapNewName] = useState('');
  const [snapNewCity, setSnapNewCity] = useState('');
  const [snapSelectedId, setSnapSelectedId] = useState(
    db.snapshots[0]?.id || 'snap-detailing'
  );
  const [prospectName, setProspectName] = useState('');
  const [prospectCity, setProspectCity] = useState('');
  const [prospectVertical, setProspectVertical] =
    useState<BusinessVertical>('detailing');
  const [prospectPhone, setProspectPhone] = useState('');

  // New Request Drawer state
  const [reqName, setReqName] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqService, setReqService] = useState('');
  const [reqValue, setReqValue] = useState('0');
  const [reqNotes, setReqNotes] = useState('');

  const [snippetShortcut, setSnippetShortcut] = useState('/intro');
  const [snippetTitle, setSnippetTitle] = useState('');
  const [snippetBody, setSnippetBody] = useState('');

  // Pull & merge server-persisted public bookings / demo leads created on getpocketdesk.ca
  useEffect(() => {
    const slug = tenant.id === 'hq' ? 'pocket-desk' : tenant.slug;
    if (!slug) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/bookings?slug=${encodeURIComponent(slug)}`,
          { cache: 'no-store' }
        );
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as {
          ok?: boolean;
          bookings?: Parameters<typeof dataService.mergeServerBookingsAndLeads>[1];
          leads?: Parameters<typeof dataService.mergeServerBookingsAndLeads>[2];
        };
        if (!json.ok || cancelled) return;
        const { addedBookings, addedLeads } = dataService.mergeServerBookingsAndLeads(
          tenant.id,
          json.bookings || [],
          json.leads || []
        );
        if (!cancelled && (addedBookings > 0 || addedLeads > 0)) {
          pushToast({
            title:
              addedBookings > 0
                ? `Synced ${addedBookings} online booking${addedBookings === 1 ? '' : 's'}`
                : `Synced ${addedLeads} demo link request${addedLeads === 1 ? '' : 's'}`,
            description: 'Pulled from getpocketdesk.ca.',
          });
        }
      } catch {
        // silent offline fallback
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tenant.id, tenant.slug, pushToast]);

  // Sync OAuth Google Workspace callback query params into dataService
  useEffect(() => {
    const connected = searchParams.get('google_connected');
    const oauthErr = searchParams.get('google_error');
    const googleTenant = searchParams.get('google_tenant') || tenant.id;
    const googleEmail = searchParams.get('google_email') || undefined;
    const scopeParam = searchParams.get('google_scope');
    const scope =
      scopeParam === 'calendar' || scopeParam === 'gmail' ? scopeParam : 'all';

    if (connected === '1') {
      const key = `${connected}-${googleTenant}-${googleEmail || ''}-${scope}`;
      if (oauthHandledRef.current === key) return;
      oauthHandledRef.current = key;
      dataService.connectGoogleWorkspace(googleTenant, {
        email: googleEmail,
        mode: 'oauth',
        scope,
      });
      pushToast({
        title: 'Google Workspace Connected (Live OAuth)',
        description: googleEmail
          ? `Synced Calendar, Meet & Gmail for ${googleEmail}`
          : 'Calendar, Meet, Gmail & Google Voice Bridge ready.',
      });
    } else if (oauthErr) {
      const errKey = `err-${oauthErr}-${googleTenant}`;
      if (oauthHandledRef.current === errKey) return;
      oauthHandledRef.current = errKey;
      pushToast({
        tone: 'warning',
        title: 'Google OAuth Connection Incomplete',
        description:
          oauthErr === 'oauth_not_configured'
            ? 'Open Settings and click Connect to authorize your Google account.'
            : `Google returned: ${oauthErr}`,
      });
    }
  }, [pushToast, searchParams, tenant.id]);

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setCmdOpen(false);
        setSwitcherOpen(false);
        setDialerOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const unreadChatsCount = useMemo(() => {
    return dataService
      .getConversations(tenant.id)
      .filter((c) => c.unreadCount > 0 || c.status === 'needs_owner').length;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, tenant.id]);

  const navItems: NavItem[] = useMemo(() => {
    if (isHQ) {
      return [
        { id: 'command_center', label: 'Command Center', icon: LayoutDashboard, group: 'CORE' },
        { id: 'assistant', label: 'AI Assistant', icon: Bot, group: 'CORE' },
        {
          id: 'inbox',
          label: 'Outreach Inbox',
          icon: MessageSquare,
          badge: unreadChatsCount,
          group: 'CORE',
        },
        { id: 'contacts', label: 'Contacts', icon: Users, group: 'CORE' },
        { id: 'pipelines', label: 'Sales Pipelines', icon: Kanban, group: 'CORE' },
        { id: 'calendar', label: 'Calendar', icon: Calendar, group: 'OPERATIONS' },
        {
          id: 'booking_hub',
          label: 'Appointment Booking',
          icon: CalendarCheck2,
          group: 'OPERATIONS',
        },
        { id: 'automations', label: 'Automations', icon: Zap, group: 'OPERATIONS' },
        {
          id: 'landing_page',
          label: 'Landing Pages',
          icon: Globe,
          group: 'GROWTH',
        },
        {
          id: 'analytics',
          label: 'Web Telemetry',
          icon: BarChart3,
          group: 'GROWTH',
        },
        { id: 'marketing_hub', label: 'Marketing Hub', icon: Megaphone, group: 'GROWTH' },
        { id: 'snapshots', label: 'Snapshots & Values', icon: Layers, group: 'GROWTH' },
        { id: 'feature_lab', label: 'Feature Lab', icon: FlaskConical, group: 'SYSTEM' },
        { id: 'saas_rebilling', label: 'SaaS Rebilling', icon: DollarSign, group: 'SYSTEM' },
        { id: 'settings', label: 'Agency Settings', icon: Settings, group: 'SYSTEM' },
      ];
    }

    const base: NavItem[] = [
      { id: 'command_center', label: 'Command Center', icon: LayoutDashboard, group: 'CORE' },
      {
        id: 'inbox',
        label: 'Inbox & Rescue',
        icon: MessageSquare,
        badge: unreadChatsCount,
        group: 'CORE',
      },
      { id: 'contacts', label: 'Contacts', icon: Users, group: 'CORE' },
      { id: 'calendar', label: 'Calendar', icon: Calendar, group: 'OPERATIONS' },
      {
        id: 'booking_hub',
        label: 'Appointment Booking',
        icon: CalendarCheck2,
        group: 'OPERATIONS',
      },
      { id: 'jobs_reviews', label: 'Jobs & 5-Star Reviews', icon: Star, group: 'OPERATIONS' },
      {
        id: 'landing_page',
        label: 'Service Website',
        icon: Globe,
        group: 'GROWTH',
      },
      { id: 'quote_form', label: 'Quick Quote Form', icon: FileText, group: 'GROWTH' },
    ];

    if (dataService.isFeatureEnabled(tenant.id, 'quote_to_cash_text_to_pay')) {
      base.push({
        id: 'quote_to_cash',
        label: 'Quote-to-Cash',
        icon: CreditCard,
        group: 'GROWTH',
      });
    }
    if (dataService.isFeatureEnabled(tenant.id, 'database_reactivation')) {
      base.push({
        id: 'reactivation',
        label: 'Reactivation Blasts',
        icon: Users,
        labTag: true,
        group: 'GROWTH',
      });
    }
    if (dataService.isFeatureEnabled(tenant.id, 'crew_dispatch_board')) {
      base.push({
        id: 'crew_dispatch',
        label: 'Crew Dispatch',
        icon: Truck,
        labTag: true,
        group: 'OPERATIONS',
      });
    }
    if (dataService.isFeatureEnabled(tenant.id, 'ai_voice_receptionist')) {
      base.push({
        id: 'voice_receptionist',
        label: 'AI Voice Receptionist',
        icon: PhoneCall,
        labTag: true,
        group: 'OPERATIONS',
      });
    }
    if (dataService.isFeatureEnabled(tenant.id, 'recurring_maintenance_clubs')) {
      base.push({
        id: 'maintenance_clubs',
        label: 'Maintenance Clubs',
        icon: Repeat,
        labTag: true,
        group: 'GROWTH',
      });
    }

    base.push(
      { id: 'automations', label: 'Automations', icon: Zap, group: 'SYSTEM' },
      { id: 'settings', label: 'Account Settings', icon: Settings, group: 'SYSTEM' }
    );

    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, isHQ, tenant.id, unreadChatsCount]);

  function handleNavigate(view: WorkspaceView, convId?: string) {
    setActiveView(view, convId);
  }

  function handleOpenNewRequestDrawer() {
    setReqService(tenant.services[0]?.name || '');
    setReqValue(String(tenant.services[0]?.defaultPrice || 0));
    setActiveDrawer('new_request');
  }

  function handleCreateNewRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!reqName.trim() || !reqPhone.trim()) return;
    const conv = dataService.createConversationRequest(tenant.id, {
      contactName: reqName.trim(),
      contactPhone: reqPhone.trim(),
      contactEmail: reqEmail.trim() || undefined,
      requestedService:
        reqService.trim() || tenant.services[0]?.name || 'Service Estimate',
      estimatedValue: Number(reqValue) || 0,
      initialMessage: reqNotes.trim() || undefined,
    });
    setReqName('');
    setReqPhone('');
    setReqEmail('');
    setReqNotes('');
    setActiveDrawer(null);
    setActiveView('inbox', conv.id);
    pushToast({
      title: isHQ
        ? `Added Contact: ${conv.contactName}`
        : `New Job Request: ${conv.contactName}`,
      description: 'Thread created inside Inbox.',
    });
  }

  function copyTenantMagicLink() {
    const cfg: ZeroOnboardingConfig = {
      businessName: tenant.name,
      vertical: tenant.vertical,
      city: tenant.city,
      phone: tenant.phone,
      brandTone: tenant.brandTone,
      topServices: tenant.services.map((s) => ({
        name: s.name,
        priceRange: s.priceRange,
        defaultPrice: s.defaultPrice,
        durationMins: s.durationMins,
      })),
      customMissedCallScript: tenant.missedCallScript,
      sampleJobRequests: [],
    };
    const url = buildAppUrl(`/?config=${encodeMagicConfig(cfg)}`);
    navigator.clipboard?.writeText(url);
    setCopiedBannerMagic(true);
    pushToast({
      title: `Magic Link copied for ${tenant.name}`,
    });
    window.setTimeout(() => setCopiedBannerMagic(false), 1800);
  }

  // Availability Drawer state
  const availabilityRule = useMemo(
    () => dataService.getAvailabilityRule(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  // Custom Values Drawer tenant
  const customValuesTarget = useMemo(
    () =>
      db.tenants.find((t) => t.id === customValuesTenantId) ?? tenant,
    [db.tenants, customValuesTenantId, tenant]
  );
  const [cvEdits, setCvEdits] = useState<Record<string, CustomValues>>({});
  const cvDraft = cvEdits[customValuesTarget.id] ?? customValuesTarget.customValues;
  const setCvDraft = (updater: (prev: CustomValues) => CustomValues) => {
    setCvEdits((prev) => ({
      ...prev,
      [customValuesTarget.id]: updater(
        prev[customValuesTarget.id] ?? customValuesTarget.customValues
      ),
    }));
  };

  // Command palette items
  const isFounder = isFounderUser(authUser);

  function copyClientSpecializedLink() {
    if (!tenant.accessToken) return;
    const url = buildAppUrl(`/app/${tenant.slug}?token=${tenant.accessToken}`);
    navigator.clipboard?.writeText(url);
    pushToast({
      title: `Specialized client link copied for ${tenant.name}`,
      description: 'Grants isolated access to this workspace only.',
    });
  }

  const cmdItems = useMemo(() => {
    const list: {
      id: string;
      label: string;
      subtitle?: string;
      group: string;
      shortcut?: string;
      action: () => void;
    }[] = [
      {
        id: 'act-new-req',
        label: isHQ ? 'New Quote / Log Outreach Contact' : 'New Quote / Job Request',
        group: 'Quick Actions',
        shortcut: 'N',
        action: () => handleOpenNewRequestDrawer(),
      },
      {
        id: 'act-dialer',
        label: 'Log Call / Open Phone Dialer',
        group: 'Quick Actions',
        shortcut: 'C',
        action: () => {
          setDialerTarget(null);
          setDialerOpen(true);
        },
      },
      ...(isHQ
        ? [
            {
              id: 'act-away-toggle',
              label:
                awayModeTier === 0
                  ? 'Toggle Away Mode ON (Tier 2: Auto-Rescue)'
                  : `Disable Away Mode (Currently Tier ${awayModeTier})`,
              group: 'Quick Actions',
              shortcut: 'A',
              action: () => {
                const next = awayModeTier === 0 ? 2 : 0;
                setAwayModeTier(next);
                pushToast({
                  tone: next === 0 ? 'success' : 'warning',
                  title:
                    next === 0
                      ? 'AI Active — Returned from Away Mode'
                      : 'Away Mode Engaged: Tier 2 (Auto-Rescue)',
                });
              },
            },
            {
              id: 'act-assistant',
              label: 'Open AI Executive Assistant (/hq/assistant)',
              group: 'Quick Actions',
              action: () => handleNavigate('assistant'),
            },
            {
              id: 'act-analytics',
              label: 'Open Web Telemetry & Analytics (/hq/analytics)',
              group: 'Quick Actions',
              action: () => handleNavigate('analytics'),
            },
          ]
        : []),
      {
        id: 'act-mode-toggle',
        label:
          workspaceMode === 'desk'
            ? 'Switch to Truck Mode (Field Ergonomics)'
            : 'Switch to Desk Mode (High-Density HUD)',
        group: 'Quick Actions',
        shortcut: 'M',
        action: () => {
          const next = workspaceMode === 'desk' ? 'truck' : 'desk';
          setWorkspaceMode(next);
          pushToast({
            tone: 'info',
            title:
              next === 'truck'
                ? 'Truck Mode Active — 48px touch targets'
                : 'Desk Mode Active — High-density telemetry',
          });
        },
      },
      {
        id: 'act-booking-hub',
        label: 'Open Appointment Booking & Prep',
        group: 'Quick Actions',
        action: () => handleNavigate('booking_hub'),
      },
      {
        id: 'act-avail',
        label: 'Edit Availability Rules',
        group: 'Quick Actions',
        action: () => setActiveDrawer('availability'),
      },
    ];

    // Live contact & conversation search
    const q = cmdQuery.trim().toLowerCase();
    const contacts = dataService.getContacts(tenant.id);
    const matchedContacts = (
      q
        ? contacts.filter(
            (c) =>
              c.name.toLowerCase().includes(q) ||
              (c.phone || '').toLowerCase().includes(q) ||
              (c.email || '').toLowerCase().includes(q)
          )
        : contacts
    ).slice(0, q ? 6 : 3);

    matchedContacts.forEach((c) => {
      list.push({
        id: `contact-${c.id}`,
        label: c.name,
        subtitle: c.phone || c.email || c.companyOrCity || 'Contact',
        group: 'Contacts',
        action: () => {
          if (routeMode) {
            router.push(
              isHQ
                ? `/hq/contacts?contact=${encodeURIComponent(c.id)}`
                : `/app/${tenant.slug}/contacts?contact=${encodeURIComponent(c.id)}`
            );
          } else {
            handleNavigate('contacts');
          }
        },
      });
    });

    const convs = dataService.getConversations(tenant.id);
    const matchedConvs = (
      q
        ? convs.filter(
            (c) =>
              c.contactName.toLowerCase().includes(q) ||
              (c.requestedService || '').toLowerCase().includes(q) ||
              (c.lastMessagePreview || '').toLowerCase().includes(q)
          )
        : convs
    ).slice(0, q ? 6 : 3);

    matchedConvs.forEach((c) => {
      list.push({
        id: `conv-${c.id}`,
        label: `${c.contactName} — ${c.requestedService}`,
        subtitle: c.lastMessagePreview || c.channel,
        group: isHQ ? 'Threads' : 'Job Requests',
        action: () => handleNavigate('inbox', c.id),
      });
    });

    if (isFounder) {
      list.push(
        {
          id: 'act-new',
          label: '+ Create Sub-Account / Add Prospect',
          group: 'Founder Actions',
          action: () => setActiveDrawer('new_account'),
        },
        {
          id: 'act-magic',
          label: `Copy Magic Link for ${tenant.name}`,
          group: 'Founder Actions',
          action: () => copyTenantMagicLink(),
        },
        {
          id: 'act-client-link',
          label: `Copy Specialized Client Link for ${tenant.name}`,
          group: 'Founder Actions',
          action: () => copyClientSpecializedLink(),
        }
      );

      db.tenants.forEach((t) => {
        list.push({
          id: `t-${t.id}`,
          label:
            t.id === 'hq'
              ? 'Switch to Founder HQ'
              : `Enter Account: ${t.name}${t.isSandbox ? ' [Sandbox]' : ''}`,
          group: 'Workspaces',
          action: () => router.push(t.id === 'hq' ? '/hq' : `/app/${t.slug}`),
        });
      });
    }

    navItems.forEach((item) => {
      list.push({
        id: `v-${item.id}`,
        label: `Go to ${item.label}`,
        group: 'Views',
        action: () => setActiveView(item.id),
      });
    });

    if (isHQ && isFounder) {
      db.featureFlags.forEach((f) => {
        list.push({
          id: `ff-${f.key}`,
          label: `Toggle Flag: ${f.name} (Global ${f.globalEnabled ? 'ON' : 'OFF'})`,
          group: 'Feature Lab',
          action: () => {
            dataService.setGlobalFeatureFlag(f.key, !f.globalEnabled);
            pushToast({
              title: `${f.name} Global: ${!f.globalEnabled ? 'ON' : 'OFF'}`,
            });
          },
        });
      });
    }

    if (!q) return list;
    return list.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        (i.subtitle || '').toLowerCase().includes(q)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, tenant, navItems, isHQ, isFounder, cmdQuery, awayModeTier, workspaceMode]);

  async function handleCreateFromAI(e: React.FormEvent) {
    e.preventDefault();
    if (!aiQuery.trim() || aiCreating) return;
    setAiCreating(true);
    const cfg = await geminiService.generateZeroOnboarding(aiQuery.trim());
    const created = dataService.createSubAccountFromConfig(cfg, {
      planTier: 'full_os',
    });
    setAiCreating(false);
    setAiQuery('');
    setActiveDrawer(null);
    pushToast({ title: `Created Sub-Account: ${created.name}` });
    router.push(`/app/${created.slug}`);
  }

  function handleCreateFromSnapshot(e: React.FormEvent) {
    e.preventDefault();
    if (!snapNewName.trim()) return;
    const snap =
      db.snapshots.find((s) => s.id === snapSelectedId) ?? db.snapshots[0];
    const created = dataService.createSubAccountFromConfig(
      {
        businessName: snapNewName.trim(),
        vertical: snap.vertical,
        city: snapNewCity.trim(),
        phone: '',
        brandTone: snap.brandTone,
        topServices: snap.services.map((s) => ({
          name: s.name,
          priceRange: s.priceRange,
          defaultPrice: s.defaultPrice,
          durationMins: s.durationMins,
        })),
        customMissedCallScript: snap.missedCallScript,
        sampleJobRequests: [],
      },
      { planTier: 'full_os', snapshotId: snap.id }
    );
    setSnapNewName('');
    setActiveDrawer(null);
    pushToast({ title: `Cloned ${snap.name} into ${created.name}` });
    router.push(`/app/${created.slug}`);
  }

  function handleAddProspect(e: React.FormEvent) {
    e.preventDefault();
    if (!prospectName.trim()) return;
    const snap =
      db.snapshots.find((s) => s.vertical === prospectVertical) ??
      db.snapshots[0];
    const cfg: ZeroOnboardingConfig = {
      businessName: prospectName.trim(),
      vertical: prospectVertical,
      city: prospectCity.trim(),
      phone: prospectPhone.trim(),
      brandTone: snap.brandTone,
      topServices: snap.services.map((s) => ({
        name: s.name,
        priceRange: s.priceRange,
        defaultPrice: s.defaultPrice,
        durationMins: s.durationMins,
      })),
      customMissedCallScript: snap.missedCallScript,
      sampleJobRequests: [],
    };
    const url = buildAppUrl(`/?config=${encodeMagicConfig(cfg)}`);
    const conv = dataService.addHQProspect({
      businessName: prospectName.trim(),
      vertical: prospectVertical,
      city: prospectCity.trim(),
      phone: prospectPhone.trim(),
      magicConfigUrl: url,
    });
    setProspectName('');
    setActiveDrawer(null);
    if (isHQ) {
      setActiveView('inbox', conv.id);
    }
    pushToast({
      title: `Added Prospect: ${conv.contactName}`,
      description: 'Magic Link ready inside HQ Outreach Inbox.',
    });
  }

  return (
    <div
      data-workspace-mode={workspaceMode}
      className={`${
        isHQ ? 'hq-spatial-shell hq-spatial-canvas' : ''
      } min-h-screen bg-[#030305] text-[#F8FAFC] flex flex-col relative`}
    >
      {/* Zero-Setup Magic Link Welcome Pill */}
      {magicWelcomeBusinessName && !magicBannerDismissed && (
        <div className="relative z-10 bg-[#090B10] border-b border-sky-400/25 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-100">
            <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
            <span>
              <strong>Welcome, {magicWelcomeBusinessName}</strong> — your workspace is configured. Add your first job request or connect Google Workspace in Settings.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenNewRequestDrawer}
              className="px-3 py-1 rounded-full pd-btn-primary text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              New Job Request
            </button>
            <button
              type="button"
              onClick={() => setMagicBannerDismissed(true)}
              aria-label="Dismiss welcome banner"
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Founder Viewing-As Client Top Bar (Founder only) */}
      {!isHQ && !magicWelcomeBusinessName && isFounder && (
        <div className="relative z-10 bg-[#090B10] border-b border-white/[0.06] px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>
              Viewing as <strong className="text-white">{tenant.name}</strong> ·
              Plan:{' '}
              <span className="font-mono-num text-sky-300 uppercase">
                {tenant.isSandbox
                  ? 'Internal Sandbox'
                  : tenant.planTier === 'full_os'
                  ? 'Full OS ($449/mo)'
                  : 'Wedge ($199/mo)'}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            {tenant.accessToken && (
              <button
                type="button"
                onClick={copyClientSpecializedLink}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/30 text-[11px] text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                Copy Client Link
              </button>
            )}
            <button
              type="button"
              onClick={copyTenantMagicLink}
              className="px-2.5 py-1 rounded-lg pd-btn-secondary text-[11px] inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedBannerMagic ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              Copy Magic Link
            </button>
            <button
              type="button"
              onClick={() => router.push('/hq')}
              className="px-2.5 py-1 rounded-lg bg-sky-500/12 hover:bg-sky-500/20 border border-sky-400/30 text-[11px] font-medium text-sky-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              Back to Founder HQ
            </button>
          </div>
        </div>
      )}

      <div className="relative z-10 flex-1 flex min-h-0">
        {/* DESKTOP COLLAPSIBLE SIDEBAR */}
        <aside
          className={`hidden md:flex flex-col border-r border-white/[0.07] bg-[#07080C] transition-all duration-150 shrink-0 ${
            sidebarCollapsed ? 'w-[68px]' : 'w-[240px]'
          }`}
        >
          {/* Workspace Header / Switcher (Switcher restricted to Founder) */}
          <div className="p-2.5 border-b border-white/[0.06] relative">
            {isFounder ? (
              <button
                type="button"
                onClick={() => setSwitcherOpen((v) => !v)}
                className="w-full rounded-xl bg-[#0E1117] hover:bg-[#161B22] border border-white/[0.07] hover:border-white/[0.14] px-2.5 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      isHQ
                        ? 'bg-[#161B22] border border-sky-400/30 text-white'
                        : tenant.isSandbox
                        ? 'bg-amber-500/12 text-amber-300 border border-amber-400/30'
                        : 'bg-emerald-500/12 text-emerald-300 border border-emerald-400/30'
                    }`}
                  >
                    {isHQ ? (
                      <PocketDeskLogo size={18} />
                    ) : tenant.isSandbox ? (
                      <FlaskRound className="w-3.5 h-3.5" />
                    ) : (
                      <Building2 className="w-3.5 h-3.5" />
                    )}
                  </div>
                  {!sidebarCollapsed && (
                    <div className="text-left min-w-0">
                      <p className="text-xs font-semibold tracking-[-0.02em] text-slate-100 truncate">
                        {tenant.name}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        {isHQ
                          ? 'Super-Admin OS'
                          : tenant.isSandbox
                          ? 'Sandbox Account'
                          : tenant.city}
                      </p>
                    </div>
                  )}
                </div>
                {!sidebarCollapsed && (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
              </button>
            ) : (
              <div className="w-full rounded-xl bg-[#0E1117] border border-white/[0.07] px-2.5 py-2 flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/12 text-emerald-300 border border-emerald-400/30 flex items-center justify-center shrink-0">
                  <Building2 className="w-3.5 h-3.5" />
                </div>
                {!sidebarCollapsed && (
                  <div className="text-left min-w-0">
                    <p className="text-xs font-semibold tracking-[-0.02em] text-slate-100 truncate">
                      {tenant.name}
                    </p>
                    <p className="text-[10px] text-slate-500 truncate">
                      {tenant.city}
                    </p>
                  </div>
                )}
              </div>
            )}

            <AnimatePresence>
              {isFounder && switcherOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute left-2.5 right-2.5 top-full mt-1.5 z-50 rounded-2xl hq-glass-popover p-2 space-y-1 min-w-[232px]"
                >
                  <p className="px-2 py-1 text-[10px] uppercase tracking-widest font-semibold text-slate-500">
                    Switch Workspace
                  </p>
                  {db.tenants.map((t) => {
                    const active = t.id === tenant.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSwitcherOpen(false);
                          router.push(t.id === 'hq' ? '/hq' : `/app/${t.slug}`);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#161B22] border border-sky-400/30 text-white'
                            : 'text-slate-300 hover:bg-white/[0.04] border border-transparent'
                        }`}
                      >
                        <span className="truncate">
                          {t.name}
                          {t.isSandbox ? ' [Sandbox]' : ''}
                        </span>
                        {t.id === 'hq' && (
                          <span className="text-[10px] font-mono-num text-sky-400">
                            HQ
                          </span>
                        )}
                      </button>
                    );
                  })}
                  <div className="pt-1 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => {
                        setSwitcherOpen(false);
                        setActiveDrawer('new_account');
                      }}
                      className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-medium text-emerald-400 hover:bg-emerald-500/10 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create Sub-Account
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Grouped Nav Links */}
          <nav className="flex-1 px-2 py-2.5 overflow-y-auto">
            {(['CORE', 'OPERATIONS', 'GROWTH', 'SYSTEM'] as NavGroupKey[]).map(
              (groupKey, groupIdx) => {
                const items = navItems.filter((n) => n.group === groupKey);
                if (items.length === 0) return null;
                return (
                  <div
                    key={groupKey}
                    className={groupIdx > 0 ? 'mt-3.5 space-y-0.5' : 'space-y-0.5'}
                  >
                    {!sidebarCollapsed && (
                      <p className="px-2.5 pb-1 text-[10px] uppercase tracking-widest font-semibold text-slate-500">
                        {groupKey}
                      </p>
                    )}
                    {sidebarCollapsed && groupIdx > 0 && (
                      <div className="mx-2.5 mb-2 border-t border-white/[0.06]" />
                    )}
                    {items.map((item) => {
                      const Icon = item.icon;
                      const active = activeView === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          title={sidebarCollapsed ? item.label : undefined}
                          onClick={() => setActiveView(item.id)}
                          className={`relative w-full rounded-lg px-2.5 py-[7px] text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'text-white'
                              : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.035]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="hqSidebarActive"
                              transition={{
                                type: 'spring',
                                stiffness: 460,
                                damping: 34,
                              }}
                              className="absolute inset-0 rounded-lg bg-[#00E5FF]/[0.08] border border-[#00E5FF]/20"
                            >
                              <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-r-full bg-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.95)]" />
                            </motion.span>
                          )}
                          <div className="relative flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                                active ? 'text-[#00E5FF]' : 'text-slate-500'
                              }`}
                            />
                            {!sidebarCollapsed && (
                              <span className="truncate">{item.label}</span>
                            )}
                          </div>
                          {!sidebarCollapsed && (
                            <div className="relative flex items-center gap-1.5">
                              {item.labTag && (
                                <span className="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-amber-500/12 border border-amber-500/25 text-amber-300">
                                  Lab
                                </span>
                              )}
                              {typeof item.badge === 'number' &&
                                item.badge > 0 && (
                                  <span className="font-mono-num text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#00E5FF]/15 border border-[#00E5FF]/35 text-[#7CF0FF]">
                                    {item.badge}
                                  </span>
                                )}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              }
            )}
          </nav>

          {/* Bottom Controls: Hardware AI Status Pill + Help & Shortcuts + Collapse */}
          <div className="p-2 border-t border-white/[0.07] space-y-1 relative">
            {isHQ && (
              <button
                type="button"
                onClick={() => setActiveView('assistant')}
                title={
                  awayModeTier === 0
                    ? 'AI Executive Assistant Active — click for Mission Control'
                    : `Away Mode Tier ${awayModeTier} — click to configure`
                }
                className={`w-full rounded-lg border px-2.5 py-2 flex items-center gap-2 transition-colors cursor-pointer ${
                  awayModeTier === 0
                    ? 'bg-[#10B981]/[0.07] border-[#10B981]/25 hover:border-[#10B981]/45 text-emerald-300'
                    : 'bg-[#F59E0B]/[0.08] border-[#F59E0B]/30 hover:border-[#F59E0B]/55 text-amber-300'
                }`}
              >
                <span className="relative flex h-2 w-2 shrink-0 mx-auto md:mx-0">
                  <span
                    className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${
                      awayModeTier === 0 ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                    }`}
                  />
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      awayModeTier === 0
                        ? 'bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.9)]'
                        : 'bg-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.9)]'
                    }`}
                  />
                </span>
                {!sidebarCollapsed && (
                  <span className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.06em] truncate">
                    {awayModeTier === 0
                      ? 'AI ACTIVE'
                      : `AWAY MODE: TIER ${awayModeTier}`}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setHelpOpen((v) => !v)}
              className="w-full rounded-lg px-2.5 py-1.5 text-xs text-slate-400 hover:text-slate-100 hover:bg-white/[0.035] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0 text-slate-500" />
              {!sidebarCollapsed && <span>Shortcuts &amp; Density</span>}
            </button>

            <AnimatePresence>
              {helpOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute bottom-full left-2 right-2 mb-2 rounded-2xl hq-glass-popover p-3.5 z-50 space-y-2.5 min-w-[224px]"
                >
                  <p className="text-xs font-semibold text-slate-100 tracking-[-0.02em]">
                    Workspace Controls
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Press{' '}
                    <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num text-slate-200">
                      ⌘K
                    </kbd>{' '}
                    anytime to jump across views, contacts, and actions.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setDensity(
                        density === 'comfortable' ? 'compact' : 'comfortable'
                      )
                    }
                    className="w-full py-1.5 px-3 rounded-lg pd-btn-secondary text-[11px] font-medium flex items-center justify-between cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3 h-3 text-slate-400" />
                      Row Density
                    </span>
                    <span className="font-mono-num text-sky-400 capitalize">
                      {density}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHelpOpen(false);
                      setActiveView('settings');
                    }}
                    className="w-full py-1.5 px-3 rounded-lg pd-btn-secondary text-[11px] font-medium cursor-pointer"
                  >
                    Open Settings
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label="Toggle sidebar"
              className="w-full rounded-lg px-2.5 py-1.5 text-xs text-slate-400 hover:text-slate-100 hover:bg-white/[0.035] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-500" />
              ) : (
                <>
                  <ChevronLeft className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                  <span>Collapse</span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Minimal 56px Glassmilled Telemetry Topbar */}
          <header className="sticky top-0 z-30 h-14 bg-[#030305]/80 backdrop-blur-md border-b border-white/[0.07] px-3 sm:px-5 grid grid-cols-[1fr_auto] md:grid-cols-[1fr_minmax(220px,360px)_1fr] items-center gap-2 sm:gap-3">
            {/* Left: Dynamic Monospace Breadcrumb */}
            <div className="flex items-center gap-1.5 min-w-0">
              {isHQ ? (
                <div className="flex items-center gap-1.5 min-w-0 font-mono-num text-[11px] tracking-[0.06em]">
                  {getHqBreadcrumb(activeView, pathname).map((seg, idx, arr) => (
                    <React.Fragment key={`${seg}-${idx}`}>
                      {idx > 0 && <span className="text-slate-700">/</span>}
                      <span
                        className={
                          idx === arr.length - 1
                            ? 'text-white font-semibold truncate'
                            : idx === 0
                            ? 'text-[#00E5FF] font-semibold shrink-0'
                            : 'text-slate-400 truncate hidden sm:inline'
                        }
                      >
                        {seg}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
              ) : (
                <>
                  <a
                    href={buildSiteUrl('/')}
                    className="text-xs hover:opacity-90 transition-opacity shrink-0"
                  >
                    <PocketDeskWordmark className="text-xs" />
                  </a>
                  <span className="text-slate-700">/</span>
                  <span className="text-xs font-medium text-slate-400 truncate hidden lg:inline">
                    {tenant.name}
                  </span>
                  <span className="text-slate-700 hidden lg:inline">/</span>
                  <span className="text-xs font-semibold text-slate-100 truncate tracking-[-0.02em]">
                    {navItems.find((n) => n.id === activeView)?.label ||
                      'Command Center'}
                  </span>
                </>
              )}
            </div>

            {/* Center: Global Cmd+K Command Bar Trigger */}
            <div className="hidden md:flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setCmdActiveIdx(0);
                  setCmdOpen(true);
                }}
                className="w-full max-w-[340px] h-8 px-3 rounded-lg bg-[#0A0B10] hover:bg-[#11131B] border border-white/[0.08] hover:border-[#00E5FF]/35 text-[11px] text-slate-400 hover:text-slate-100 inline-flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Search className="w-3.5 h-3.5 text-[#00E5FF]/80 shrink-0" />
                  <span className="truncate">
                    {isHQ
                      ? 'Search leads, run AI command...'
                      : 'Search requests, run AI command...'}
                  </span>
                </span>
                <kbd className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.1] text-slate-300 leading-none shrink-0">
                  ⌘K
                </kbd>
              </button>
            </div>

            {/* Right: Mode Toggle + Live Sync + AI Co-Pilot + Dialer + Primary CTA */}
            <div className="flex items-center justify-end gap-1.5 sm:gap-2">
              <WorkspaceModeToggle
                mode={workspaceMode}
                onChange={(next) => {
                  setWorkspaceMode(next);
                  pushToast({
                    tone: 'info',
                    title:
                      next === 'truck'
                        ? 'Truck Mode Engaged'
                        : 'Desk Mode Engaged',
                    description:
                      next === 'truck'
                        ? 'Large touch targets, sunlight contrast, field bar active.'
                        : 'High-density multi-column telemetry restored.',
                  });
                }}
                compact
              />

              {/* Mobile Cmd+K icon button */}
              <button
                type="button"
                onClick={() => {
                  setCmdActiveIdx(0);
                  setCmdOpen(true);
                }}
                aria-label="Search or jump"
                className="md:hidden h-8 w-8 rounded-lg bg-[#0E1117] border border-white/[0.07] text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
              </button>

              {/* Compact Live Sync Emerald Dot Pill */}
              {(isFounder || isHQ) &&
                (needsBrowserSignIn && typeof window !== 'undefined' ? (
                  <a
                    href={window.location.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-8 px-2.5 rounded-full bg-amber-500/12 border border-amber-500/30 text-[11px] font-medium text-amber-300 inline-flex items-center whitespace-nowrap"
                  >
                    Open in Browser
                  </a>
                ) : authUser ? (
                  <button
                    type="button"
                    onClick={() => void signOutCloud()}
                    title={`Signed in as ${authUser.email || 'Google Account'} — click to sign out`}
                    className="hidden sm:inline-flex h-7 px-2.5 rounded-full bg-emerald-500/[0.08] border border-emerald-500/20 hover:border-emerald-500/35 text-[11px] font-mono-num font-medium text-emerald-300 items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span className="relative flex h-1.5 w-1.5">
                      <span
                        className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                          cloudSynced
                            ? 'bg-emerald-400 animate-ping'
                            : 'bg-amber-400'
                        }`}
                      />
                      <span
                        className={`relative inline-flex rounded-full h-1.5 w-1.5 ${
                          cloudSynced ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                      />
                    </span>
                    <span>{cloudSynced ? 'Live Sync' : 'Syncing'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void signInCloud()}
                    className="hidden sm:inline-flex h-7 px-2.5 rounded-full pd-btn-secondary text-[11px] font-medium items-center gap-1.5 cursor-pointer"
                  >
                    Sign in
                  </button>
                ))}

              {/* AI Co-Pilot Icon Toggle */}
              <button
                type="button"
                onClick={() => {
                  const next = !aiCoPilotActive;
                  setAiCoPilotActive(next);
                  pushToast({
                    tone: 'info',
                    title: next ? 'AI Co-Pilot Active' : 'AI Co-Pilot Paused',
                    description: next
                      ? 'Monitoring replies, triage alerts, and follow-up nudges.'
                      : 'Paused live AI monitoring until re-enabled.',
                  });
                }}
                aria-label="Toggle AI Co-Pilot"
                title={
                  aiCoPilotActive
                    ? 'AI Co-Pilot Active — click to pause'
                    : 'AI Co-Pilot Paused — click to engage'
                }
                className={`h-8 w-8 rounded-lg border inline-flex items-center justify-center transition-all cursor-pointer ${
                  aiCoPilotActive
                    ? 'bg-sky-500/12 border-sky-400/35 text-[#38BDF8] shadow-[0_0_16px_-4px_rgba(56,189,248,0.55)]'
                    : 'bg-[#161B22] border-white/[0.08] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
              </button>

              {/* Dialer Button */}
              <button
                type="button"
                onClick={() => setDialerOpen((v) => !v)}
                aria-label="Open Phone Dialer"
                className={`h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  dialerOpen
                    ? 'bg-emerald-500/15 border border-emerald-400/40 text-emerald-300'
                    : 'pd-btn-secondary'
                }`}
              >
                <Phone className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Dialer</span>
              </button>

              {/* ONE Crisp Primary CTA */}
              <button
                type="button"
                onClick={handleOpenNewRequestDrawer}
                className="h-8 px-3 rounded-lg pd-btn-primary text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {isHQ ? 'New Contact' : 'New Request'}
                </span>
              </button>
            </div>
          </header>

          {/* Truck Mode Field Ergonomics Action Bar (hidden in Desk Mode) */}
          <div className="hq-truck-only sticky top-14 z-20 bg-[#07080C]/95 backdrop-blur-md border-b border-[#F59E0B]/30 px-3 sm:px-5 py-2.5">
            <div className="grid grid-cols-3 gap-2 max-w-2xl">
              <button
                type="button"
                onClick={() => {
                  handleNavigate('inbox');
                  pushToast({
                    tone: 'info',
                    title: 'Voice Note Ready',
                    description: 'Tap the mic icon inside the thread composer to dictate.',
                  });
                }}
                className="min-h-[48px] px-3 rounded-xl bg-[#11131B] hover:bg-[#191D2B] border border-[#00E5FF]/35 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Mic className="w-4 h-4 text-[#00E5FF] shrink-0" />
                <span className="truncate">Voice Note</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNavigate('inbox');
                  pushToast({
                    tone: 'warning',
                    title: 'On-My-Way SMS Ready',
                    description: 'Open any thread to fire a 1-tap ETA text.',
                  });
                }}
                className="min-h-[48px] px-3 rounded-xl bg-[#11131B] hover:bg-[#191D2B] border border-[#F59E0B]/40 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Navigation className="w-4 h-4 text-[#F59E0B] shrink-0" />
                <span className="truncate">On-My-Way</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNavigate('inbox');
                  pushToast({
                    tone: 'info',
                    title: 'Photo-to-Quote Ready',
                    description: 'Upload a job-site photo inside a thread for instant tiered estimates.',
                  });
                }}
                className="min-h-[48px] px-3 rounded-xl bg-[#11131B] hover:bg-[#191D2B] border border-[#10B981]/40 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#10B981] shrink-0" />
                <span className="truncate">Photo Quote</span>
              </button>
            </div>
          </div>

          {/* View Body with crisp module transition */}
          <main
            className={
              activeView === 'inbox'
                ? 'flex-1 w-full max-w-none p-2 sm:p-3 pb-20 lg:pb-3 flex flex-col min-w-0'
                : 'flex-1 w-full max-w-none p-4 sm:p-6 pb-24 md:pb-8 min-w-0'
            }
          >
            <WorkspaceRouteProvider
              value={{
                tenant,
                targetConvId,
                navigateView: handleNavigate,
                openNewRequestDrawer: handleOpenNewRequestDrawer,
                openDrawer: (drawer, cvTenantId) => {
                  if (cvTenantId) setCustomValuesTenantId(cvTenantId);
                  setActiveDrawer(drawer);
                },
                openDialer: (target) => {
                  setDialerTarget(target || null);
                  setDialerOpen(true);
                },
              }}
            >
              <motion.div
                key={`${tenant.id}-${activeView}-${pathname}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                className={
                  activeView === 'inbox'
                    ? 'flex-1 flex flex-col min-h-0 min-w-0'
                    : 'w-full min-w-0'
                }
              >
                {routeMode && children ? (
                  children
                ) : (
                  <>
                    {activeView === 'command_center' && (
                      <CommandCenter
                        tenant={tenant}
                        onNavigate={handleNavigate}
                        onNewRequest={handleOpenNewRequestDrawer}
                        onOpenNewSubAccountDrawer={() =>
                          setActiveDrawer('new_account')
                        }
                      />
                    )}

                    {activeView === 'assistant' && isHQ && (
                      <AiAssistantMissionControl
                        tenant={tenant}
                        onNavigate={handleNavigate}
                      />
                    )}

                    {activeView === 'analytics' && isHQ && (
                      <WebTelemetryDashboard />
                    )}

                  {activeView === 'inbox' && (
                    <ThreePaneInbox
                      tenant={tenant}
                      initialConversationId={targetConvId}
                      onNavigate={handleNavigate}
                      onOpenSnippetsDrawer={() => setActiveDrawer('snippets')}
                    />
                  )}

                  {activeView === 'contacts' && (
                    <ContactsPageView
                      tenant={tenant}
                      onNavigate={handleNavigate}
                    />
                  )}

                  {activeView === 'pipelines' && isHQ && (
                    <SalesPipelinesWorkspace tenant={tenant} />
                  )}

                  {activeView === 'calendar' && (
                    <BookingEngine
                      tenant={tenant}
                      onOpenAvailabilityDrawer={() =>
                        setActiveDrawer('availability')
                      }
                      onNavigate={handleNavigate}
                    />
                  )}

                  {activeView === 'booking_hub' && (
                    <AppointmentBookingHub
                      tenant={tenant}
                      onOpenAvailabilityDrawer={() =>
                        setActiveDrawer('availability')
                      }
                      onNavigate={handleNavigate}
                    />
                  )}

                  {activeView === 'landing_page' && (
                    <LandingPageStudio tenant={tenant} />
                  )}

                  {activeView === 'automations' && (
                    <WorkflowStudio tenant={tenant} />
                  )}

                  {activeView === 'quote_form' && (
                    <QuickQuoteWidgetView
                      tenant={tenant}
                      onNavigate={handleNavigate}
                    />
                  )}

                  {activeView === 'jobs_reviews' && (
                    <JobsAndReviewsView tenant={tenant} />
                  )}

                  {activeView === 'quote_to_cash' && (
                    <QuoteToCashView
                      tenant={tenant}
                      onNavigate={handleNavigate}
                    />
                  )}

                  {activeView === 'reactivation' && (
                    <DatabaseReactivationView tenant={tenant} />
                  )}

                  {activeView === 'crew_dispatch' && (
                    <CrewDispatchView tenant={tenant} />
                  )}

                  {activeView === 'voice_receptionist' && (
                    <VoiceReceptionistView tenant={tenant} />
                  )}

                  {activeView === 'maintenance_clubs' && (
                    <MaintenanceClubsView tenant={tenant} />
                  )}

                  {activeView === 'snapshots' && (
                    <SnapshotsManager
                      onOpenCustomValues={(id) => {
                        setCustomValuesTenantId(id);
                        setActiveDrawer('custom_values');
                      }}
                    />
                  )}

                  {activeView === 'marketing_hub' && <MarketingHubModule />}

                  {activeView === 'feature_lab' && <FeatureLabManager />}

                  {activeView === 'saas_rebilling' && <SaaSRebillingTracker />}

                    {activeView === 'settings' &&
                      (isHQ ? (
                        <AgencySettingsView />
                      ) : (
                        <ClientSettingsView tenant={tenant} />
                      ))}
                  </>
                )}
              </motion.div>
            </WorkspaceRouteProvider>
          </main>
        </div>
      </div>

      {/* FLOATING PHONE DIALER & GOOGLE VOICE BRIDGE POPOVER */}
      <PhoneDialerPopover
        tenant={tenant}
        open={dialerOpen}
        initialTarget={dialerTarget}
        onClose={() => setDialerOpen(false)}
        onLoggedToChat={(convId) => {
          if (convId) handleNavigate('inbox', convId);
        }}
      />

      {/* MOBILE THUMB-FRIENDLY 4-ICON BOTTOM NAVIGATION BAR */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#090B10]/92 backdrop-blur-2xl border-t border-white/[0.06] grid grid-cols-4 px-2">
        {[
          { id: 'command_center' as const, label: 'Home', icon: LayoutDashboard },
          {
            id: 'inbox' as const,
            label: 'Inbox',
            icon: MessageSquare,
            badge: unreadChatsCount,
          },
          { id: 'calendar' as const, label: 'Calendar', icon: Calendar },
          {
            id: isHQ ? ('feature_lab' as const) : ('jobs_reviews' as const),
            label: isHQ ? 'Lab' : 'Reviews',
            icon: isHQ ? FlaskConical : Star,
          },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`flex flex-col items-center justify-center gap-1 relative cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-inset rounded-xl ${
                active ? 'text-[#38BDF8]' : 'text-slate-500'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-bottom-active-bar"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2px] rounded-full bg-[#38BDF8] shadow-[0_0_10px_rgba(56,189,248,0.8)]"
                />
              )}
              <div className="relative">
                <Icon className="w-5 h-5" />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute -top-1 -right-2 w-4 h-4 rounded-full bg-blue-600 text-[9px] font-mono-num text-white flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* GLOBAL COMMAND PALETTE (Cmd/Ctrl + K) */}
      <AnimatePresence>
        {cmdOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-md flex items-start justify-center pt-[11vh] px-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setCmdOpen(false);
                setCmdQuery('');
                setCmdActiveIdx(0);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -6 }}
              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
              className="w-full max-w-xl rounded-xl hq-glass-popover overflow-hidden"
            >
              <div className="px-3.5 py-3 border-b border-white/[0.08] flex items-center gap-2.5 bg-[#07080C]/80">
                <Command className="w-4 h-4 text-[#00E5FF] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={cmdQuery}
                  onChange={(e) => {
                    setCmdQuery(e.target.value);
                    setCmdActiveIdx(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setCmdActiveIdx((prev) =>
                        cmdItems.length > 0 ? (prev + 1) % cmdItems.length : 0
                      );
                    } else if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      setCmdActiveIdx((prev) =>
                        cmdItems.length > 0
                          ? (prev - 1 + cmdItems.length) % cmdItems.length
                          : 0
                      );
                    } else if (e.key === 'Enter' && cmdItems.length > 0) {
                      e.preventDefault();
                      const chosen = cmdItems[cmdActiveIdx] ?? cmdItems[0];
                      setCmdOpen(false);
                      setCmdQuery('');
                      setCmdActiveIdx(0);
                      chosen.action();
                    }
                  }}
                  placeholder={
                    isHQ
                      ? 'Search leads, threads, routes, or run AI command...'
                      : 'Search requests, routes, or quick actions...'
                  }
                  className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    setCmdOpen(false);
                    setCmdQuery('');
                    setCmdActiveIdx(0);
                  }}
                  className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] text-[10px] font-mono-num text-slate-400 hover:text-white cursor-pointer"
                >
                  ESC
                </button>
              </div>
              <div className="max-h-[380px] overflow-y-auto p-1.5 space-y-0.5">
                {cmdItems.length === 0 ? (
                  <p className="py-8 text-center font-mono-num text-xs text-slate-500">
                    No matching routes, contacts, or commands.
                  </p>
                ) : (
                  cmdItems.map((item, idx) => {
                    const isActive = idx === cmdActiveIdx;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setCmdActiveIdx(idx)}
                        onClick={() => {
                          setCmdOpen(false);
                          setCmdQuery('');
                          setCmdActiveIdx(0);
                          item.action();
                        }}
                        className={`w-full text-left px-3 py-2 rounded-lg border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#00E5FF]/[0.09] border-[#00E5FF]/30 text-white'
                            : 'border-transparent text-slate-200 hover:bg-[#11131B]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">
                            {item.label}
                          </p>
                          {item.subtitle && (
                            <p className="font-mono-num text-[10px] text-slate-500 truncate mt-0.5">
                              {item.subtitle}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.shortcut && (
                            <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] font-mono-num text-[9px] text-slate-300">
                              {item.shortcut}
                            </kbd>
                          )}
                          <span className="text-[10px] font-mono-num uppercase tracking-wider text-slate-500">
                            {item.group}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
              <div className="px-3.5 py-2 border-t border-white/[0.06] bg-[#07080C]/70 flex items-center justify-between font-mono-num text-[10px] text-slate-500">
                <span>↑↓ navigate · ↵ execute</span>
                <span>{cmdItems.length} commands</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* RIGHT-HAND SLIDE-OVER DRAWERS */}
      <AnimatePresence>
        {activeDrawer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-[85] bg-black/60 backdrop-blur-md flex justify-end"
            onClick={(e) => {
              if (e.target === e.currentTarget) setActiveDrawer(null);
            }}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="w-full max-w-md hq-glass-popover border-y-0 border-r-0 h-full p-6 overflow-y-auto flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-white/[0.08] mb-5">
                  <h3 className="font-display text-lg font-bold tracking-tight text-slate-50">
                    {activeDrawer === 'new_account' && 'Provision Account / Prospect'}
                    {activeDrawer === 'new_request' &&
                      (isHQ ? 'Log New Outreach Contact' : 'Log New Job Request')}
                    {activeDrawer === 'availability' && 'Availability Rules'}
                    {activeDrawer === 'custom_values' && 'Edit Custom Values'}
                    {activeDrawer === 'snippets' && 'Text Snippets'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer(null)}
                    className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Drawer 0: New Request / Outreach Contact */}
                {activeDrawer === 'new_request' && (
                  <form onSubmit={handleCreateNewRequest} className="space-y-3.5">
                    <p className="text-xs text-slate-400">
                      {isHQ
                        ? 'Create a real outreach thread inside Founder HQ.'
                        : 'Log a customer call, DM, or referral directly into your Inbox.'}
                    </p>
                    <div>
                      <label className="text-[11px] text-slate-400 mb-1 block">
                        Contact Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={reqName}
                        onChange={(e) => setReqName(e.target.value)}
                        placeholder={isHQ ? 'Business or Owner Name' : 'Customer Name'}
                        className="w-full os-input px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] text-slate-400 mb-1 block">
                          Phone Number *
                        </label>
                        <input
                          type="tel"
                          required
                          value={reqPhone}
                          onChange={(e) => setReqPhone(e.target.value)}
                          placeholder="+1 (403) 555-0199"
                          className="w-full os-input px-3 py-2 text-xs font-mono-num"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 mb-1 block">
                          Email (Optional)
                        </label>
                        <input
                          type="email"
                          value={reqEmail}
                          onChange={(e) => setReqEmail(e.target.value)}
                          placeholder="customer@email.com"
                          className="w-full os-input px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] text-slate-400 mb-1 block">
                          {isHQ ? 'Plan Interest' : 'Requested Service'}
                        </label>
                        <input
                          type="text"
                          value={reqService}
                          onChange={(e) => setReqService(e.target.value)}
                          placeholder={tenant.services[0]?.name || 'Service Estimate'}
                          className="w-full os-input px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 mb-1 block">
                          Est. Value ($)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={reqValue}
                          onChange={(e) => setReqValue(e.target.value)}
                          className="w-full os-input px-3 py-2 text-xs font-mono-num"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 mb-1 block">
                        Notes / Initial Message
                      </label>
                      <textarea
                        rows={3}
                        value={reqNotes}
                        onChange={(e) => setReqNotes(e.target.value)}
                        placeholder="Details about the job request or conversation..."
                        className="w-full os-input px-3 py-2 text-xs resize-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl os-btn-primary text-xs font-semibold cursor-pointer"
                    >
                      {isHQ ? 'Create Outreach Thread' : 'Create Job Request'}
                    </button>
                  </form>
                )}

                {/* Drawer 1: New Sub-Account / Add Prospect */}
                {activeDrawer === 'new_account' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                      {(
                        [
                          { id: 'ai', label: 'AI Auto-Setup' },
                          { id: 'snapshot', label: 'Snapshot Clone' },
                          { id: 'prospect', label: 'Add Prospect' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setNewAccMode(tab.id)}
                          className={`relative py-1.5 rounded-lg text-[11px] font-medium cursor-pointer transition-colors ${
                            newAccMode === tab.id
                              ? 'text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {newAccMode === tab.id && (
                            <motion.span
                              layoutId="drawer-new-acc-mode"
                              transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                              className="absolute inset-0 rounded-lg bg-gradient-to-b from-sky-500/80 to-blue-600/90 border border-sky-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      ))}
                    </div>

                    {newAccMode === 'ai' && (
                      <form onSubmit={handleCreateFromAI} className="space-y-3">
                        <p className="text-xs text-slate-400">
                          Type any business name & city — Gemini researches services, pricing, and scripts automatically.
                        </p>
                        <input
                          type="text"
                          required
                          value={aiQuery}
                          onChange={(e) => setAiQuery(e.target.value)}
                          placeholder="e.g. Alpine Plumbing Banff"
                          className="w-full os-input px-3.5 py-2.5 text-sm"
                        />
                        <button
                          type="submit"
                          disabled={aiCreating}
                          className="w-full py-2.5 rounded-xl os-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {aiCreating ? 'Provisioning...' : 'Build Sub-Account with AI'}
                        </button>
                      </form>
                    )}

                    {newAccMode === 'snapshot' && (
                      <form onSubmit={handleCreateFromSnapshot} className="space-y-3">
                        <input
                          type="text"
                          required
                          value={snapNewName}
                          onChange={(e) => setSnapNewName(e.target.value)}
                          placeholder="Business Name"
                          className="w-full os-input px-3.5 py-2.5 text-sm"
                        />
                        <input
                          type="text"
                          value={snapNewCity}
                          onChange={(e) => setSnapNewCity(e.target.value)}
                          placeholder="City"
                          className="w-full os-input px-3.5 py-2.5 text-sm"
                        />
                        <select
                          value={snapSelectedId}
                          onChange={(e) => setSnapSelectedId(e.target.value)}
                          className="w-full os-input px-3.5 py-2.5 text-sm"
                        >
                          {db.snapshots.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shadow-[0_4px_16px_-2px_rgba(16,185,129,0.45)] transition-all cursor-pointer"
                        >
                          1-Click Clone Snapshot
                        </button>
                      </form>
                    )}

                    {newAccMode === 'prospect' && (
                      <form onSubmit={handleAddProspect} className="space-y-3">
                        <input
                          type="text"
                          required
                          value={prospectName}
                          onChange={(e) => setProspectName(e.target.value)}
                          placeholder="Prospect Business Name"
                          className="w-full os-input px-3.5 py-2.5 text-sm"
                        />
                        <select
                          value={prospectVertical}
                          onChange={(e) =>
                            setProspectVertical(e.target.value as BusinessVertical)
                          }
                          className="w-full os-input px-3.5 py-2.5 text-sm"
                        >
                          <option value="detailing">Detailing</option>
                          <option value="cleaning">Cleaning</option>
                          <option value="plumbing">Plumbing</option>
                          <option value="landscaping">Landscaping</option>
                          <option value="trades">Trades</option>
                        </select>
                        <input
                          type="text"
                          value={prospectCity}
                          onChange={(e) => setProspectCity(e.target.value)}
                          placeholder="City"
                          className="w-full os-input px-3.5 py-2.5 text-sm"
                        />
                        <input
                          type="tel"
                          value={prospectPhone}
                          onChange={(e) => setProspectPhone(e.target.value)}
                          placeholder="Phone"
                          className="w-full os-input px-3.5 py-2.5 text-sm font-mono-num"
                        />
                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl os-btn-primary text-xs font-semibold cursor-pointer"
                        >
                          Add to HQ Outreach + Generate Magic Link
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* Drawer 2: Availability Rules */}
                {activeDrawer === 'availability' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Slot Duration
                        </label>
                        <select
                          value={availabilityRule.slotDurationMins}
                          onChange={(e) => {
                            dataService.saveAvailabilityRule({
                              ...availabilityRule,
                              slotDurationMins: Number(e.target.value) as
                                | 15
                                | 30
                                | 60
                                | 90,
                            });
                            pushToast({ title: 'Slot duration saved' });
                          }}
                          className="w-full os-input px-3 py-2 text-xs"
                        >
                          <option value={15}>15 mins</option>
                          <option value={30}>30 mins</option>
                          <option value={60}>60 mins</option>
                          <option value={90}>90 mins</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Travel/Prep Buffer
                        </label>
                        <select
                          value={availabilityRule.bufferMins}
                          onChange={(e) => {
                            dataService.saveAvailabilityRule({
                              ...availabilityRule,
                              bufferMins: Number(e.target.value) as 0 | 15 | 30,
                            });
                            pushToast({ title: 'Buffer saved' });
                          }}
                          className="w-full os-input px-3 py-2 text-xs"
                        >
                          <option value={0}>0 mins</option>
                          <option value={15}>15 mins</option>
                          <option value={30}>30 mins</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-slate-200">
                        Weekly Hours
                      </p>
                      {(
                        [
                          'mon',
                          'tue',
                          'wed',
                          'thu',
                          'fri',
                          'sat',
                          'sun',
                        ] as DayOfWeek[]
                      ).map((day) => {
                        const cfg = availabilityRule.weeklyHours[day];
                        return (
                          <div
                            key={day}
                            className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <button
                              type="button"
                              role="switch"
                              aria-checked={cfg.enabled}
                              onClick={() => {
                                dataService.saveAvailabilityRule({
                                  ...availabilityRule,
                                  weeklyHours: {
                                    ...availabilityRule.weeklyHours,
                                    [day]: {
                                      ...cfg,
                                      enabled: !cfg.enabled,
                                    },
                                  },
                                });
                              }}
                              className="flex items-center gap-2.5 uppercase font-mono-num text-[11px] text-slate-200 cursor-pointer"
                            >
                              <span
                                className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors ${
                                  cfg.enabled
                                    ? 'bg-blue-600 border-sky-400/50 shadow-[0_0_12px_-2px_rgba(56,189,248,0.55)]'
                                    : 'bg-white/10 border-white/10'
                                }`}
                              >
                                <motion.span
                                  layout
                                  transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                                  className={`pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow my-auto ${
                                    cfg.enabled ? 'ml-[18px]' : 'ml-[2px]'
                                  }`}
                                />
                              </span>
                              <span>{day}</span>
                            </button>
                            <div className="flex items-center gap-1.5 font-mono-num text-[11px]">
                              <input
                                type="time"
                                value={cfg.start}
                                disabled={!cfg.enabled}
                                onChange={(e) =>
                                  dataService.saveAvailabilityRule({
                                    ...availabilityRule,
                                    weeklyHours: {
                                      ...availabilityRule.weeklyHours,
                                      [day]: { ...cfg, start: e.target.value },
                                    },
                                  })
                                }
                                className="os-input rounded-lg px-1.5 py-1 text-slate-200 disabled:opacity-40"
                              />
                              <span className="text-zinc-500">–</span>
                              <input
                                type="time"
                                value={cfg.end}
                                disabled={!cfg.enabled}
                                onChange={(e) =>
                                  dataService.saveAvailabilityRule({
                                    ...availabilityRule,
                                    weeklyHours: {
                                      ...availabilityRule.weeklyHours,
                                      [day]: { ...cfg, end: e.target.value },
                                    },
                                  })
                                }
                                className="os-input rounded-lg px-1.5 py-1 text-slate-200 disabled:opacity-40"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Drawer 3: Custom Values */}
                {activeDrawer === 'custom_values' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      dataService.updateCustomValues(
                        customValuesTarget.id,
                        cvDraft
                      );
                      pushToast({
                        title: `Saved Custom Values for ${customValuesTarget.name}`,
                      });
                      setActiveDrawer(null);
                    }}
                    className="space-y-3"
                  >
                    <p className="text-xs text-slate-400">
                      Editing variables for{' '}
                      <strong className="text-slate-200">
                        {customValuesTarget.name}
                      </strong>
                    </p>
                    {(
                      [
                        ['business_name', '{{business_name}}'],
                        ['owner_first_name', '{{owner_first_name}}'],
                        ['phone', '{{phone}}'],
                        ['city', '{{city}}'],
                        ['review_link', '{{review_link}}'],
                        ['booking_url', '{{booking_url}}'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <label className="block font-mono-num text-[11px] text-sky-300 mb-1">
                          {label}
                        </label>
                        <input
                          type="text"
                          value={cvDraft[key] || ''}
                          onChange={(e) =>
                            setCvDraft((prev) => ({
                              ...prev,
                              [key]: e.target.value,
                            }))
                          }
                          className="w-full os-input px-3 py-2 text-xs"
                        />
                      </div>
                    ))}
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl os-btn-primary text-xs font-semibold cursor-pointer"
                    >
                      Save Custom Values
                    </button>
                  </form>
                )}

                {/* Drawer 4: Text Snippets */}
                {activeDrawer === 'snippets' && (
                  <div className="space-y-4">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!snippetTitle.trim() || !snippetBody.trim()) return;
                        dataService.saveTextSnippet(tenant.id, {
                          shortcut: snippetShortcut.trim() || '/reply',
                          title: snippetTitle.trim(),
                          body: snippetBody.trim(),
                        });
                        setSnippetTitle('');
                        setSnippetBody('');
                        pushToast({ title: 'Text Snippet saved' });
                      }}
                      className="space-y-2.5 rounded-xl bg-white/[0.03] border border-white/[0.08] p-3.5"
                    >
                      <p className="text-xs font-semibold text-slate-200">
                        Add Quick Snippet
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={snippetShortcut}
                          onChange={(e) => setSnippetShortcut(e.target.value)}
                          placeholder="/quote"
                          className="w-24 os-input rounded-lg px-2.5 py-1.5 font-mono-num text-xs text-sky-300"
                        />
                        <input
                          type="text"
                          value={snippetTitle}
                          onChange={(e) => setSnippetTitle(e.target.value)}
                          placeholder="Snippet title"
                          className="flex-1 os-input rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={snippetBody}
                        onChange={(e) => setSnippetBody(e.target.value)}
                        placeholder="Message body (supports {{business_name}}, {{review_link}})"
                        className="w-full os-input rounded-lg p-2.5 text-xs resize-none"
                      />
                      <button
                        type="submit"
                        className="w-full py-2 rounded-lg os-btn-primary text-xs font-semibold cursor-pointer"
                      >
                        Save Snippet
                      </button>
                    </form>

                    <div className="space-y-2">
                      {dataService.getTextSnippets(tenant.id).map((s) => (
                        <div
                          key={s.id}
                          className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-3"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-mono-num text-[11px] text-sky-300">
                              {s.shortcut}
                            </span>
                            <span className="text-xs font-semibold text-slate-100">
                              {s.title}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">{s.body}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
