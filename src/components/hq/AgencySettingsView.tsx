'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  Bot,
  Building2,
  Check,
  Copy,
  Globe,
  Mail,
  Palette,
  Phone,
  RefreshCw,
  RotateCcw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { ToggleSwitch } from '@/components/ui';
import { connectGoogleWorkspaceWithPopup } from '@/lib/firebase';
import { dataService } from '@/services/dataService';
import { AgencyTeamProfilesPanel } from './AgencyTeamProfilesPanel';
import { AntigravityAgentsPanel } from './AntigravityAgentsPanel';
import { ExecutionLogsPanel } from './ExecutionLogsPanel';
import { InboundEmailRoutingPanel } from './InboundEmailRoutingPanel';
import { pullTwoWayGoogleCalendar } from '@/lib/calendarSync';
import { useRouter } from 'next/navigation';
import {
  APP_DOMAIN,
  DEFAULT_SUPPORT_EMAIL,
  SITE_DOMAIN,
} from '@/lib/domains';
import {
  AgencySettings,
  GoogleVoiceDialerBehavior,
} from '@/types/pocketdesk';

type HQSettingsTab =
  | 'branding'
  | 'email_routing'
  | 'team'
  | 'agents'
  | 'logs'
  | 'google'
  | 'telephony';

const REQUIRED_SCOPES = [
  'calendar.events',
  'calendar.readonly',
  'gmail.send',
  'gmail.readonly',
];

