'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  MessageSquare,
  Calendar,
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
  PhoneMissed,
  Copy,
  Check,
  X,
  HelpCircle,
  RotateCcw,
  SlidersHorizontal,
  ArrowLeft,
  Smartphone,
  Building2,
  FlaskRound,
  Command,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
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
import {
  FeatureLabManager,
  MarketingHubModule,
  SaaSRebillingTracker,
  SnapshotsManager,
} from '@/components/hq/FounderHQModules';
import {
  CrewDispatchView,
  DatabaseReactivationView,
  JobsAndReviewsView,
  MaintenanceClubsView,
  QuickQuoteWidgetView,
  QuoteToCashView,
  SimpleAutomationsView,
  VoiceReceptionistView,
} from '@/components/client/ClientModules';

interface WorkspaceShellProps {
  tenantSlug: string;
  magicWelcomeBusinessName?: string;
}

type DrawerType =
  | null
  | 'new_account'
  | 'availability'
  | 'custom_values'
  | 'snippets';

interface NavItem {
  id: WorkspaceView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  labTag?: boolean;
}

export function WorkspaceShell({
  tenantSlug,
  magicWelcomeBusinessName,
}: WorkspaceShellProps) {
  const router = useRouter();
  const { db, density, setDensity, pushToast } = usePocketDesk();

  const tenant: Tenant = useMemo(() => {
    return (
      db.tenants.find((t) => t.slug === tenantSlug || t.id === tenantSlug) ??
      db.tenants.find((t) => t.id === 'apex-mobile-detailing') ??
      db.tenants[0]
    );
  }, [db.tenants, tenantSlug]);

  const isHQ = tenant.id === 'hq';

  const [activeView, setActiveView] = useState<WorkspaceView>('command_center');
  const [targetConvId, setTargetConvId] = useState<string | undefined>(undefined);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [activeDrawer, setActiveDrawer] = useState<DrawerType>(null);
  const [customValuesTenantId, setCustomValuesTenantId] = useState(tenant.id);
  const [helpOpen, setHelpOpen] = useState(false);
  const [magicBannerDismissed, setMagicBannerDismissed] = useState(false);
  const [copiedBannerMagic, setCopiedBannerMagic] = useState(false);

  // Drawer states
  const [newAccMode, setNewAccMode] = useState<'ai' | 'snapshot' | 'prospect'>('ai');
  const [aiQuery, setAiQuery] = useState('');
  const [aiCreating, setAiCreating] = useState(false);
  const [snapNewName, setSnapNewName] = useState('');
  const [snapNewCity, setSnapNewCity] = useState('Calgary, AB');
  const [snapSelectedId, setSnapSelectedId] = useState(
    db.snapshots[0]?.id || 'snap-detailing'
  );
  const [prospectName, setProspectName] = useState('');
  const [prospectCity, setProspectCity] = useState('Calgary, AB');
  const [prospectVertical, setProspectVertical] =
    useState<BusinessVertical>('detailing');
  const [prospectPhone, setProspectPhone] = useState('+1 (403) 555-0880');

  const [snippetShortcut, setSnippetShortcut] = useState('/intro');
  const [snippetTitle, setSnippetTitle] = useState('');
  const [snippetBody, setSnippetBody] = useState('');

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
        { id: 'command_center', label: 'Command Center', icon: LayoutDashboard },
        {
          id: 'inbox',
          label: 'Outreach Inbox',
          icon: MessageSquare,
          badge: unreadChatsCount,
        },
        { id: 'calendar', label: 'Demo Calendar', icon: Calendar },
        { id: 'snapshots', label: 'Snapshots & Values', icon: Layers },
        { id: 'marketing_hub', label: 'Marketing Hub', icon: Megaphone },
        { id: 'feature_lab', label: 'Feature Lab', icon: FlaskConical },
        { id: 'saas_rebilling', label: 'SaaS Rebilling', icon: DollarSign },
      ];
    }

    const base: NavItem[] = [
      { id: 'command_center', label: 'Command Center', icon: LayoutDashboard },
      {
        id: 'inbox',
        label: 'Inbox & Rescue',
        icon: MessageSquare,
        badge: unreadChatsCount,
      },
      { id: 'calendar', label: 'Booking Calendar', icon: Calendar },
      { id: 'automations', label: 'Simple Automations', icon: Zap },
      { id: 'quote_form', label: 'Quick Quote Form', icon: FileText },
      { id: 'jobs_reviews', label: 'Jobs & 5-Star Reviews', icon: Star },
    ];

    if (dataService.isFeatureEnabled(tenant.id, 'quote_to_cash_text_to_pay')) {
      base.push({
        id: 'quote_to_cash',
        label: 'Quote-to-Cash',
        icon: CreditCard,
      });
    }
    if (dataService.isFeatureEnabled(tenant.id, 'database_reactivation')) {
      base.push({
        id: 'reactivation',
        label: 'Reactivation Blasts',
        icon: Users,
        labTag: true,
      });
    }
    if (dataService.isFeatureEnabled(tenant.id, 'crew_dispatch_board')) {
      base.push({
        id: 'crew_dispatch',
        label: 'Crew Dispatch',
        icon: Truck,
        labTag: true,
      });
    }
    if (dataService.isFeatureEnabled(tenant.id, 'ai_voice_receptionist')) {
      base.push({
        id: 'voice_receptionist',
        label: 'AI Voice Receptionist',
        icon: PhoneCall,
        labTag: true,
      });
    }
    if (dataService.isFeatureEnabled(tenant.id, 'recurring_maintenance_clubs')) {
      base.push({
        id: 'maintenance_clubs',
        label: 'Maintenance Clubs',
        icon: Repeat,
        labTag: true,
      });
    }

    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, isHQ, tenant.id, unreadChatsCount]);

  function handleNavigate(view: WorkspaceView, convId?: string) {
    setActiveView(view);
    if (convId) setTargetConvId(convId);
  }

  function handleSimulateMissedCallGlobal() {
    const conv = dataService.simulateMissedCall(tenant.id, {
      inquiryText: isHQ
        ? 'Hey! Interested in seeing Pocket Desk for my detailing crew.'
        : `Hi! Just missed your call — looking for ${
            tenant.services[0]?.name || 'an estimate'
          } this week.`,
    });
    setTargetConvId(conv.id);
    setActiveView('inbox');
    pushToast({
      title: `Missed Call Rescued (${conv.contactName})`,
      description: 'AI texted back in 3.7s and created a New Job Request.',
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
      sampleJobRequests: [
        {
          contactName: 'Jordan Vance',
          contactPhone: '+1 (403) 555-0419',
          service: tenant.services[0]?.name || 'Signature Service',
          estimatedValue: tenant.services[0]?.defaultPrice || 290,
          inboundMessage: 'Looking for an opening this Thursday morning!',
        },
      ],
    };
    const url = `${window.location.origin}/?config=${encodeMagicConfig(cfg)}`;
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
  const cmdItems = useMemo(() => {
    const list: {
      id: string;
      label: string;
      group: string;
      action: () => void;
    }[] = [
      {
        id: 'act-sim',
        label: 'Simulate Missed Call (Trigger AI Rescue)',
        group: 'Quick Actions',
        action: () => handleSimulateMissedCallGlobal(),
      },
      {
        id: 'act-new',
        label: '+ Create Sub-Account / Add Prospect',
        group: 'Quick Actions',
        action: () => setActiveDrawer('new_account'),
      },
      {
        id: 'act-magic',
        label: `Copy Magic Link for ${tenant.name}`,
        group: 'Quick Actions',
        action: () => copyTenantMagicLink(),
      },
      {
        id: 'act-avail',
        label: 'Edit Availability Rules',
        group: 'Quick Actions',
        action: () => setActiveDrawer('availability'),
      },
    ];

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

    navItems.forEach((item) => {
      list.push({
        id: `v-${item.id}`,
        label: `Go to ${item.label}`,
        group: 'Views',
        action: () => setActiveView(item.id),
      });
    });

    if (isHQ) {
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

    const q = cmdQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (i) =>
        i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, tenant, navItems, isHQ, cmdQuery]);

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
        city: snapNewCity.trim() || 'Calgary, AB',
        phone: '+1 (403) 555-0188',
        brandTone: snap.brandTone,
        topServices: snap.services.map((s) => ({
          name: s.name,
          priceRange: s.priceRange,
          defaultPrice: s.defaultPrice,
          durationMins: s.durationMins,
        })),
        customMissedCallScript: snap.missedCallScript,
        sampleJobRequests: [
          {
            contactName: 'Taylor Brooks',
            contactPhone: '+1 (403) 555-0744',
            service: snap.services[0]?.name || 'Signature Service',
            estimatedValue: snap.services[0]?.defaultPrice || 290,
            inboundMessage: 'Hey! Do you have any openings tomorrow morning?',
          },
        ],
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
      city: prospectCity,
      phone: prospectPhone,
      brandTone: snap.brandTone,
      topServices: snap.services.map((s) => ({
        name: s.name,
        priceRange: s.priceRange,
        defaultPrice: s.defaultPrice,
        durationMins: s.durationMins,
      })),
      customMissedCallScript: snap.missedCallScript,
      sampleJobRequests: [
        {
          contactName: 'Sample Homeowner',
          contactPhone: '+1 (403) 555-0620',
          service: snap.services[0]?.name || 'Signature Service',
          estimatedValue: snap.services[0]?.defaultPrice || 280,
          inboundMessage: 'Looking for a fast quote this week!',
        },
      ],
    };
    const url = `${window.location.origin}/?config=${encodeMagicConfig(cfg)}`;
    const conv = dataService.addHQProspect({
      businessName: prospectName.trim(),
      vertical: prospectVertical,
      city: prospectCity,
      phone: prospectPhone,
      magicConfigUrl: url,
    });
    setProspectName('');
    setActiveDrawer(null);
    if (isHQ) {
      setActiveView('inbox');
      setTargetConvId(conv.id);
    }
    pushToast({
      title: `Added Prospect: ${conv.contactName}`,
      description: 'Magic Link ready inside HQ Outreach Inbox.',
    });
  }

  return (
    <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] flex flex-col">
      {/* Zero-Setup Magic Link Welcome Pill */}
      {magicWelcomeBusinessName && !magicBannerDismissed && (
        <div className="bg-gradient-to-r from-violet-600/30 via-indigo-600/25 to-emerald-600/25 border-b border-violet-400/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-100">
            <Sparkles className="w-4 h-4 text-violet-300 shrink-0" />
            <span>
              <strong>Welcome, {magicWelcomeBusinessName}</strong> — tap{' '}
              <em>‘Simulate Missed Call’</em> to see your system in action.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSimulateMissedCallGlobal}
              className="px-3 py-1 rounded-full bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-red-200 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <PhoneMissed className="w-3 h-3" />
              Simulate Missed Call
            </button>
            <button
              type="button"
              onClick={() => setMagicBannerDismissed(true)}
              aria-label="Dismiss welcome banner"
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Founder Viewing-As Client Top Bar */}
      {!isHQ && !magicWelcomeBusinessName && (
        <div className="bg-[#11131D] border-b border-white/10 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>
              Viewing as <strong className="text-white">{tenant.name}</strong> ·
              Plan:{' '}
              <span className="font-mono-num text-violet-300 uppercase">
                {tenant.isSandbox
                  ? 'Internal Sandbox'
                  : tenant.planTier === 'full_os'
                  ? 'Full OS ($449/mo)'
                  : 'Wedge ($199/mo)'}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copyTenantMagicLink}
              className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] text-slate-100 inline-flex items-center gap-1 cursor-pointer"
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
              className="px-2.5 py-1 rounded-lg bg-violet-600/30 hover:bg-violet-600/50 border border-violet-400/40 text-[11px] font-medium text-violet-100 inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              Back to Founder HQ
            </button>
          </div>
        </div>
      )}

      <div className="flex-1 flex min-h-0">
        {/* DESKTOP COLLAPSIBLE SIDEBAR */}
        <aside
          className={`hidden md:flex flex-col border-r border-white/10 bg-[#0B0D14] transition-all duration-200 shrink-0 ${
            sidebarCollapsed ? 'w-[72px]' : 'w-[252px]'
          }`}
        >
          {/* Workspace Switcher */}
          <div className="p-3 border-b border-white/10 relative">
            <button
              type="button"
              onClick={() => setSwitcherOpen((v) => !v)}
              className="w-full rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 p-2.5 flex items-center justify-between gap-2 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    isHQ
                      ? 'bg-violet-600 text-white'
                      : tenant.isSandbox
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  }`}
                >
                  {isHQ ? (
                    <Smartphone className="w-4 h-4" />
                  ) : tenant.isSandbox ? (
                    <FlaskRound className="w-4 h-4" />
                  ) : (
                    <Building2 className="w-4 h-4" />
                  )}
                </div>
                {!sidebarCollapsed && (
                  <div className="text-left min-w-0">
                    <p className="text-xs font-bold text-slate-100 truncate">
                      {tenant.name}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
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
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
            </button>

            {switcherOpen && (
              <div className="absolute left-3 right-3 top-full mt-1.5 z-50 rounded-2xl bg-[#171A27] border border-white/15 p-2 shadow-2xl space-y-1 min-w-[236px]">
                <p className="px-2 py-1 text-[10px] font-mono-num uppercase text-slate-500">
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
                      className={`w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 cursor-pointer ${
                        active
                          ? 'bg-violet-600/30 text-white'
                          : 'text-slate-300 hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="truncate">
                        {t.name}
                        {t.isSandbox ? ' [Sandbox]' : ''}
                      </span>
                      {t.id === 'hq' && (
                        <span className="text-[10px] font-mono-num text-violet-300">
                          HQ
                        </span>
                      )}
                    </button>
                  );
                })}
                <div className="pt-1 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      setActiveDrawer('new_account');
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-xl text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Create Sub-Account
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Nav Links */}
          <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={sidebarCollapsed ? item.label : undefined}
                  onClick={() => setActiveView(item.id)}
                  className={`w-full rounded-xl px-3 py-2.5 text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-violet-600/25 border border-violet-400/40 text-white'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    {!sidebarCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </div>
                  {!sidebarCollapsed && (
                    <div className="flex items-center gap-1.5">
                      {item.labTag && (
                        <span className="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                          Lab
                        </span>
                      )}
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-violet-600 text-white">
                          {item.badge}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Bottom Controls: Help & Demo Reset + Collapse */}
          <div className="p-2.5 border-t border-white/10 space-y-1.5 relative">
            <button
              type="button"
              onClick={() => setHelpOpen((v) => !v)}
              className="w-full rounded-xl px-3 py-2 text-xs text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] flex items-center gap-2.5 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>Help & Demo Reset</span>}
            </button>

            {helpOpen && (
              <div className="absolute bottom-full left-2.5 right-2.5 mb-2 rounded-2xl bg-[#171A27] border border-white/15 p-3.5 shadow-2xl z-50 space-y-2.5 min-w-[220px]">
                <p className="text-xs font-semibold text-slate-100">
                  Pocket Desk Shortcuts & Reset
                </p>
                <p className="text-[11px] text-slate-400">
                  Press <kbd className="px-1.5 py-0.5 rounded bg-white/10 font-mono-num">Cmd/Ctrl + K</kbd> anytime to search workspaces & quick actions.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    dataService.resetDemoData();
                    setHelpOpen(false);
                    pushToast({ title: 'Demo data reset to fresh seed state' });
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-xs font-medium text-red-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Demo Data
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              aria-label="Toggle sidebar"
              className="w-full rounded-xl px-3 py-2 text-xs text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] flex items-center gap-2.5 cursor-pointer"
            >
              {sidebarCollapsed ? (
                <ChevronRight className="w-4 h-4 shrink-0" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span>Collapse</span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Sticky Top Breadcrumb Bar */}
          <header className="sticky top-0 z-30 h-14 border-b border-white/10 bg-[#07080D]/85 backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Link
                href="/"
                className="text-xs text-slate-400 hover:text-slate-100 hidden sm:inline"
              >
                Pocket Desk
              </Link>
              <span className="text-slate-600 hidden sm:inline">/</span>
              <span className="text-xs font-semibold text-slate-200 truncate">
                {tenant.name}
              </span>
              <span className="text-slate-600">/</span>
              <span className="text-xs text-violet-300 truncate">
                {navItems.find((n) => n.id === activeView)?.label || 'Command Center'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-slate-300 inline-flex items-center gap-2 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <span className="hidden sm:inline">Search or Jump</span>
                <kbd className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-400">
                  ⌘K
                </kbd>
              </button>

              {/* Density Toggle */}
              <button
                type="button"
                onClick={() =>
                  setDensity(density === 'comfortable' ? 'compact' : 'comfortable')
                }
                title="Toggle Comfortable / Compact density"
                className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-[11px] text-slate-300 items-center gap-1 cursor-pointer"
              >
                <SlidersHorizontal className="w-3 h-3" />
                {density === 'comfortable' ? 'Comfortable' : 'Compact'}
              </button>

              <button
                type="button"
                onClick={handleSimulateMissedCallGlobal}
                className="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-xs font-medium text-red-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <PhoneMissed className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Simulate Missed Call</span>
              </button>
            </div>
          </header>

          {/* View Body */}
          <main className="flex-1 p-4 sm:p-6 pb-24 md:pb-8 max-w-[1440px] w-full mx-auto">
            {activeView === 'command_center' && (
              <CommandCenter
                tenant={tenant}
                onNavigate={handleNavigate}
                onSimulateMissedCall={handleSimulateMissedCallGlobal}
                onOpenNewSubAccountDrawer={() => setActiveDrawer('new_account')}
              />
            )}

            {activeView === 'inbox' && (
              <ThreePaneInbox
                tenant={tenant}
                initialConversationId={targetConvId}
                onNavigate={handleNavigate}
                onOpenSnippetsDrawer={() => setActiveDrawer('snippets')}
              />
            )}

            {activeView === 'calendar' && (
              <BookingEngine
                tenant={tenant}
                onOpenAvailabilityDrawer={() => setActiveDrawer('availability')}
              />
            )}

            {activeView === 'automations' && (
              <SimpleAutomationsView tenant={tenant} />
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
              <QuoteToCashView tenant={tenant} onNavigate={handleNavigate} />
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
          </main>
        </div>
      </div>

      {/* MOBILE THUMB-FRIENDLY 4-ICON BOTTOM NAVIGATION BAR */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#0B0D14]/95 backdrop-blur-xl border-t border-white/10 grid grid-cols-4 px-2">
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
              className={`flex flex-col items-center justify-center gap-1 relative cursor-pointer ${
                active ? 'text-violet-300' : 'text-slate-400'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute -top-1 -right-2 w-4 h-4 rounded-full bg-violet-600 text-[9px] font-mono-num text-white flex items-center justify-center">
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
          <div className="fixed inset-0 z-[95] bg-black/70 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -10 }}
              className="w-full max-w-lg rounded-2xl bg-[#11131D] border border-white/15 shadow-2xl overflow-hidden"
            >
              <div className="p-3.5 border-b border-white/10 flex items-center gap-2.5">
                <Command className="w-4 h-4 text-violet-400 shrink-0" />
                <input
                  type="text"
                  autoFocus
                  value={cmdQuery}
                  onChange={(e) => setCmdQuery(e.target.value)}
                  placeholder="Jump to workspace, chat, booking, or quick action..."
                  className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCmdOpen(false)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  ESC
                </button>
              </div>
              <div className="max-h-[360px] overflow-y-auto p-2 space-y-1">
                {cmdItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      setCmdQuery('');
                      item.action();
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-xl hover:bg-violet-600/20 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs font-medium text-slate-100">
                      {item.label}
                    </span>
                    <span className="text-[10px] font-mono-num text-slate-400">
                      {item.group}
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* RIGHT-HAND SLIDE-OVER DRAWERS */}
      <AnimatePresence>
        {activeDrawer && (
          <div className="fixed inset-0 z-[85] bg-black/60 backdrop-blur-sm flex justify-end">
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="w-full max-w-md bg-[#11131D] border-l border-white/15 h-full p-6 overflow-y-auto flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
                  <h3 className="font-display text-lg font-bold text-slate-50">
                    {activeDrawer === 'new_account' && 'Provision Account / Prospect'}
                    {activeDrawer === 'availability' && 'Availability Rules'}
                    {activeDrawer === 'custom_values' && 'Edit Custom Values'}
                    {activeDrawer === 'snippets' && 'Text Snippets'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer(null)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Drawer 1: New Sub-Account / Add Prospect */}
                {activeDrawer === 'new_account' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/10">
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
                          className={`py-1.5 rounded-lg text-[11px] font-medium cursor-pointer ${
                            newAccMode === tab.id
                              ? 'bg-violet-600 text-white'
                              : 'text-slate-400'
                          }`}
                        >
                          {tab.label}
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
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                        />
                        <button
                          type="submit"
                          disabled={aiCreating}
                          className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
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
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                        />
                        <input
                          type="text"
                          value={snapNewCity}
                          onChange={(e) => setSnapNewCity(e.target.value)}
                          placeholder="City"
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                        />
                        <select
                          value={snapSelectedId}
                          onChange={(e) => setSnapSelectedId(e.target.value)}
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                        >
                          {db.snapshots.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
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
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                        />
                        <select
                          value={prospectVertical}
                          onChange={(e) =>
                            setProspectVertical(e.target.value as BusinessVertical)
                          }
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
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
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                        />
                        <input
                          type="tel"
                          value={prospectPhone}
                          onChange={(e) => setProspectPhone(e.target.value)}
                          placeholder="Phone"
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100"
                        />
                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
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
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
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
                            className="rounded-xl bg-white/[0.03] border border-white/10 p-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <label className="flex items-center gap-2 uppercase font-mono-num text-[11px] text-slate-200 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={cfg.enabled}
                                onChange={(e) => {
                                  dataService.saveAvailabilityRule({
                                    ...availabilityRule,
                                    weeklyHours: {
                                      ...availabilityRule.weeklyHours,
                                      [day]: {
                                        ...cfg,
                                        enabled: e.target.checked,
                                      },
                                    },
                                  });
                                }}
                                className="accent-violet-500"
                              />
                              {day}
                            </label>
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
                                className="bg-[#07080D] border border-white/10 rounded px-1.5 py-1 text-slate-200 disabled:opacity-40"
                              />
                              <span>–</span>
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
                                className="bg-[#07080D] border border-white/10 rounded px-1.5 py-1 text-slate-200 disabled:opacity-40"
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
                        <label className="block font-mono-num text-[11px] text-violet-300 mb-1">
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
                          className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
                        />
                      </div>
                    ))}
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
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
                      className="space-y-2.5 rounded-xl bg-white/[0.03] border border-white/10 p-3.5"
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
                          className="w-24 bg-[#07080D] border border-white/10 rounded-lg px-2.5 py-1.5 font-mono-num text-xs text-violet-300"
                        />
                        <input
                          type="text"
                          value={snippetTitle}
                          onChange={(e) => setSnippetTitle(e.target.value)}
                          placeholder="Snippet title"
                          className="flex-1 bg-[#07080D] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-slate-100"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={snippetBody}
                        onChange={(e) => setSnippetBody(e.target.value)}
                        placeholder="Message body (supports {{business_name}}, {{review_link}})"
                        className="w-full bg-[#07080D] border border-white/10 rounded-lg p-2.5 text-xs text-slate-100 resize-none"
                      />
                      <button
                        type="submit"
                        className="w-full py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        Save Snippet
                      </button>
                    </form>

                    <div className="space-y-2">
                      {dataService.getTextSnippets(tenant.id).map((s) => (
                        <div
                          key={s.id}
                          className="rounded-xl bg-white/[0.03] border border-white/10 p-3"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-mono-num text-[11px] text-violet-300">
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
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
