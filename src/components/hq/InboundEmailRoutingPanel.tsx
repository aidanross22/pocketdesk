'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Inbox,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Tag,
  Trash2,
  UserCheck,
  Webhook,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { ToggleSwitch } from '@/components/ui';
import { dataService } from '@/services/dataService';
import {
  APP_DOMAIN,
  buildAppUrl,
  SITE_DOMAIN,
} from '@/lib/domains';
import { connectGoogleWorkspaceWithPopup } from '@/lib/firebase';
import {
  InboundEmailDepartment,
  InboundEmailRoute,
} from '@/types/pocketdesk';

const DEPARTMENT_META: Record<
  InboundEmailDepartment,
  { label: string; className: string; defaultTags: string[] }
> = {
  support: {
    label: 'Support',
    className: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
    defaultTags: ['Support', 'Email'],
  },
  sales: {
    label: 'Sales',
    className: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
    defaultTags: ['Sales', 'Email'],
  },
  billing: {
    label: 'Billing',
    className: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
    defaultTags: ['Billing', 'Email'],
  },
  general: {
    label: 'General',
    className: 'bg-white/[0.05] border-white/[0.12] text-slate-300',
    defaultTags: ['General', 'Email'],
  },
};

export function InboundEmailRoutingPanel({
  tenantId = 'hq',
  onOpenInbox,
}: {
  tenantId?: string;
  onOpenInbox?: () => void;
}) {
  const { db, pushToast } = usePocketDesk();
  const routes = useMemo(
    () => dataService.getInboundEmailRoutes(tenantId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.inboundEmailRoutes, tenantId]
  );

  const assignees = useMemo(() => {
    const team = db.teamMembers
      .filter((m) => m.tenantId === tenantId)
      .map((m) => m.name);
    const agents = db.antigravityAgents
      .filter((a) => a.status === 'active')
      .map((a) => `${a.name} (AI)`);
    return Array.from(new Set([...team, ...agents]));
  }, [db.teamMembers, db.antigravityAgents, tenantId]);

  const [adding, setAdding] = useState(false);
  const [localPart, setLocalPart] = useState('');
  const [domain, setDomain] = useState<string>(SITE_DOMAIN);
  const [department, setDepartment] =
    useState<InboundEmailDepartment>('support');
  const [label, setLabel] = useState('Support');
  const [priority, setPriority] = useState<'normal' | 'high' | 'urgent'>(
    'high'
  );
  const [autoAssignTo, setAutoAssignTo] = useState('');
  const [forwardToEmail, setForwardToEmail] = useState(
    db.agencySettings.routingTargetEmail || 'direct.aidanross@gmail.com'
  );
  const [tagsInput, setTagsInput] = useState('Support, Email');
  const [autoCreateContact, setAutoCreateContact] = useState(true);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Test Route state
  const [testRoute, setTestRoute] = useState<InboundEmailRoute | null>(null);
  const [testFrom, setTestFrom] = useState('');
  const [testName, setTestName] = useState('');
  const [testSubject, setTestSubject] = useState('');
  const [testBody, setTestBody] = useState('');

  const webhookUrl = buildAppUrl('/api/webhooks/inbound-email');
  const enabledCount = routes.filter((r) => r.enabled).length;
  const totalReceived = routes.reduce((acc, r) => acc + r.receivedCount, 0);

  const cloudflareSnippet = `export default {
  async email(message, env) {
    const raw = await new Response(message.raw).text();
    await fetch("${webhookUrl}", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tenantId: "${tenantId}",
        to: message.to,
        from: message.from,
        subject: message.headers.get("subject") || "(No subject)",
        text: raw.slice(0, 8000),
      }),
    });
    if (env.FORWARD_TO) await message.forward(env.FORWARD_TO);
  },
};`;

  function handleCopy(text: string, key: string, toastTitle: string) {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    pushToast({ title: toastTitle });
    window.setTimeout(() => setCopiedKey(null), 1800);
  }

  function handleDepartmentChange(next: InboundEmailDepartment) {
    setDepartment(next);
    const meta = DEPARTMENT_META[next];
    setLabel(meta.label);
    setTagsInput(meta.defaultTags.join(', '));
    setPriority(next === 'support' ? 'high' : 'normal');
  }

  function handleCreateRoute(e: React.FormEvent) {
    e.preventDefault();
    const cleanLocal = localPart.trim().replace(/@.*$/, '').toLowerCase();
    if (!cleanLocal) {
      pushToast({
        tone: 'error',
        title: 'Enter an email prefix (e.g. support or sales)',
      });
      return;
    }
    const address = `${cleanLocal}@${domain}`;
    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const res = dataService.addInboundEmailRoute(tenantId, {
      address,
      department,
      label: label.trim() || DEPARTMENT_META[department].label,
      priority,
      autoAssignTo: autoAssignTo || undefined,
      forwardToEmail: forwardToEmail.trim() || undefined,
      defaultTags: parsedTags,
      autoCreateContact,
      enabled: true,
    });

    if (!res.ok) {
      pushToast({
        tone: 'error',
        title: 'Could not add email address',
        description: res.error,
      });
      return;
    }

    pushToast({
      title: `Routing added for ${res.route.address}`,
      description: `Emails sent to ${res.route.address} now route to your Inbox (${res.route.label}).`,
    });
    setLocalPart('');
    setAdding(false);
  }

  async function handleSyncFromGmail() {
    const activeAddresses = routes
      .filter((r) => r.enabled)
      .map((r) => r.address);
    if (activeAddresses.length === 0) {
      pushToast({
        tone: 'warning',
        title: 'No active email routes',
        description: 'Enable at least one Support or Sales address first.',
      });
      return;
    }

    setSyncing(true);
    try {
      const doSync = async () => {
        const r = await fetch('/api/integrations/gmail/sync-inbox', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId,
            addresses: activeAddresses,
            maxResults: 20,
          }),
        });
        const j = (await r.json()) as {
          ok?: boolean;
          error?: string;
          emails?: {
            externalMessageId: string;
            toAddress: string;
            fromEmail: string;
            fromName?: string;
            subject: string;
            body: string;
            timestamp: string;
          }[];
        };
        return { r, j };
      };

      let { r: res, j: json } = await doSync();

      if (res.status === 401) {
        const auth = await connectGoogleWorkspaceWithPopup('gmail');
        if (!auth.ok) {
          pushToast({
            tone: 'warning',
            title: 'Gmail OAuth Required for Auto-Sync',
            description: auth.message,
          });
          return;
        }
        const sessionRes = await fetch('/api/integrations/google/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId,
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
              sessionJson?.error || 'Please try authorizing your Google account again.',
          });
          return;
        }
        dataService.connectGoogleWorkspace(tenantId, {
          email: sessionJson.email || auth.email,
          mode: 'oauth',
          scope: 'gmail',
        });
        ({ r: res, j: json } = await doSync());
      }

      if (!res.ok || !json.ok) {
        pushToast({
          tone: 'warning',
          title: 'Gmail OAuth Required for Auto-Sync',
          description:
            json.error ||
            'Connect Gmail in Google Workspace & OAuth settings first.',
        });
        return;
      }

      let imported = 0;
      for (const email of json.emails || []) {
        const result = dataService.ingestInboundEmail(tenantId, email);
        if (result.ok && !result.duplicate && !result.unmatched) imported += 1;
      }

      if (imported > 0) {
        pushToast({
          title: `Synced ${imported} routed email${imported === 1 ? '' : 's'} into Inbox`,
          description: `Matched ${activeAddresses.join(', ')}.`,
        });
      } else {
        pushToast({
          tone: 'info',
          title: 'No new routed emails found',
          description: `Checked Gmail for: ${activeAddresses.join(', ')}.`,
        });
      }
    } catch {
      pushToast({
        tone: 'error',
        title: 'Sync failed',
        description: 'Could not reach /api/integrations/gmail/sync-inbox.',
      });
    } finally {
      setSyncing(false);
    }
  }

  function handleSendTestInbound(e: React.FormEvent) {
    e.preventDefault();
    if (!testRoute) return;
    if (!testFrom.trim() || !testFrom.includes('@')) {
      pushToast({
        tone: 'error',
        title: 'Enter a valid sender email address',
      });
      return;
    }

    const res = dataService.ingestInboundEmail(tenantId, {
      toAddress: testRoute.address,
      fromEmail: testFrom.trim(),
      fromName: testName.trim() || undefined,
      subject: testSubject.trim() || `${testRoute.label} inquiry`,
      body: testBody.trim() || `Message routed from ${testRoute.address}.`,
    });

    if (!res.ok) {
      pushToast({
        tone: 'error',
        title: 'Route did not match',
        description: 'Make sure this route is enabled and try again.',
      });
      return;
    }

    pushToast({
      title: `Routed to Inbox · ${testRoute.label}`,
      description: `Added under ${res.conversation?.contactName || testFrom} with ${testRoute.defaultTags.join(', ')} tags.`,
      action: onOpenInbox
        ? { label: 'Open Inbox', onClick: onOpenInbox }
        : undefined,
    });
    setTestRoute(null);
    setTestFrom('');
    setTestName('');
    setTestSubject('');
    setTestBody('');
  }

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <div className="os-panel p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-bold text-slate-100 tracking-[-0.02em] flex items-center gap-2">
              <Mail className="w-4 h-4 text-sky-400" />
              Inbound Email Routing List
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Manage every Support, Sales, Billing, or General address that routes incoming emails directly into your app&apos;s Inbox with department labels, tags, priority, and auto-assignment.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSyncFromGmail()}
              disabled={syncing}
              className="pd-btn-secondary px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-emerald-400 ${
                  syncing ? 'animate-spin' : ''
                }`}
              />
              {syncing ? 'Syncing...' : 'Sync from Gmail'}
            </button>
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="os-btn-primary px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Email Address
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total Addresses', value: routes.length },
            { label: 'Active Routes', value: enabledCount },
            { label: 'Support & Sales', value: routes.filter((r) => r.department === 'support' || r.department === 'sales').length },
            { label: 'Emails Routed', value: totalReceived },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl bg-[#090B10] border border-white/[0.07] px-3.5 py-2.5"
            >
              <p className="text-[10px] font-mono-num uppercase tracking-wider text-slate-500">
                {stat.label}
              </p>
              <p className="text-lg font-mono-num font-bold text-slate-100 mt-0.5">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Add Email Address Form */}
        {adding && (
          <form
            onSubmit={handleCreateRoute}
            className="rounded-2xl bg-[#090B10] border border-sky-400/25 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-sky-300">
                New Routed Email Address
              </p>
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="text-slate-500 hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Email Address
                </label>
                <div className="flex">
                  <input
                    type="text"
                    required
                    value={localPart}
                    onChange={(e) => setLocalPart(e.target.value)}
                    placeholder="support, sales, partners..."
                    className="flex-1 min-w-0 bg-[#0E1117] border border-white/[0.1] rounded-l-xl px-3 py-2 text-xs text-slate-100 font-mono-num focus:border-sky-400/60 focus:outline-none"
                  />
                  <select
                    value={domain}
                    onChange={(e) => setDomain(e.target.value)}
                    className="bg-[#0E1117] border border-l-0 border-white/[0.1] rounded-r-xl px-2.5 py-2 text-xs text-sky-300 font-mono-num focus:outline-none cursor-pointer"
                  >
                    <option value={SITE_DOMAIN}>@{SITE_DOMAIN}</option>
                    <option value={APP_DOMAIN}>@{APP_DOMAIN}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Department
                </label>
                <select
                  value={department}
                  onChange={(e) =>
                    handleDepartmentChange(
                      e.target.value as InboundEmailDepartment
                    )
                  }
                  className="os-input w-full px-3 py-2 text-xs cursor-pointer"
                >
                  <option value="support">Support</option>
                  <option value="sales">Sales</option>
                  <option value="billing">Billing</option>
                  <option value="general">General</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Inbox Queue Label
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Customer Support"
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) =>
                    setPriority(
                      e.target.value as 'normal' | 'high' | 'urgent'
                    )
                  }
                  className="os-input w-full px-3 py-2 text-xs cursor-pointer"
                >
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Auto-Assign To
                </label>
                <select
                  value={autoAssignTo}
                  onChange={(e) => setAutoAssignTo(e.target.value)}
                  className="os-input w-full px-3 py-2 text-xs cursor-pointer"
                >
                  <option value="">Unassigned (Queue)</option>
                  {assignees.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Auto Tags (comma separated)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="Support, Email"
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Backup Forward Email (optional external copy)
                </label>
                <input
                  type="email"
                  value={forwardToEmail}
                  onChange={(e) => setForwardToEmail(e.target.value)}
                  placeholder="direct.aidanross@gmail.com"
                  className="os-input w-full px-3 py-2 text-xs font-mono-num"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="inline-flex items-center gap-2.5 text-xs text-slate-300">
                <ToggleSwitch
                  checked={autoCreateContact}
                  onChange={setAutoCreateContact}
                  label="Automatically create or tag contact on arrival"
                  accent="sky"
                />
                <span>Automatically create / tag contact on arrival</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="pd-btn-secondary px-3 py-1.5 rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="os-btn-primary px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Save Route
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Routing Rules List */}
        {routes.length === 0 ? (
          <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-6 text-center space-y-2">
            <Inbox className="w-6 h-6 text-slate-500 mx-auto" />
            <p className="text-xs text-slate-300 font-medium">
              No email routes configured yet
            </p>
            <p className="text-[11px] text-slate-500">
              Add addresses like support@{SITE_DOMAIN} or sales@{SITE_DOMAIN} so incoming emails land in your Inbox.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {routes.map((route) => {
              const dept = DEPARTMENT_META[route.department];
              const isConfirming = deleteConfirmId === route.id;
              return (
                <div
                  key={route.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    route.enabled
                      ? 'bg-[#090B10] border-white/[0.08] hover:border-white/[0.14]'
                      : 'bg-[#090B10]/50 border-white/[0.05] opacity-70'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-sm font-semibold text-slate-100">
                          {route.address}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopy(
                              route.address,
                              route.id,
                              `Copied ${route.address}`
                            )
                          }
                          className="p-1 rounded-md text-slate-500 hover:text-slate-200 hover:bg-white/[0.06] cursor-pointer"
                          title="Copy email address"
                        >
                          {copiedKey === route.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <span
                          className={`text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full border ${dept.className}`}
                        >
                          {route.label}
                        </span>
                        <span
                          className={`text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full border ${
                            route.priority === 'urgent'
                              ? 'bg-red-500/15 border-red-500/35 text-red-300'
                              : route.priority === 'high'
                              ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                              : 'bg-white/[0.04] border-white/10 text-slate-400'
                          }`}
                        >
                          {route.priority}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Inbox className="w-3 h-3 text-sky-400" />
                          Inbox Queue: {route.label}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Tag className="w-3 h-3 text-slate-500" />
                          {route.defaultTags.join(', ')}
                        </span>
                        {route.forwardToEmail && (
                          <span className="font-mono-num text-slate-500">
                            Backup → {route.forwardToEmail}
                          </span>
                        )}
                        <span className="font-mono-num text-slate-500">
                          {route.receivedCount} routed
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <div className="inline-flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                        <select
                          value={route.autoAssignTo || ''}
                          onChange={(e) => {
                            dataService.updateInboundEmailRoute(route.id, {
                              autoAssignTo: e.target.value || undefined,
                            });
                            pushToast({
                              title: `Updated assignee for ${route.address}`,
                            });
                          }}
                          className="os-input rounded-lg px-2 py-1 text-[11px] cursor-pointer"
                        >
                          <option value="">Unassigned</option>
                          {assignees.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setTestRoute(route);
                          setTestSubject(`${route.label} question`);
                        }}
                        className="pd-btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Send className="w-3 h-3 text-sky-400" />
                        Route Message
                      </button>

                      <ToggleSwitch
                        checked={route.enabled}
                        onChange={(checked) =>
                          dataService.updateInboundEmailRoute(route.id, {
                            enabled: checked,
                          })
                        }
                        label={`Toggle route ${route.address}`}
                        accent="emerald"
                      />

                      {isConfirming ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              dataService.deleteInboundEmailRoute(route.id);
                              setDeleteConfirmId(null);
                              pushToast({
                                title: `Removed ${route.address}`,
                              });
                            }}
                            className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-[10px] font-semibold text-white cursor-pointer"
                          >
                            Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-2 py-1 rounded-lg bg-[#161B22] border border-white/10 text-[10px] text-slate-300 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(route.id)}
                          aria-label={`Delete ${route.address}`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Webhook & Free Forwarding Setup */}
      <div className="os-panel p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold tracking-[-0.02em] text-slate-100 flex items-center gap-2">
              <Webhook className="w-4 h-4 text-emerald-400" />
              Connect Real Inbound Mail
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Connect any free forwarding provider (Cloudflare Email Routing, ImprovMX, or Zoho Mail) so real emails sent to your list arrive in the app Inbox.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-4 space-y-2">
            <p className="font-semibold text-slate-100">
              Option A — Free Forwarding → Gmail Sync (Easiest)
            </p>
            <ol className="list-decimal list-inside space-y-1 text-slate-400 text-[11px] leading-relaxed">
              <li>
                Forward <span className="font-mono-num text-slate-200">support@{SITE_DOMAIN}</span> &amp; <span className="font-mono-num text-slate-200">sales@{SITE_DOMAIN}</span> to your Gmail via Cloudflare Email Routing, ImprovMX, or Zoho.
              </li>
              <li>Connect your Gmail in the Google Workspace &amp; OAuth tab.</li>
              <li>
                Click <strong className="text-slate-200">Sync from Gmail</strong> here or <strong className="text-slate-200">Sync Email</strong> inside the Inbox to pull every routed message into Pocket Desk.
              </li>
            </ol>
          </div>

          <div className="rounded-xl bg-[#090B10] border border-white/[0.07] p-4 space-y-2.5">
            <p className="font-semibold text-slate-100">
              Option B — Direct Inbound Webhook URL
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 min-w-0 truncate rounded-lg bg-[#06070A] border border-white/[0.08] px-3 py-2 text-[11px] font-mono-num text-emerald-400">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={() =>
                  handleCopy(webhookUrl, 'webhook', 'Webhook URL copied')
                }
                className="pd-btn-secondary px-2.5 py-2 rounded-lg text-[11px] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copiedKey === 'webhook' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Accepts JSON &amp; form-data from Cloudflare Email Workers, SendGrid, Mailgun, Postmark, Resend, Zapier, or Make. Optional secret env var: <span className="font-mono-num text-slate-300">INBOUND_EMAIL_WEBHOOK_SECRET</span>.
            </p>
          </div>
        </div>

        {/* Monospace Code Well for Cloudflare Email Worker */}
        <div className="rounded-xl bg-[#090B10] border border-white/[0.08] overflow-hidden">
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[#06070A] border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400/80" />
              <p className="text-[11px] font-mono-num font-medium text-slate-300">
                cloudflare-email-worker.js
              </p>
              <span className="text-[10px] text-slate-500 hidden sm:inline">
                Optional Push Routing
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  cloudflareSnippet,
                  'cf_worker',
                  'Cloudflare Worker snippet copied'
                )
              }
              className="pd-btn-secondary px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedKey === 'cf_worker' ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span className="text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Copy Snippet
                </>
              )}
            </button>
          </div>
          <pre className="p-4 text-[11px] font-mono-num text-slate-300 overflow-x-auto leading-relaxed">
            {cloudflareSnippet}
          </pre>
        </div>
      </div>

      {/* Route Message Modal (verify routing into Inbox with real user-entered text) */}
      {testRoute && (
        <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSendTestInbound}
            className="w-full max-w-md rounded-2xl hq-glass-popover p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="font-display text-sm font-bold tracking-[-0.02em] text-slate-100">
                  Log Inbound Email to {testRoute.label}
                </p>
                <p className="text-[11px] font-mono-num text-sky-400">
                  To: {testRoute.address}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTestRoute(null)}
                className="text-slate-500 hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <input
                type="email"
                required
                value={testFrom}
                onChange={(e) => setTestFrom(e.target.value)}
                placeholder="Sender email (e.g. customer@domain.com)"
                className="os-input w-full px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
                placeholder="Sender name (optional)"
                className="os-input w-full px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={testSubject}
                onChange={(e) => setTestSubject(e.target.value)}
                placeholder="Subject line"
                className="os-input w-full px-3 py-2 text-xs"
              />
              <textarea
                rows={3}
                required
                value={testBody}
                onChange={(e) => setTestBody(e.target.value)}
                placeholder="Email message body..."
                className="os-input w-full px-3 py-2 text-xs resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setTestRoute(null)}
                className="pd-btn-secondary px-3 py-1.5 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="os-btn-primary px-4 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Route to Inbox
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