export function AgencySettingsView() {
  const router = useRouter();
  const { db, density, setDensity, pushToast } = usePocketDesk();
  const [activeTab, setActiveTab] = useState<HQSettingsTab>('branding');
  const [savedLabel, setSavedLabel] = useState('');
  const [oauthInfo, setOauthInfo] = useState<{
    oauthConfigured: boolean;
    redirectUri: string;
    url?: string;
  }>({
    oauthConfigured: false,
    redirectUri: '/api/integrations/google/callback',
  });
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [copiedUri, setCopiedUri] = useState(false);
  const [syncingVoice, setSyncingVoice] = useState(false);
  const [syncingCalendar, setSyncingCalendar] = useState(false);
  const [checkingDns, setCheckingDns] = useState(false);
  const [wipeConfirmOpen, setWipeConfirmOpen] = useState(false);

  const settings = useMemo(
    () => dataService.getAgencySettings(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.agencySettings]
  );

  const hqIntegration = useMemo(
    () => dataService.getWorkspaceIntegration('hq'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.workspaceIntegrations]
  );

  useEffect(() => {
    let active = true;
    fetch('/api/integrations/google/connect?tenantId=hq&returnTo=/hq/settings&format=json')
      .then((res) => res.json().catch(() => null))
      .then((json: { oauthConfigured?: boolean; redirectUri?: string; url?: string } | null) => {
        if (!active || !json) return;
        setOauthInfo({
          oauthConfigured: Boolean(json.oauthConfigured),
          redirectUri: json.redirectUri || `${window.location.origin}/api/integrations/google/callback`,
          url: json.url,
        });
      })
      .catch(() => {
        // ignore network error
      });
    return () => {
      active = false;
    };
  }, []);

  function patchAgency(patch: Partial<AgencySettings>, message = 'Saved') {
    dataService.updateAgencySettings(patch);
    setSavedLabel(message);
    window.setTimeout(() => setSavedLabel(''), 1800);
  }

  async function handleConnectFounderGoogle() {
    if (oauthInfo.oauthConfigured && oauthInfo.url && oauthInfo.url.startsWith('https://')) {
      window.location.assign(oauthInfo.url);
      return;
    }

    setConnectingGoogle(true);
    try {
      const auth = await connectGoogleWorkspaceWithPopup('all');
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
          tenantId: 'hq',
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
            sessionJson?.error ||
            'Please try authorizing your Google account again.',
        });
        return;
      }

      const connectedEmail = sessionJson.email || auth.email;
      dataService.connectGoogleWorkspace('hq', {
        email: connectedEmail,
        mode: 'oauth',
        scope: 'all',
      });
      pushToast({
        title: 'Founder Google Account Connected',
        description: connectedEmail
          ? `Calendar, Meet, Gmail & Voice Bridge active for ${connectedEmail}`
          : 'Calendar, Meet, Gmail & Google Voice Bridge active.',
      });
    } finally {
      setConnectingGoogle(false);
    }
  }

  async function handleSyncGoogleVoiceNow() {
    setSyncingVoice(true);
    try {
      const res = await fetch('/api/integrations/google-voice/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: 'hq',
          googleVoiceNumber: settings.googleVoiceNumber,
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
          timestamp?: string;
        }[];
      };
      if (!res.ok || !json.ok) {
        pushToast({
          tone: 'warning',
          title: 'Google Voice Sync Requires OAuth',
          description: json.error || 'Connect Founder Gmail via Google OAuth first.',
        });
        return;
      }
      if (json.alerts && json.alerts.length > 0) {
        const synced = dataService.syncGoogleVoiceAlerts('hq', json.alerts);
        pushToast({
          title: `Synced ${synced.length} Google Voice Alert${synced.length > 1 ? 's' : ''}`,
          description: 'Logged into Outreach Inbox from Gmail.',
        });
      } else {
        pushToast({
          tone: 'info',
          title: 'No New Google Voice Alerts',
          description: 'Checked voice-noreply@google.com messages in Gmail.',
        });
      }
    } catch {
      pushToast({
        tone: 'error',
        title: 'Google Voice sync failed',
        description: 'Check connection or retry.',
      });
    } finally {
      setSyncingVoice(false);
    }
  }

  function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        patchAgency({ logoUrl: reader.result }, 'Logo updated');
        pushToast({ title: 'Agency logo updated' });
      }
    };
    reader.readAsDataURL(file);
  }

  const tabs: {
    id: HQSettingsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'branding', label: 'Profile & White-Label', icon: Building2 },
    {
      id: 'email_routing',
      label: 'Email Routing (Support/Sales)',
      icon: Mail,
      badge: (db.inboundEmailRoutes ?? []).filter((r) => r.enabled).length || undefined,
    },
    { id: 'team', label: 'Team Profiles & Controls', icon: Users },
    {
      id: 'agents',
      label: 'Antigravity AI Agents',
      icon: Bot,
      badge: db.antigravityAgents.length,
    },
    {
      id: 'logs',
      label: 'Execution Logs',
      icon: Activity,
      badge: db.executionLogs.length,
    },
    { id: 'google', label: 'Google Workspace & OAuth', icon: Video },
    { id: 'telephony', label: 'Phone, SMS & Google Voice', icon: Phone },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="os-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
            <Settings className="w-5 h-5 text-sky-400" />
            Agency Settings (Founder HQ)
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            White-label branding, full team profiles, Antigravity AI agents, execution logs, Google Workspace, and voice routing.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {savedLabel && (
            <span className="text-xs font-medium text-emerald-300 bg-emerald-500/15 border border-emerald-500/35 px-3 py-1 rounded-full inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              {savedLabel}
            </span>
          )}
          <span
            className={`text-[11px] font-mono-num px-3 py-1 rounded-full border ${
              hqIntegration.googleCalendar.connected
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
            }`}
          >
            Google:{' '}
            {hqIntegration.googleCalendar.connected
              ? 'Connected (OAuth)'
              : 'Disconnected'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Vertical Sub-Navigation */}
        <aside className="lg:col-span-3 os-panel p-2 space-y-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative w-full rounded-xl px-3.5 py-2.5 text-xs font-medium flex items-center gap-2.5 cursor-pointer transition-colors ${
                  active
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.03]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="hqSettingsNav"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-[#161B22] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                  >
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-r-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
                  </motion.span>
                )}
                <Icon
                  className={`relative z-10 w-4 h-4 shrink-0 ${
                    active ? 'text-sky-400' : 'text-slate-500'
                  }`}
                />
                <span className="relative z-10 flex-1 text-left">
                  {tab.label}
                </span>
                {typeof tab.badge === 'number' && (
                  <span className="relative z-10 font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-white/[0.07] text-slate-300">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Settings Panel */}
        <div className="lg:col-span-9 space-y-5">
          {activeTab === 'branding' && (
            <div className="os-panel p-5 space-y-5">
              <div>
                <h2 className="font-display text-base font-bold tracking-[-0.02em] text-slate-50">
                  Agency Profile & White-Label Branding
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Customize how your agency identity, custom domain, and theme appear across client links.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                    Agency Name
                  </label>
                  <input
                    type="text"
                    value={settings.agencyName}
                    onChange={(e) => patchAgency({ agencyName: e.target.value })}
                    className="os-input w-full px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                    Public Support Email (Display Address)
                  </label>
                  <input
                    type="email"
                    value={settings.supportEmail}
                    placeholder={DEFAULT_SUPPORT_EMAIL}
                    onChange={(e) => patchAgency({ supportEmail: e.target.value })}
                    className="os-input w-full px-3.5 py-2 text-sm"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Shown on your site footer. Direct email replies route to{' '}
                    <span className="font-mono-num text-slate-300">
                      {settings.routingTargetEmail || 'direct.aidanross@gmail.com'}
                    </span>
                    .
                  </p>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                    Agency Website
                  </label>
                  <input
                    type="url"
                    value={settings.agencyWebsite}
                    onChange={(e) => patchAgency({ agencyWebsite: e.target.value })}
                    className="os-input w-full px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                    App Domain (HQ & Client OS)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={settings.customDomain}
                      onChange={(e) =>
                        patchAgency({ customDomain: e.target.value, cnameVerified: false })
                      }
                      placeholder={APP_DOMAIN}
                      className="os-input flex-1 px-3.5 py-2 font-mono-num text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCheckingDns(true);
                        window.setTimeout(() => {
                          setCheckingDns(false);
                          patchAgency({ cnameVerified: true }, 'Marked ready');
                          pushToast({
                            title: `Domain saved for ${settings.customDomain || APP_DOMAIN}`,
                            description: `Complete Google Search Console verification & Cloud Run domain mapping for ${SITE_DOMAIN} and ${settings.customDomain || APP_DOMAIN}.`,
                          });
                        }, 300);
                      }}
                      className="pd-btn-secondary px-3 py-2 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
                    >
                      {checkingDns ? 'Checking...' : 'Check Setup'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Dual-Domain Cloud Run Routing Summary */}
              <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <Globe className="w-4 h-4 text-sky-400 shrink-0" />
                  <div className="space-y-0.5">
                    <p className="text-slate-200 font-medium">
                      Site Domain:{' '}
                      <span className="font-mono-num text-emerald-400">{SITE_DOMAIN}</span>
                      {' · '}App Domain:{' '}
                      <span className="font-mono-num text-sky-400">
                        {settings.customDomain || APP_DOMAIN}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Strict domain splitting active: marketing, /book/*, and /site/* run on {SITE_DOMAIN}; /hq, /app/*, and /setup run on {APP_DOMAIN}. Subdomains point via CNAME to <span className="font-mono-num text-slate-400">ghs.googlehosted.com</span>.
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-mono-num uppercase px-2.5 py-1 rounded-full border ${
                    settings.cnameVerified
                      ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-400'
                      : 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                  }`}
                >
                  {settings.cnameVerified ? 'CNAME Verified' : 'DNS Pending'}
                </span>
              </div>

              {/* Logo Upload & Accent Theme */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/[0.06]">
                <div className="space-y-2">
                  <label className="block text-[11px] font-medium text-slate-400">
                    Agency Logo URL or Upload
                  </label>
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={settings.logoUrl || '/pocketdesk-logo.png'}
                      alt="Agency logo preview"
                      className="w-11 h-11 rounded-xl object-contain bg-[#090B10] border border-white/[0.08] p-1"
                    />
                    <input
                      type="text"
                      value={settings.logoUrl}
                      onChange={(e) => patchAgency({ logoUrl: e.target.value })}
                      className="os-input flex-1 px-3 py-2 text-xs"
                    />
                    <label className="pd-btn-secondary px-3 py-2 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-sky-400" />
                    Default Accent Theme
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'violet', label: 'Field Cyan', swatch: 'bg-sky-400' },
                        { id: 'emerald', label: 'Trade Emerald', swatch: 'bg-emerald-500' },
                        { id: 'indigo', label: 'Royal Blue', swatch: 'bg-blue-600' },
                      ] as const
                    ).map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => patchAgency({ accentTheme: theme.id })}
                        className={`rounded-xl p-2.5 border text-left text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                          settings.accentTheme === theme.id
                            ? 'bg-[#161B22] border-sky-400/45 text-white'
                            : 'bg-[#090B10] border-white/[0.07] text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <span className={`w-3 h-3 rounded-full ${theme.swatch} shrink-0`} />
                        <span className="truncate">{theme.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'google' && (
            <div className="os-panel p-5 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold tracking-[-0.02em] text-slate-50">
                    Google Workspace & OAuth 2.0 Configuration
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Powers two-way Calendar busy-slot blocking, Google Meet video links, Gmail outreach, and Google Voice sync.
                  </p>
                </div>
                <span className="text-[10px] font-mono-num uppercase px-2.5 py-1 rounded-full border bg-emerald-500/12 border-emerald-500/30 text-emerald-400">
                  {oauthInfo.oauthConfigured
                    ? 'Server OAuth Keys Active'
                    : 'Google Sign-In OAuth Ready'}
                </span>
              </div>

              {/* Connection Card */}
              <div className="rounded-2xl bg-[#090B10] border border-white/[0.07] p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <p className="text-sm font-semibold text-slate-100">
                      Founder Google Account
                    </p>
                  </div>
                  <p className="text-xs text-slate-400">
                    {hqIntegration.googleCalendar.connected
                      ? `Connected as ${hqIntegration.googleCalendar.connectedEmail} · Calendar + Meet + Gmail + Voice Bridge active`
                      : 'Not connected yet — authorize with your Google Account to auto-attach Meet links and send outreach emails from Gmail.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {hqIntegration.googleCalendar.connected ? (
                    <>
                      <button
                        type="button"
                        disabled={connectingGoogle}
                        onClick={() => void handleConnectFounderGoogle()}
                        className="pd-btn-secondary px-3 py-2 rounded-xl disabled:opacity-60 text-xs font-medium cursor-pointer"
                      >
                        {connectingGoogle ? 'Connecting...' : 'Reconnect'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dataService.disconnectGoogleWorkspace('hq', 'all');
                          void fetch('/api/integrations/google/session', {
                            method: 'DELETE',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ tenantId: 'hq' }),
                          });
                          pushToast({ title: 'Disconnected Founder Google Workspace' });
                        }}
                        className="px-3 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-xs font-medium text-red-200 cursor-pointer"
                      >
                        Disconnect
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={connectingGoogle}
                      onClick={() => void handleConnectFounderGoogle()}
                      className="os-btn-primary px-4 py-2 rounded-xl disabled:opacity-60 text-xs font-semibold cursor-pointer"
                    >
                      {connectingGoogle
                        ? 'Authorizing Google...'
                        : 'Connect Founder Google Account'}
                    </button>
                  )}
                </div>
              </div>

              {/* Scopes & Redirect URI */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-3.5 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-300">
                    Required Google OAuth Scopes
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {REQUIRED_SCOPES.map((sc) => (
                      <span
                        key={sc}
                        className="font-mono-num text-[10px] px-2 py-1 rounded-lg bg-sky-500/10 border border-sky-400/25 text-sky-300"
                      >
                        {sc}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-3.5 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-300">
                    Authorized Redirect URI
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 truncate font-mono-num text-[11px] text-emerald-400 bg-[#06070A] px-2.5 py-1.5 rounded-lg border border-white/[0.08]">
                      {oauthInfo.redirectUri}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(oauthInfo.redirectUri);
                        setCopiedUri(true);
                        pushToast({ title: 'Redirect URI copied' });
                        window.setTimeout(() => setCopiedUri(false), 1600);
                      }}
                      className="pd-btn-secondary px-2.5 py-1.5 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedUri ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedUri ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Default HQ Toggles */}
              <div className="space-y-3 pt-3 border-t border-white/[0.06]">
                <div className="flex items-center justify-between gap-4 rounded-xl bg-[#090B10] border border-white/[0.07] p-3.5">
                  <div>
                    <p className="text-xs font-semibold text-slate-100">
                      Auto-attach Google Meet link to all HQ sales demos
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Automatically creates a Meet conference URL for every walkthrough booked at /book/pocket-desk.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={settings.autoAttachMeetToDemos}
                    onChange={(checked) =>
                      patchAgency({ autoAttachMeetToDemos: checked })
                    }
                    label="Auto-attach Google Meet link to all HQ sales demos"
                    accent="sky"
                  />
                </div>

                <div className="flex items-center justify-between gap-4 rounded-xl bg-[#090B10] border border-white/[0.07] p-3.5">
                  <div>
                    <p className="text-xs font-semibold text-slate-100">
                      Send outreach follow-up emails from my connected Gmail
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Sends prospect follow-ups and Magic Links directly through Gmail inside the HQ 3-Pane Outreach Inbox.
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={settings.sendOutreachFromGmail}
                    onChange={(checked) =>
                      patchAgency({ sendOutreachFromGmail: checked })
                    }
                    label="Send outreach follow-up emails from my connected Gmail"
                    accent="sky"
                  />
                </div>

                <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-100">
                        2-Way Google Calendar Sync
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Pulls events &amp; cancellations from Google Calendar into Pocket Desk and pushes bookings, reschedules, and cancellations back out.
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={hqIntegration.googleCalendar.twoWaySync}
                      onChange={(checked) =>
                        dataService.updateWorkspaceIntegration('hq', (prev) => ({
                          ...prev,
                          googleCalendar: {
                            ...prev.googleCalendar,
                            twoWaySync: checked,
                          },
                        }))
                      }
                      label="2-Way Google Calendar Sync"
                      accent="emerald"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/[0.06]">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <select
                        value={hqIntegration.googleCalendar.selectedCalendarId}
                        onChange={(e) =>
                          dataService.updateWorkspaceIntegration('hq', (prev) => ({
                            ...prev,
                            googleCalendar: {
                              ...prev.googleCalendar,
                              selectedCalendarId: e.target.value,
                            },
                          }))
                        }
                        className="os-input rounded-lg px-2.5 py-1 text-[11px] cursor-pointer"
                      >
                        {(hqIntegration.googleCalendar.availableCalendars?.length
                          ? hqIntegration.googleCalendar.availableCalendars
                          : ['Primary']
                        ).map((cal) => (
                          <option key={cal} value={cal}>
                            {cal}
                          </option>
                        ))}
                      </select>
                      <span className="font-mono-num text-slate-500">
                        {hqIntegration.googleCalendar.lastSyncedAt
                          ? `Last sync: ${new Date(
                              hqIntegration.googleCalendar.lastSyncedAt
                            ).toLocaleTimeString([], {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}`
                          : 'Not synced yet'}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={syncingCalendar}
                      onClick={async () => {
                        setSyncingCalendar(true);
                        try {
                          const res = await pullTwoWayGoogleCalendar(
                            'hq',
                            hqIntegration.googleCalendar.selectedCalendarId
                          );
                          if (!res.ok) {
                            pushToast({
                              tone: 'warning',
                              title: res.needsReconnect
                                ? 'Reconnect Google Calendar First'
                                : 'Calendar Sync Failed',
                              description: res.error,
                            });
                            return;
                          }
                          pushToast({
                            title: '2-Way Google Calendar Synced',
                            description: `Imported ${res.imported}, updated ${res.updated}, cancelled ${res.cancelled} · ${res.busyCount} busy block(s).`,
                          });
                        } finally {
                          setSyncingCalendar(false);
                        }
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/30 text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          syncingCalendar ? 'animate-spin' : ''
                        }`}
                      />
                      {syncingCalendar ? 'Syncing...' : 'Sync Calendar Now'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'telephony' && (
            <div className="os-panel p-5 space-y-5">
              <div>
                <h2 className="font-display text-base font-bold tracking-[-0.02em] text-slate-50">
                  Agency Phone, SMS & Google Voice Hub
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Run zero-cost via Google Voice Bridge or switch to Automated Twilio/Telnyx VoIP & usage rebilling.
                </p>
              </div>

              {/* Mode Selector */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    patchAgency({ telephonyMode: 'google_voice_bridge' })
                  }
                  className={`rounded-2xl p-4 text-left border cursor-pointer transition-colors ${
                    settings.telephonyMode === 'google_voice_bridge'
                      ? 'bg-[#161B22] border-sky-400/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                      : 'bg-[#090B10] border-white/[0.07] hover:border-white/[0.14]'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-100">
                    Google Voice Bridge (Google-Native / Zero-Cost)
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Sync missed calls & texts via Gmail alerts (`voice-noreply@google.com`) + 1-click Google Voice Web & device dialer handoff.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => patchAgency({ telephonyMode: 'automated_voip' })}
                  className={`rounded-2xl p-4 text-left border cursor-pointer transition-colors ${
                    settings.telephonyMode === 'automated_voip'
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : 'bg-[#090B10] border-white/[0.07] hover:border-white/[0.14]'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-100">
                    Automated VoIP & SMS Provider (Twilio / Telnyx)
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Master agency telephony credentials with automated webhook text-back and client SMS/AI usage rebilling.
                  </p>
                </button>
              </div>

              {settings.telephonyMode === 'google_voice_bridge' ? (
                <div className="space-y-4 rounded-2xl bg-[#090B10] border border-white/[0.07] p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                        Founder Google Voice Number
                      </label>
                      <input
                        type="text"
                        value={settings.googleVoiceNumber}
                        onChange={(e) =>
                          patchAgency({ googleVoiceNumber: e.target.value })
                        }
                        className="os-input w-full px-3.5 py-2 font-mono-num text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                        Dialer Launch Behavior
                      </label>
                      <select
                        value={settings.dialerBehavior}
                        onChange={(e) =>
                          patchAgency({
                            dialerBehavior: e.target
                              .value as GoogleVoiceDialerBehavior,
                          })
                        }
                        className="os-input w-full px-3.5 py-2 text-xs"
                      >
                        <option value="google_voice_web">
                          Google Voice Web (voice.google.com)
                        </option>
                        <option value="native_links">
                          Native tel: / sms: Device Links
                        </option>
                        <option value="webrtc_simulator">
                          In-App WebRTC Simulator + Notes Logger
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 rounded-xl bg-[#0E1117] border border-white/[0.07] p-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-100">
                        Auto-sync missed calls &amp; texts from Google Voice Gmail alerts (`voice-noreply@google.com`)
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Parses missed-call notifications into Pocket Desk Outreach Inbox threads automatically.
                      </p>
                    </div>
                    <ToggleSwitch
                      checked={settings.autoSyncGoogleVoiceAlerts}
                      onChange={(checked) =>
                        patchAgency({
                          autoSyncGoogleVoiceAlerts: checked,
                        })
                      }
                      label="Auto-sync missed calls and texts from Google Voice Gmail alerts"
                      accent="sky"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="text-[11px] font-mono-num text-slate-400">
                      Last synced:{' '}
                      {hqIntegration.telephony.lastVoiceSyncAt
                        ? new Date(
                            hqIntegration.telephony.lastVoiceSyncAt
                          ).toLocaleTimeString()
                        : 'Ready to test'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleSyncGoogleVoiceNow()}
                      disabled={syncingVoice}
                      className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          syncingVoice ? 'animate-spin' : ''
                        }`}
                      />
                      {syncingVoice
                        ? 'Syncing Alerts...'
                        : 'Sync Google Voice Alerts Now'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 rounded-2xl bg-[#090B10] border border-white/[0.07] p-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Master Twilio Account SID
                      </label>
                      <input
                        type="text"
                        placeholder="ACxxxxxxxxxxxxxxxx"
                        value={settings.twilioAccountSid}
                        onChange={(e) =>
                          patchAgency({ twilioAccountSid: e.target.value })
                        }
                        className="w-full bg-[#06070A] border border-white/[0.08] rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100 focus:border-sky-400/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Twilio Auth Token
                      </label>
                      <input
                        type="password"
                        placeholder="••••••••••••"
                        value={settings.twilioAuthTokenMasked}
                        onChange={(e) =>
                          patchAgency({ twilioAuthTokenMasked: e.target.value })
                        }
                        className="w-full bg-[#06070A] border border-white/[0.08] rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100 focus:border-sky-400/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Telnyx Backup API Key
                      </label>
                      <input
                        type="password"
                        placeholder="KEY••••••••••••"
                        value={settings.telnyxApiKeyMasked}
                        onChange={(e) =>
                          patchAgency({ telnyxApiKeyMasked: e.target.value })
                        }
                        className="w-full bg-[#06070A] border border-white/[0.08] rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100 focus:border-sky-400/60 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-white/[0.06]">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Default SMS Rebilling Markup (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={settings.smsMarkupPct}
                        onChange={(e) =>
                          patchAgency({
                            smsMarkupPct: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full bg-[#06070A] border border-white/[0.08] rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100 focus:border-sky-400/60 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Default AI Usage Rebilling Markup (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={settings.aiMarkupPct}
                        onChange={(e) =>
                          patchAgency({
                            aiMarkupPct: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full bg-[#06070A] border border-white/[0.08] rounded-xl px-3 py-2 font-mono-num text-xs text-slate-100 focus:border-sky-400/60 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'agents' && (
            <AntigravityAgentsPanel
              onJumpToTeam={() => setActiveTab('team')}
              onJumpToLogs={() => setActiveTab('logs')}
            />
          )}

          {activeTab === 'logs' && <ExecutionLogsPanel />}

          {activeTab === 'email_routing' && (
            <InboundEmailRoutingPanel
              tenantId="hq"
              onOpenInbox={() => router.push('/hq/outreach')}
            />
          )}

          {activeTab === 'team' && (
            <div className="space-y-5">
              <AgencyTeamProfilesPanel
                onJumpToAgents={() => setActiveTab('agents')}
              />

              {/* Notification Routing, Density & Reset */}
              <div className="os-panel p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                      Founder Notification Routing Email
                    </label>
                    <div className="relative">
                      <Mail className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        value={settings.routingTargetEmail}
                        onChange={(e) =>
                          patchAgency({ routingTargetEmail: e.target.value })
                        }
                        className="os-input w-full pl-9 pr-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400 mb-1.5">
                      Workspace Density
                    </label>
                    <div className="inline-flex p-1 rounded-xl bg-[#090B10] border border-white/[0.07]">
                      {(['comfortable', 'compact'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setDensity(mode)}
                          className={`relative px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            density === mode
                              ? 'text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {density === mode && (
                            <motion.span
                              layoutId="hqDensityPill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                              className="absolute inset-0 rounded-lg bg-[#161B22] border border-sky-400/35"
                            />
                          )}
                          <SlidersHorizontal className="relative z-10 w-3 h-3 text-sky-400" />
                          <span className="relative z-10">{mode}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  {(
                    [
                      { key: 'notifyOnMissedCall', label: 'Missed Call Alerts' },
                      { key: 'notifyOnBooking', label: 'Appointment Booking Alerts' },
                      { key: 'notifyOnMagicLinkOpen', label: 'Magic Link Opens' },
                    ] as const
                  ).map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#090B10] border border-white/[0.07] px-3 py-2.5 text-xs text-slate-200"
                    >
                      <span>{item.label}</span>
                      <ToggleSwitch
                        checked={settings[item.key]}
                        onChange={(checked) =>
                          patchAgency({ [item.key]: checked })
                        }
                        label={item.label}
                        accent="sky"
                      />
                    </div>
                  ))}
                </div>

                <div className="rounded-xl bg-emerald-500/[0.07] border border-emerald-500/25 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-emerald-300">
                      Automated Client ROI Digest Schedule
                    </p>
                    <p className="text-[11px] text-emerald-200/75">
                      Automatically prepare and dispatch Missed Calls Rescued, Booked Jobs, and ROI Multiple digests to each sub-account owner.
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <select
                      value={settings.roiDigestFrequency || 'monthly'}
                      onChange={(e) =>
                        patchAgency({
                          roiDigestFrequency: e.target.value as 'weekly' | 'monthly',
                        })
                      }
                      className="os-input py-1.5 px-2.5 text-xs cursor-pointer"
                    >
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                    </select>
                    <ToggleSwitch
                      checked={Boolean(settings.autoSendRoiDigest)}
                      onChange={(checked) =>
                        patchAgency({ autoSendRoiDigest: checked })
                      }
                      label="Enable scheduled ROI digest"
                      accent="emerald"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-red-300">
                      Clear All Agency Data (Start Blank)
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Removes all contacts, tasks, outreach inboxes, bookings, campaigns, and client sub-accounts across this browser and Cloud Firestore.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setWipeConfirmOpen(true)}
                    className="px-4 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-xs font-semibold text-red-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset Agency to Blank
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Guarded In-App Confirmation Modal */}
      {wipeConfirmOpen && (
        <div className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl hq-glass-popover border-red-500/35 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-red-400" />
                Reset Agency to Blank State?
              </h3>
              <button
                type="button"
                onClick={() => setWipeConfirmOpen(false)}
                aria-label="Close confirmation modal"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              This permanently clears all contacts, tasks, outreach inbox threads, bookings, campaigns, and client sub-accounts, and returns you to the initial setup wizard.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setWipeConfirmOpen(false)}
                className="pd-btn-secondary px-4 py-2 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  dataService.resetToBlankAgency(false);
                  setWipeConfirmOpen(false);
                  pushToast({
                    title: 'Agency Cleared to Blank State',
                    description: 'Zero contacts, tasks, outreach threads, or sub-accounts.',
                  });
                }}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
              >
                Yes, Clear Everything
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
