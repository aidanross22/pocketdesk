'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Building2,
  Calendar,
  CalendarPlus,
  Check,
  Mail,
  Phone,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { ToggleSwitch } from '@/components/ui';
import { connectGoogleWorkspaceWithPopup } from '@/lib/firebase';
import {
  createDedicatedPocketDeskCalendar,
  pullTwoWayGoogleCalendar,
} from '@/lib/calendarSync';
import { dataService } from '@/services/dataService';
import {
  BusinessVertical,
  GoogleVoiceDialerBehavior,
  MeetGenerationRule,
  TeamMemberRole,
  Tenant,
} from '@/types/pocketdesk';

export function ClientSettingsView({ tenant }: { tenant: Tenant }) {
  const { db, pushToast } = usePocketDesk();
  const [savedAt, setSavedAt] = useState('');
  const [oauthInfo, setOauthInfo] = useState<{
    oauthConfigured: boolean;
    url?: string;
  }>({ oauthConfigured: false });
  const [connectingScope, setConnectingScope] = useState<
    'calendar' | 'gmail' | null
  >(null);
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [creatingCalendar, setCreatingCalendar] = useState(false);
  const [syncingVoice, setSyncingVoice] = useState(false);

  // Add service form
  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcPrice, setNewSvcPrice] = useState('240');

  // Add staff form
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<TeamMemberRole>('Crew Lead');

  const integration = useMemo(
    () => dataService.getWorkspaceIntegration(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.workspaceIntegrations, tenant.id]
  );

  const availability = useMemo(
    () => dataService.getAvailabilityRule(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.availabilityRules, tenant.id]
  );

  const staffMembers = useMemo(
    () => dataService.getTeamMembers(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.teamMembers, tenant.id]
  );

  useEffect(() => {
    let active = true;
    fetch(
      `/api/integrations/google/connect?tenantId=${encodeURIComponent(
        tenant.id
      )}&returnTo=${encodeURIComponent(`/app/${tenant.slug}/settings`)}&format=json`
    )
      .then((res) => res.json().catch(() => null))
      .then((json: { oauthConfigured?: boolean; url?: string } | null) => {
        if (!active || !json) return;
        setOauthInfo({
          oauthConfigured: Boolean(json.oauthConfigured),
          url: json.url,
        });
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [tenant.id, tenant.slug]);

  function markSaved(label = 'Saved') {
    setSavedAt(label);
    window.setTimeout(() => setSavedAt(''), 1800);
  }

  function updateProfile(
    patch: Parameters<typeof dataService.updateTenantProfileAndValues>[1]
  ) {
    dataService.updateTenantProfileAndValues(tenant.id, patch);
    markSaved('Saved');
  }

  async function handleConnectGoogle(scope: 'calendar' | 'gmail') {
    if (oauthInfo.oauthConfigured) {
      const res = await fetch(
        `/api/integrations/google/connect?tenantId=${encodeURIComponent(
          tenant.id
        )}&returnTo=${encodeURIComponent(
          `/app/${tenant.slug}/settings`
        )}&scope=${scope}&format=json`
      );
      const json = (await res.json().catch(() => null)) as { url?: string } | null;
      if (json?.url && json.url.startsWith('https://')) {
        window.location.assign(json.url);
        return;
      }
    }

    setConnectingScope(scope);
    try {
      const auth = await connectGoogleWorkspaceWithPopup(scope);
      if (!auth.ok) {
        pushToast({
          tone: 'warning',
          title: 'Google Authorization Incomplete',
          description: auth.message,
        });
        return;
      }

      const sessionRes = await fetch('/api/integrations/google/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: tenant.id,
          accessToken: auth.accessToken,
          email: auth.email,
        }),
      });
      const sessionJson = (await sessionRes.json().catch(() => null)) as {
        ok?: boolean;
        email?: string;
        error?: string;
      } | null;

      if (!sessionRes.ok || !sessionJson?.ok) {
        pushToast({
          tone: 'warning',
          title: 'Unable to Verify Google Session',
          description:
            sessionJson?.error || 'Please authorize your Google account again.',
        });
        return;
      }

      const connectedEmail = sessionJson.email || auth.email;
      dataService.connectGoogleWorkspace(tenant.id, {
        email: connectedEmail,
        mode: 'oauth',
        scope,
      });
      pushToast({
        title:
          scope === 'calendar'
            ? 'Google Calendar & Meet Connected'
            : 'Business Gmail Connected',
        description: connectedEmail
          ? `Authorized as ${connectedEmail}`
          : 'Google Workspace sync is ready.',
      });
    } finally {
      setConnectingScope(null);
    }
  }

  async function handleTestCalendarBusySync() {
    setSyncingCalendar(true);
    try {
      const res = await pullTwoWayGoogleCalendar(
        tenant.id,
        integration.googleCalendar.selectedCalendarId,
        integration.googleCalendar.busyCalendarIds
      );
      if (!res.ok) {
        pushToast({
          tone: 'warning',
          title: res.needsReconnect
            ? 'Calendar Sync Requires OAuth'
            : 'Calendar Sync Failed',
          description: res.error || 'Connect Google Calendar first.',
        });
        return;
      }
      pushToast({
        title: '2-Way Google Calendar Synced',
        description: `Imported ${res.imported}, updated ${res.updated}, cancelled ${res.cancelled} · ${res.busyCount} busy block(s) synced with /book/${tenant.slug}.`,
      });
    } finally {
      setSyncingCalendar(false);
    }
  }

  async function handleSyncGoogleVoiceNow() {
    setSyncingVoice(true);
    try {
      const res = await fetch('/api/integrations/google-voice/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: tenant.id,
          googleVoiceNumber: integration.telephony.googleVoiceNumber,
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        alerts?: {
          fromPhone: string;
          contactName: string;
          kind: 'missed_call' | 'sms';
          body: string;
        }[];
      };
      if (!res.ok || !json.ok) {
        pushToast({
          tone: 'warning',
          title: 'Google Voice Sync Requires OAuth',
          description: json.error || 'Connect Business Gmail via Google OAuth first.',
        });
        return;
      }
      if (json.alerts && json.alerts.length > 0) {
        const created = dataService.syncGoogleVoiceAlerts(
          tenant.id,
          json.alerts
        );
        pushToast({
          title: `Synced ${created.length} Missed Call / Text Alert`,
          description: 'Added to your Inbox & auto-replied.',
        });
      } else {
        pushToast({
          tone: 'info',
          title: 'No New Google Voice Alerts',
          description: 'No new missed call or SMS alerts found in Gmail.',
        });
      }
    } finally {
      setSyncingVoice(false);
    }
  }

  function handleAddService(e: React.FormEvent) {
    e.preventDefault();
    if (!newSvcName.trim()) return;
    const price = Math.max(25, Number(newSvcPrice) || 200);
    updateProfile({
      services: [
        ...tenant.services,
        {
          id: `${tenant.id}-svc-${Date.now().toString(36)}`,
          name: newSvcName.trim(),
          priceRange: `$${Math.round(price * 0.85)} – $${Math.round(price * 1.25)}`,
          defaultPrice: price,
          durationMins: 60,
          depositAmount: Math.round(price * 0.2),
        },
      ],
    });
    setNewSvcName('');
    pushToast({ title: `Added service: ${newSvcName.trim()}` });
  }

  function handleAddStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!staffName.trim() || !staffEmail.trim()) return;
    dataService.addTeamMember(tenant.id, {
      name: staffName.trim(),
      email: staffEmail.trim(),
      role: staffRole,
      status: 'active',
    });
    setStaffName('');
    setStaffEmail('');
    pushToast({ title: `Added ${staffName.trim()} (${staffRole})` });
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="pd-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-lg font-bold text-slate-50 flex items-center gap-2">
            <Settings className="w-5 h-5 text-violet-400" />
            Business Settings — {tenant.name}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Update your business details, Google Calendar & Meet sync, Gmail sender, and phone preferences. Changes save automatically.
          </p>
        </div>
        {savedAt && (
          <span className="text-xs font-medium text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 px-3 py-1 rounded-full inline-flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5" />
            {savedAt}
          </span>
        )}
      </div>

      {/* 1. Business Profile & Custom Values */}
      <section className="pd-card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-violet-400" />
          <h2 className="font-display text-sm font-bold text-slate-100">
            Business Profile & Quick Texts Info
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Business Name
            </label>
            <input
              type="text"
              value={tenant.name}
              onChange={(e) => updateProfile({ name: e.target.value })}
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Owner First Name
            </label>
            <input
              type="text"
              value={tenant.ownerFirstName ?? tenant.customValues.owner_first_name}
              onChange={(e) => updateProfile({ ownerFirstName: e.target.value })}
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Trade / Service Type
            </label>
            <select
              value={tenant.vertical}
              onChange={(e) =>
                updateProfile({ vertical: e.target.value as BusinessVertical })
              }
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            >
              <option value="detailing">Mobile Detailing</option>
              <option value="cleaning">Cleaning / STR Turnover</option>
              <option value="plumbing">Plumbing</option>
              <option value="landscaping">Landscaping</option>
              <option value="trades">Home Trades</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              City / Service Area
            </label>
            <input
              type="text"
              value={tenant.city}
              onChange={(e) => updateProfile({ city: e.target.value })}
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Business Phone
            </label>
            <input
              type="text"
              value={tenant.phone}
              onChange={(e) => updateProfile({ phone: e.target.value })}
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Business Email
            </label>
            <input
              type="email"
              value={tenant.email || `${tenant.slug}@gmail.com`}
              onChange={(e) => updateProfile({ email: e.target.value })}
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Timezone
            </label>
            <select
              value={tenant.timezone || availability.timezone}
              onChange={(e) => updateProfile({ timezone: e.target.value })}
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            >
              <option value="America/Edmonton">America/Edmonton (MT)</option>
              <option value="America/Vancouver">America/Vancouver (PT)</option>
              <option value="America/Toronto">America/Toronto (ET)</option>
              <option value="America/Chicago">America/Chicago (CT)</option>
              <option value="America/New_York">America/New_York (ET)</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-[11px] text-slate-400 mb-1">
              Google 5-Star Review Link
            </label>
            <input
              type="url"
              value={tenant.customValues.review_link}
              onChange={(e) => updateProfile({ reviewLink: e.target.value })}
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100"
            />
          </div>
        </div>

        {/* Service Catalog */}
        <div className="pt-3 border-t border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-200">
              Your Bookable Services & Pricing
            </p>
            <span className="text-[11px] text-slate-400">
              Synced to Quick Quote Form & /book/{tenant.slug}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {tenant.services.map((svc) => (
              <div
                key={svc.id}
                className="rounded-xl bg-[#07080D]/80 border border-white/10 p-3 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-100 truncate">
                      {svc.name}
                    </p>
                    <p className="font-mono-num text-[11px] text-emerald-400">
                      ${svc.defaultPrice} · {svc.durationMins}m
                    </p>
                  </div>
                  {tenant.services.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateProfile({
                          services: tenant.services.filter((s) => s.id !== svc.id),
                        })
                      }
                      className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
                      aria-label={`Delete ${svc.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] text-zinc-300">
                    <ToggleSwitch
                      checked={Boolean(svc.depositRequired)}
                      onChange={(checked) =>
                        updateProfile({
                          services: tenant.services.map((s) =>
                            s.id === svc.id
                              ? {
                                  ...s,
                                  depositRequired: checked,
                                  depositPct: s.depositPct ?? 20,
                                }
                              : s
                          ),
                        })
                      }
                      label={`Deposit lock-in for ${svc.name}`}
                      accent="emerald"
                    />
                    <span>Deposit Lock-In</span>
                  </div>
                  {svc.depositRequired && (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={5}
                        max={100}
                        value={svc.depositPct ?? 20}
                        onChange={(e) =>
                          updateProfile({
                            services: tenant.services.map((s) =>
                              s.id === svc.id
                                ? {
                                    ...s,
                                    depositPct: Math.max(
                                      5,
                                      Math.min(100, Number(e.target.value) || 20)
                                    ),
                                  }
                                : s
                            ),
                          })
                        }
                        className="w-12 bg-[#11131D] border border-white/15 rounded-lg px-1.5 py-0.5 font-mono-num text-[11px] text-slate-100 text-right"
                      />
                      <span className="text-[10px] text-slate-400">%</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={handleAddService} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newSvcName}
              onChange={(e) => setNewSvcName(e.target.value)}
              placeholder="Add service (e.g. Headlight Restoration)"
              className="flex-1 min-w-[200px] bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="number"
              min={25}
              value={newSvcPrice}
              onChange={(e) => setNewSvcPrice(e.target.value)}
              className="w-28 bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Service
            </button>
          </form>
        </div>
      </section>

      {/* 2. Google Calendar & Google Meet Sync + 3. Gmail Sending */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Google Calendar & Meet */}
        <section className="pd-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              <h2 className="font-display text-sm font-bold text-slate-100">
                Google Calendar & Google Meet
              </h2>
            </div>
            <span
              className={`text-[10px] font-mono-num px-2.5 py-0.5 rounded-full border ${
                integration.googleCalendar.connected
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-white/5 border-white/15 text-slate-400'
              }`}
            >
              {integration.googleCalendar.connected ? 'Connected' : 'Not Connected'}
            </span>
          </div>

          {integration.googleCalendar.connected ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-200 truncate">
                    {integration.googleCalendar.connectedEmail}
                  </p>
                  <p className="text-[11px] text-emerald-300/80">
                    {integration.googleCalendar.busyWindows.length} busy block(s) synced
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    dataService.disconnectGoogleWorkspace(tenant.id, 'calendar');
                    markSaved('Disconnected');
                  }}
                  className="text-[11px] text-red-300 hover:underline cursor-pointer"
                >
                  Disconnect
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Sync Calendar
                  </label>
                  <select
                    value={integration.googleCalendar.selectedCalendarId}
                    onChange={(e) => {
                      dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                        ...prev,
                        googleCalendar: {
                          ...prev.googleCalendar,
                          selectedCalendarId: e.target.value,
                        },
                      }));
                      markSaved();
                    }}
                    className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
                  >
                    {(integration.googleCalendar.calendarOptions?.length
                      ? integration.googleCalendar.calendarOptions
                      : integration.googleCalendar.availableCalendars.map((id) => ({
                          id,
                          label: id === 'primary' ? 'Primary (Personal)' : id,
                        }))
                    ).map((cal) => (
                      <option key={cal.id} value={cal.id}>
                        {cal.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                    <Video className="w-3 h-3 text-violet-400" />
                    Auto-Generate Google Meet Link
                  </label>
                  <select
                    value={integration.googleCalendar.autoGenerateMeet}
                    onChange={(e) => {
                      dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                        ...prev,
                        googleCalendar: {
                          ...prev.googleCalendar,
                          autoGenerateMeet: e.target.value as MeetGenerationRule,
                        },
                      }));
                      markSaved();
                    }}
                    className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="always">Always</option>
                    <option value="virtual_only">Virtual Estimates Only</option>
                    <option value="off">Off</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0D14]/80 border border-white/[0.08] p-3">
                <span className="text-xs text-zinc-200">
                  Block Pocket Desk booking slots whenever my Google Calendar is busy
                </span>
                <ToggleSwitch
                  checked={integration.googleCalendar.twoWaySync}
                  onChange={(checked) => {
                    dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                      ...prev,
                      googleCalendar: {
                        ...prev.googleCalendar,
                        twoWaySync: checked,
                      },
                    }));
                    markSaved();
                  }}
                  label="Block booking slots when Google Calendar is busy"
                  accent="emerald"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={creatingCalendar}
                  onClick={async () => {
                    setCreatingCalendar(true);
                    try {
                      const res = await createDedicatedPocketDeskCalendar(tenant.id);
                      if (!res.ok) {
                        pushToast({
                          tone: 'warning',
                          title: res.needsReconnect
                            ? 'Reconnect Google Account First'
                            : 'Could Not Create Calendar',
                          description: res.error,
                        });
                        return;
                      }
                      pushToast({
                        title: res.reused
                          ? 'Linked Pocket Desk Appointments'
                          : 'Created Pocket Desk Appointments Calendar',
                        description:
                          'Bookings now save here while personal events stay greyed out as Busy.',
                      });
                    } finally {
                      setCreatingCalendar(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-[11px] font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  {creatingCalendar
                    ? 'Creating...'
                    : 'Create Separate Appointments Calendar'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleTestCalendarBusySync()}
                  disabled={syncingCalendar}
                  className="flex-1 min-w-[180px] py-2 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${syncingCalendar ? 'animate-spin' : ''}`}
                  />
                  {syncingCalendar ? 'Checking Free/Busy...' : 'Refresh Busy Blocks Now'}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[#07080D]/70 border border-white/10 p-4 space-y-3">
              <p className="text-xs text-slate-400">
                Stop double-booking jobs with personal events. Connect Google Calendar once and attach Google Meet links to virtual estimates automatically.
              </p>
              <button
                type="button"
                disabled={connectingScope === 'calendar'}
                onClick={() => void handleConnectGoogle('calendar')}
                className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
              >
                {connectingScope === 'calendar'
                  ? 'Authorizing Google...'
                  : 'Connect Business Google Calendar'}
              </button>
            </div>
          )}
        </section>

        {/* Gmail Sending & Sync */}
        <section className="pd-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-violet-400" />
              <h2 className="font-display text-sm font-bold text-slate-100">
                Gmail Sending & Sync
              </h2>
            </div>
            <span
              className={`text-[10px] font-mono-num px-2.5 py-0.5 rounded-full border ${
                integration.gmail.connected
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-white/5 border-white/15 text-slate-400'
              }`}
            >
              {integration.gmail.connected ? 'Connected' : 'Not Connected'}
            </span>
          </div>

          {integration.gmail.connected ? (
            <div className="space-y-3">
              <div className="rounded-xl bg-violet-500/10 border border-violet-500/30 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-violet-200 truncate">
                    Sending as: {integration.gmail.connectedEmail}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Emails appear in your Inbox timeline & Sent folder.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    dataService.disconnectGoogleWorkspace(tenant.id, 'gmail');
                    markSaved('Disconnected');
                  }}
                  className="text-[11px] text-red-300 hover:underline cursor-pointer"
                >
                  Disconnect
                </button>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  From Name
                </label>
                <input
                  type="text"
                  value={integration.gmail.fromName}
                  onChange={(e) => {
                    dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                      ...prev,
                      gmail: { ...prev.gmail, fromName: e.target.value },
                    }));
                    markSaved();
                  }}
                  className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Email Signature
                </label>
                <textarea
                  rows={3}
                  value={integration.gmail.signature}
                  onChange={(e) => {
                    dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                      ...prev,
                      gmail: { ...prev.gmail, signature: e.target.value },
                    }));
                    markSaved();
                  }}
                  className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100 resize-none"
                />
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0D14]/80 border border-white/[0.08] p-3">
                <span className="text-xs text-zinc-200">
                  Send booking confirmations, estimates, and review requests via Gmail
                </span>
                <ToggleSwitch
                  checked={integration.gmail.sendBookingAndEstimateEmails}
                  onChange={(checked) => {
                    dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                      ...prev,
                      gmail: {
                        ...prev.gmail,
                        sendBookingAndEstimateEmails: checked,
                      },
                    }));
                    markSaved();
                  }}
                  label="Send booking confirmations, estimates, and review requests via Gmail"
                  accent="violet"
                />
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-[#07080D]/70 border border-white/10 p-4 space-y-3">
              <p className="text-xs text-slate-400">
                Email estimates, booking confirmations, and 5-star review follow-ups right from your own Gmail address inside the Inbox.
              </p>
              <button
                type="button"
                disabled={connectingScope === 'gmail'}
                onClick={() => void handleConnectGoogle('gmail')}
                className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-xs font-semibold text-white cursor-pointer"
              >
                {connectingScope === 'gmail'
                  ? 'Authorizing Google...'
                  : 'Connect Business Gmail'}
              </button>
            </div>
          )}
        </section>
      </div>

      {/* 4. Phone, SMS & Dialer Settings */}
      <section className="pd-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Phone className="w-4 h-4 text-emerald-400" />
            <h2 className="font-display text-sm font-bold text-slate-100">
              Phone, SMS & Dialer Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={() => void handleSyncGoogleVoiceNow()}
            disabled={syncingVoice}
            className="px-3 py-1.5 rounded-xl bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/40 text-xs font-medium text-violet-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingVoice ? 'animate-spin' : ''}`} />
            {syncingVoice ? 'Syncing...' : 'Sync Google Voice Alerts Now'}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                ...prev,
                telephony: { ...prev.telephony, mode: 'google_voice_bridge' },
              }));
              markSaved();
            }}
            className={`rounded-xl p-3.5 text-left border cursor-pointer ${
              integration.telephony.mode === 'google_voice_bridge'
                ? 'bg-violet-600/20 border-violet-400/50'
                : 'bg-[#07080D] border-white/10'
            }`}
          >
            <p className="text-xs font-bold text-slate-100">
              Use My Google Voice / Phone
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Zero extra phone line cost — syncs missed calls from Google Voice and hands off calls/texts cleanly.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                ...prev,
                telephony: { ...prev.telephony, mode: 'automated_voip' },
              }));
              markSaved();
            }}
            className={`rounded-xl p-3.5 text-left border cursor-pointer ${
              integration.telephony.mode === 'automated_voip'
                ? 'bg-emerald-600/20 border-emerald-400/50'
                : 'bg-[#07080D] border-white/10'
            }`}
          >
            <p className="text-xs font-bold text-slate-100">
              Dedicated Pocket Desk Business Number
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Automated instant missed-call SMS text-back via dedicated local Twilio number.
            </p>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              {integration.telephony.mode === 'google_voice_bridge'
                ? 'Google Voice Number'
                : 'Dedicated Business Number'}
            </label>
            <input
              type="text"
              value={integration.telephony.googleVoiceNumber}
              onChange={(e) => {
                dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                  ...prev,
                  telephony: {
                    ...prev.telephony,
                    googleVoiceNumber: e.target.value,
                  },
                }));
                markSaved();
              }}
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100"
            />
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Missed-Call Ring Timeout
            </label>
            <select
              value={integration.telephony.ringTimeoutSecs}
              onChange={(e) => {
                dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                  ...prev,
                  telephony: {
                    ...prev.telephony,
                    ringTimeoutSecs: Number(e.target.value) as 15 | 20 | 30,
                  },
                }));
                markSaved();
              }}
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            >
              <option value={15}>15 seconds</option>
              <option value={20}>20 seconds</option>
              <option value={30}>30 seconds</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Dialer Action
            </label>
            <select
              value={integration.telephony.dialerBehavior}
              onChange={(e) => {
                dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                  ...prev,
                  telephony: {
                    ...prev.telephony,
                    dialerBehavior: e.target.value as GoogleVoiceDialerBehavior,
                  },
                }));
                markSaved();
              }}
              className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            >
              <option value="google_voice_web">Google Voice Web</option>
              <option value="native_links">Phone / SMS Link</option>
              <option value="webrtc_simulator">In-App Softphone</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              After-Hours Quiet Hours
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="time"
                value={integration.telephony.quietHoursStart}
                onChange={(e) => {
                  dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                    ...prev,
                    telephony: {
                      ...prev.telephony,
                      quietHoursStart: e.target.value,
                    },
                  }));
                  markSaved();
                }}
                className="flex-1 bg-[#07080D] border border-white/15 rounded-xl px-2 py-2 font-mono-num text-[11px] text-slate-100"
              />
              <span className="text-slate-500 text-xs">–</span>
              <input
                type="time"
                value={integration.telephony.quietHoursEnd}
                onChange={(e) => {
                  dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                    ...prev,
                    telephony: {
                      ...prev.telephony,
                      quietHoursEnd: e.target.value,
                    },
                  }));
                  markSaved();
                }}
                className="flex-1 bg-[#07080D] border border-white/15 rounded-xl px-2 py-2 font-mono-num text-[11px] text-slate-100"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Owner Alerts & Staff Access */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="pd-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-sm font-bold text-slate-100">
              Owner Instant Alerts
            </h2>
          </div>
          {(
            [
              {
                key: 'notifyMissedCall' as const,
                title: 'Instant Missed-Call Alerts',
                desc: 'Notify me immediately when a call is missed & AI texts back.',
              },
              {
                key: 'notifyNewBooking' as const,
                title: 'New Booked Job Alerts',
                desc: 'Ping me whenever a customer claims an open slot.',
              },
              {
                key: 'notifyPaidInvoice' as const,
                title: 'Paid Estimate Alerts',
                desc: 'Notify me as soon as a Text-to-Pay deposit or invoice clears.',
              },
            ] as const
          ).map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0D14]/80 border border-white/[0.08] p-3"
            >
              <div>
                <p className="text-xs font-semibold text-slate-100">
                  {item.title}
                </p>
                <p className="text-[11px] text-zinc-400">{item.desc}</p>
              </div>
              <ToggleSwitch
                checked={integration.telephony[item.key]}
                onChange={(checked) => {
                  dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                    ...prev,
                    telephony: {
                      ...prev.telephony,
                      [item.key]: checked,
                    },
                  }));
                  markSaved();
                }}
                label={item.title}
                accent="violet"
              />
            </div>
          ))}
          <div className="flex items-center justify-between gap-3 rounded-xl bg-amber-500/[0.08] border border-amber-500/25 p-3">
            <div>
              <p className="text-xs font-semibold text-amber-200">
                AI Spam &amp; Robocall Guard
              </p>
              <p className="text-[11px] text-amber-200/80">
                Filter toll-free (800/888/877/866/855/844/833) and suspected robocalls before sending missed-call text-back SMS. Blocked calls are logged in Execution Logs.
              </p>
            </div>
            <ToggleSwitch
              checked={integration.telephony.spamGuardEnabled !== false}
              onChange={(checked) => {
                dataService.updateWorkspaceIntegration(tenant.id, (prev) => ({
                  ...prev,
                  telephony: {
                    ...prev.telephony,
                    spamGuardEnabled: checked,
                  },
                }));
                markSaved();
              }}
              label="AI Spam and Robocall Guard"
              accent="amber"
            />
          </div>
        </section>

        <section className="pd-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-violet-400" />
              <h2 className="font-display text-sm font-bold text-slate-100">
                Crew & Staff Access
              </h2>
            </div>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>

          <form onSubmit={handleAddStaff} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              required
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              placeholder="Staff name"
              className="bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="email"
              required
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              placeholder="Email"
              className="bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            />
            <div className="flex gap-1.5">
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as TeamMemberRole)}
                className="flex-1 bg-[#07080D] border border-white/15 rounded-xl px-2.5 py-2 text-xs text-slate-100"
              >
                <option value="Owner">Owner</option>
                <option value="Crew Lead">Crew Lead</option>
                <option value="Tech">Tech</option>
              </select>
              <button
                type="submit"
                className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
              >
                Add
              </button>
            </div>
          </form>

          <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-[#07080D]/60">
            {staffMembers.length === 0 ? (
              <p className="p-3 text-xs text-slate-500">
                Only you (Owner) have access right now. Add a Crew Lead or Tech above.
              </p>
            ) : (
              staffMembers.map((m) => (
                <div
                  key={m.id}
                  className="px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-100">{m.name}</p>
                    <p className="text-[11px] text-slate-400">{m.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">
                      {m.role}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        dataService.removeTeamMember(m.id);
                        pushToast({ title: `Removed ${m.name}` });
                      }}
                      className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
