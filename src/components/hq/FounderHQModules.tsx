'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Layers,
  Sparkles,
  FlaskConical,
  DollarSign,
  Plus,
  Trash2,
  Copy,
  Check,
  Rocket,
  Sliders,
  Megaphone,
  Share2,
  Send,
  CreditCard,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import { buildAppUrl } from '@/lib/domains';
import {
  SocialMediaManager,
  SocialPrefillDraft,
} from '@/components/hq/SocialMediaManager';
import { EmptyState, Tabs, ToggleSwitch } from '@/components/ui';
import {
  CampaignChannel,
  CaseStudyResult,
  PaymentProviderType,
  PlanTier,
  Tenant,
} from '@/types/pocketdesk';

export function SnapshotsManager({
  onOpenCustomValues,
}: {
  onOpenCustomValues: (tenantId: string) => void;
}) {
  const { db, pushToast } = usePocketDesk();
  const clientTenants = useMemo(
    () => db.tenants.filter((t) => t.id !== 'hq'),
    [db.tenants]
  );

  const [deployTargetBySnap, setDeployTargetBySnap] = useState<
    Record<string, string>
  >({});
  const [newSnapName, setNewSnapName] = useState('');
  const [newSnapSourceTenant, setNewSnapSourceTenant] = useState(
    clientTenants[0]?.id || ''
  );

  function handleSaveNewSnapshot(e: React.FormEvent) {
    e.preventDefault();
    if (!newSnapName.trim()) return;
    const source =
      clientTenants.find((t) => t.id === newSnapSourceTenant) ?? clientTenants[0];
    if (!source) return;
    dataService.saveSnapshot({
      name: newSnapName.trim(),
      vertical: source.vertical,
      description: `Cloned blueprint from ${source.name} (${source.city}).`,
      brandTone: source.brandTone,
      missedCallScript: source.missedCallScript,
      services: source.services,
      automationDefaults: {
        missed_call_textback: true,
        quote_followup_48h: true,
        appointment_reminder_2h: true,
        auto_review_request: true,
      },
    });
    setNewSnapName('');
    pushToast({ title: 'Snapshot blueprint saved!' });
  }

  function handleBentoMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (
      typeof window !== 'undefined' &&
      !window.matchMedia('(pointer: fine)').matches
    ) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  }

  return (
    <div className="space-y-6">
      <div className="os-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
            <Layers className="w-5 h-5 text-sky-400" />
            Industry Snapshots & Custom Values
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Save complete service menus, scripts, and booking defaults — deploy into any sub-account in 1 click.
          </p>
        </div>

        <form onSubmit={handleSaveNewSnapshot} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={newSnapName}
            onChange={(e) => setNewSnapName(e.target.value)}
            placeholder="New Snapshot name..."
            className="os-input px-3 py-2 text-xs"
          />
          <select
            value={newSnapSourceTenant}
            onChange={(e) => setNewSnapSourceTenant(e.target.value)}
            aria-label="Clone from sub-account"
            disabled={clientTenants.length === 0}
            className="os-input px-3 py-2 text-xs disabled:opacity-50"
          >
            {clientTenants.length === 0 ? (
              <option value="">No sub-accounts yet</option>
            ) : (
              clientTenants.map((t) => (
                <option key={t.id} value={t.id}>
                  From: {t.name}
                </option>
              ))
            )}
          </select>
          <button
            type="submit"
            disabled={clientTenants.length === 0}
            className="os-btn-primary px-3.5 py-2 rounded-xl disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Save Snapshot
          </button>
        </form>
      </div>

      {/* 2x2 Bento Grid with Cursor-Tracking Specular Hover */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {db.snapshots.map((snap) => {
          const targetId =
            deployTargetBySnap[snap.id] || clientTenants[0]?.id || '';
          return (
            <div
              key={snap.id}
              onMouseMove={handleBentoMouseMove}
              className="group relative overflow-hidden os-panel p-5 flex flex-col justify-between gap-4 transition-colors duration-150 hover:border-white/[0.14]"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                style={{
                  background:
                    'radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(56, 189, 248, 0.11), transparent 65%)',
                }}
              />
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono-num uppercase px-2.5 py-0.5 rounded-full bg-sky-500/10 border border-sky-400/25 text-sky-300">
                    {snap.vertical}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    Deployed {snap.deployedCount}x
                  </span>
                </div>
                <h3 className="font-display text-base font-bold tracking-[-0.02em] text-slate-50 mt-2">
                  {snap.name}
                </h3>
                <p className="text-xs text-slate-400 mt-1">{snap.description}</p>
                <div className="mt-3 rounded-xl bg-[#090B10] border border-white/[0.07] p-3 text-[11px] text-slate-300 leading-relaxed">
                  <span className="text-sky-400 font-medium">
                    Missed-Call Script:{' '}
                  </span>
                  {snap.missedCallScript}
                </div>
              </div>

              <div className="relative z-10 flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.06]">
                <select
                  value={targetId}
                  onChange={(e) =>
                    setDeployTargetBySnap((prev) => ({
                      ...prev,
                      [snap.id]: e.target.value,
                    }))
                  }
                  aria-label="Select target sub-account"
                  className="os-input flex-1 px-2.5 py-2 text-xs"
                >
                  {clientTenants.length === 0 ? (
                    <option value="">No sub-accounts yet</option>
                  ) : (
                    clientTenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="button"
                  disabled={!targetId}
                  onClick={() => {
                    dataService.deploySnapshotToTenant(snap.id, targetId);
                    const targetName =
                      clientTenants.find((t) => t.id === targetId)?.name ||
                      targetId;
                    pushToast({
                      title: `Deployed ${snap.name}`,
                      description: `Updated services & scripts in ${targetName}.`,
                    });
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  1-Click Deploy
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Custom Values Quick Table */}
      <div className="os-panel p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display text-base font-bold tracking-[-0.02em] text-slate-100">
              Sub-Account Custom Values
            </h3>
            <p className="text-xs text-slate-400">
              Auto-populates {'{{business_name}}'}, {'{{owner_first_name}}'},{' '}
              {'{{phone}}'}, {'{{review_link}}'}, and {'{{booking_url}}'} across every script.
            </p>
          </div>
        </div>
        {clientTenants.length === 0 ? (
          <EmptyState
            icon={<Sliders className="w-5 h-5" />}
            title="No sub-accounts configured yet"
            description="Create a client sub-account to populate business custom values across SMS scripts and booking pages."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {clientTenants.map((t) => (
              <div
                key={t.id}
                className="rounded-xl bg-[#090B10] border border-white/[0.07] hover:border-white/[0.14] transition-colors p-3.5 space-y-2"
              >
                <p className="text-xs font-semibold text-slate-100 truncate">
                  {t.name}
                </p>
                <p className="font-mono-num text-[11px] text-slate-400 truncate">
                  Owner: {t.customValues.owner_first_name} · {t.customValues.phone}
                </p>
                <button
                  type="button"
                  onClick={() => onOpenCustomValues(t.id)}
                  className="pd-btn-secondary w-full py-1.5 rounded-lg text-[11px] font-medium inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Sliders className="w-3 h-3 text-sky-400" />
                  Edit Custom Values
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function MarketingHubModule() {
  const { db, pushToast } = usePocketDesk();
  const clientTenants = useMemo(
    () => db.tenants.filter((t) => t.id !== 'hq' && !t.isSandbox),
    [db.tenants]
  );

  const [activeTab, setActiveTab] = useState<
    'social' | 'campaigns' | 'case_studies'
  >('social');
  const [socialPrefill, setSocialPrefill] =
    useState<SocialPrefillDraft | null>(null);

  const [newName, setNewName] = useState('');
  const [newChannel, setNewChannel] = useState<CampaignChannel>('Cold Outreach');
  const [newSpend, setNewSpend] = useState('350');

  const [selectedTenantId, setSelectedTenantId] = useState(
    clientTenants[0]?.id || ''
  );
  const [caseStudy, setCaseStudy] = useState<CaseStudyResult | null>(null);
  const [generatingCase, setGeneratingCase] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const hqSocialCount = useMemo(
    () => db.socialPosts.filter((p) => p.tenantId === 'hq').length,
    [db.socialPosts]
  );

  const totals = useMemo(() => {
    const spend = db.hqCampaigns.reduce((s, c) => s + c.spend, 0);
    const closed = db.hqCampaigns.reduce((s, c) => s + c.clientsClosed, 0);
    const avgLtv =
      db.hqCampaigns.length > 0
        ? Math.round(
            db.hqCampaigns.reduce((s, c) => s + c.ltvPerClient, 0) /
              db.hqCampaigns.length
          )
        : 0;
    const cac = closed > 0 ? Math.round(spend / closed) : 0;
    return { spend, closed, cac, avgLtv };
  }, [db.hqCampaigns]);

  function handleAddCampaign(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    dataService.addHQCampaign({
      name: newName.trim(),
      channel: newChannel,
      spend: Math.max(0, Number(newSpend) || 0),
      leads: 0,
      demosBooked: 0,
      clientsClosed: 0,
      ltvPerClient: 0,
      status: 'active',
    });
    setNewName('');
    pushToast({ title: 'Acquisition campaign added' });
  }

  async function handleGenerateCaseStudy() {
    const target =
      clientTenants.find((t) => t.id === selectedTenantId) ?? clientTenants[0];
    if (!target) return;
    setGeneratingCase(true);
    const res = await geminiService.generateCaseStudy(target);
    setCaseStudy(res);
    setGeneratingCase(false);
  }

  return (
    <div className="space-y-6">
      {/* Marketing Manager Header & Sub-Navigation */}
      <div className="os-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-sky-400" />
            Marketing Manager
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Plan, AI-draft, and schedule social media content, track acquisition CAC/LTV, and turn client results into case studies.
          </p>
        </div>

        <Tabs
          layoutId="hqMarketingTab"
          value={activeTab}
          onChange={setActiveTab}
          items={[
            {
              id: 'social' as const,
              label: 'Social Media',
              icon: Share2,
              badge: hqSocialCount,
            },
            {
              id: 'campaigns' as const,
              label: 'Campaigns & CAC',
              icon: Megaphone,
              badge: db.hqCampaigns.length,
            },
            {
              id: 'case_studies' as const,
              label: 'AI Case Studies',
              icon: Sparkles,
            },
          ]}
        />
      </div>

      {activeTab === 'social' && (
        <SocialMediaManager
          tenantId="hq"
          prefillDraft={socialPrefill}
          onClearPrefill={() => setSocialPrefill(null)}
        />
      )}

      {activeTab === 'campaigns' && (
        <div className="space-y-6">
          {/* CAC vs LTV Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="os-panel p-4">
              <p className="text-[11px] font-mono-num uppercase text-slate-400">
                Total Spend
              </p>
              <p className="font-mono-num text-2xl font-bold text-slate-100 mt-1">
                ${totals.spend.toLocaleString()}
              </p>
            </div>
            <div className="os-panel p-4">
              <p className="text-[11px] font-mono-num uppercase text-slate-400">
                Clients Closed
              </p>
              <p className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
                {totals.closed}
              </p>
            </div>
            <div className="os-panel p-4">
              <p className="text-[11px] font-mono-num uppercase text-slate-400">
                Blended CAC
              </p>
              <p className="font-mono-num text-2xl font-bold text-amber-400 mt-1">
                ${totals.cac}
              </p>
            </div>
            <div className="os-panel border-emerald-500/25 p-4">
              <p className="text-[11px] font-mono-num uppercase text-emerald-400/90">
                Avg. Client LTV (LTV:CAC)
              </p>
              <p className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
                ${totals.avgLtv.toLocaleString()} (
                {totals.cac > 0 ? Math.round(totals.avgLtv / totals.cac) : 0}x)
              </p>
            </div>
          </div>

          {/* Acquisition Campaigns Table */}
          <div className="os-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-sky-400" />
                Acquisition Channels & Campaigns
              </h3>
              <form onSubmit={handleAddCampaign} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="New campaign name..."
                  className="os-input px-3 py-1.5 text-xs"
                />
                <select
                  value={newChannel}
                  onChange={(e) => setNewChannel(e.target.value as CampaignChannel)}
                  className="os-input px-2.5 py-1.5 text-xs"
                >
                  <option value="Cold Outreach">Cold Outreach</option>
                  <option value="Short-Form Video">Short-Form Video</option>
                  <option value="Local Partnerships">Local Partnerships</option>
                  <option value="Paid Ads">Paid Ads</option>
                  <option value="Referrals">Referrals</option>
                </select>
                <input
                  type="number"
                  value={newSpend}
                  onChange={(e) => setNewSpend(e.target.value)}
                  placeholder="Spend $"
                  className="os-input w-24 px-2.5 py-1.5 font-mono-num text-xs"
                />
                <button
                  type="submit"
                  className="os-btn-primary px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  + Add
                </button>
              </form>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] text-slate-400 font-mono-num text-[11px]">
                    <th className="py-2.5 pr-4">Campaign</th>
                    <th className="py-2.5 pr-4">Channel</th>
                    <th className="py-2.5 pr-4">Spend</th>
                    <th className="py-2.5 pr-4">Leads</th>
                    <th className="py-2.5 pr-4">Demos</th>
                    <th className="py-2.5 pr-4">Closed</th>
                    <th className="py-2.5 pr-4">CAC</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {db.hqCampaigns.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-400">
                        No campaigns logged yet. Add an acquisition campaign above to track Spend, CAC, and LTV.
                      </td>
                    </tr>
                  ) : (
                    db.hqCampaigns.map((c) => {
                      const cac =
                        c.clientsClosed > 0
                          ? Math.round(c.spend / c.clientsClosed)
                          : c.spend;
                      return (
                        <tr key={c.id} className="hover:bg-white/[0.02]">
                          <td className="py-3 pr-4 font-medium text-slate-100">
                            {c.name}
                          </td>
                          <td className="py-3 pr-4 text-slate-400">{c.channel}</td>
                          <td className="py-3 pr-4 font-mono-num text-slate-200">
                            ${c.spend}
                          </td>
                          <td className="py-3 pr-4 font-mono-num text-slate-300">
                            {c.leads}
                          </td>
                          <td className="py-3 pr-4 font-mono-num text-slate-300">
                            {c.demosBooked}
                          </td>
                          <td className="py-3 pr-4 font-mono-num text-emerald-400 font-semibold">
                            {c.clientsClosed}
                          </td>
                          <td className="py-3 pr-4 font-mono-num text-amber-400">
                            ${cac}
                          </td>
                          <td className="py-3 text-right space-x-2">
                            <button
                              type="button"
                              onClick={() =>
                                dataService.updateHQCampaign(c.id, {
                                  clientsClosed: c.clientsClosed + 1,
                                })
                              }
                              className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-[11px] hover:bg-emerald-500/25 cursor-pointer"
                            >
                              +1 Close
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                dataService.deleteHQCampaign(c.id);
                                pushToast({ title: 'Campaign removed' });
                              }}
                              aria-label="Delete campaign"
                              className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'case_studies' && (
        <div
          className={`os-panel p-5 space-y-4 ${
            generatingCase ? 'hq-ai-breathing' : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-400" />
                AI Proof-to-Marketing Generator
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Turn any client’s real rescued revenue into an anonymized social post, outreach hook, and ad angle.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedTenantId}
                onChange={(e) => setSelectedTenantId(e.target.value)}
                aria-label="Select client for case study"
                disabled={clientTenants.length === 0}
                className="os-input px-3 py-2 text-xs disabled:opacity-50"
              >
                {clientTenants.length === 0 ? (
                  <option value="">No client sub-accounts yet</option>
                ) : (
                  clientTenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} (${t.stats.monthlyGainedRevenue.toLocaleString()} rescued)
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                onClick={handleGenerateCaseStudy}
                disabled={generatingCase || clientTenants.length === 0}
                className="os-btn-primary px-4 py-2 rounded-xl disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {generatingCase ? 'Generating...' : 'Turn Results into Case Study'}
              </button>
            </div>
          </div>

          {generatingCase ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-32 rounded-xl skeleton-shimmer" />
              ))}
            </div>
          ) : (
            caseStudy && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {(
                  [
                    { key: 'socialPost', label: 'Anonymized Social Post', text: caseStudy.socialPost },
                    { key: 'outreachHook', label: 'Cold Outreach Hook', text: caseStudy.outreachHook },
                    { key: 'adAngle', label: 'Paid Ad Angle', text: caseStudy.adAngle },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="rounded-xl bg-[#090B10] border border-white/[0.07] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <p className="text-[11px] font-mono-num uppercase text-sky-400 mb-1.5">
                        {item.label}
                      </p>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {item.text}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(item.text);
                          setCopiedKey(item.key);
                          pushToast({ title: `${item.label} copied` });
                          window.setTimeout(() => setCopiedKey(null), 1500);
                        }}
                        className="pd-btn-secondary px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedKey === item.key ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        Copy
                      </button>
                      {item.key === 'socialPost' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSocialPrefill({
                              title: 'Client Proof Case Study',
                              caption: item.text,
                              topic: 'Anonymized client ROI proof',
                            });
                            setActiveTab('social');
                          }}
                          className="os-btn-primary px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          Send to Social Composer
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

export function FeatureLabManager() {
  const router = useRouter();
  const { db, pushToast } = usePocketDesk();
  const [audienceFilter, setAudienceFilter] = useState<'all' | 'agency' | 'client'>('all');
  const [stageFilter, setStageFilter] = useState<'all' | 'GA' | 'Beta' | 'Lab'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewFlag, setShowNewFlag] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newStage, setNewStage] = useState<'GA' | 'Beta' | 'Lab'>('Lab');
  const [newAudience, setNewAudience] = useState<'agency' | 'client' | 'both'>('agency');
  const [newCategory, setNewCategory] = useState('Agency Experiment');
  const [newNotes, setNewNotes] = useState('');

  const clientTenants = useMemo(
    () => db.tenants.filter((t) => t.id !== 'hq'),
    [db.tenants]
  );
  const sandboxTenant = useMemo(
    () => clientTenants.find((t) => t.planTier === 'sandbox' || t.isSandbox),
    [clientTenants]
  );

  const filteredFlags = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.featureFlags.filter((f) => {
      const aud = f.audience || 'client';
      if (audienceFilter === 'agency' && aud === 'client') return false;
      if (audienceFilter === 'client' && aud === 'agency') return false;
      if (stageFilter !== 'all' && f.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.key.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        (f.category || '').toLowerCase().includes(q)
      );
    });
  }, [db.featureFlags, audienceFilter, stageFilter, searchQuery]);

  const agencyFlagCount = db.featureFlags.filter(
    (f) => f.audience === 'agency' || f.audience === 'both'
  ).length;
  const clientFlagCount = db.featureFlags.filter(
    (f) => !f.audience || f.audience === 'client' || f.audience === 'both'
  ).length;

  function handleCreateFlag(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const created = dataService.createCustomFeatureFlag({
      name: newName.trim(),
      description: newDesc.trim() || 'Custom Feature Lab flag.',
      stage: newStage,
      audience: newAudience,
      category: newCategory.trim() || 'Custom',
      releaseNotes: newNotes.trim() || undefined,
      globalEnabled: newAudience === 'agency',
    });
    setNewName('');
    setNewDesc('');
    setNewNotes('');
    setShowNewFlag(false);
    pushToast({
      title: `Created Feature Flag: ${created.name}`,
      description: `Key: ${created.key} · Audience: ${created.audience}`,
    });
  }

  return (
    <div className="space-y-5">
      <div className="os-panel p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-amber-400" />
            Agency Feature Labs &amp; Rollout Manager
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Toggle experimental features for Founder HQ and client sub-accounts, create custom flags, and inspect effective override precedence. Every change writes to Execution Logs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowNewFlag((v) => !v)}
            className="os-btn-primary px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Custom Flag
          </button>
          {sandboxTenant && (
            <button
              type="button"
              onClick={() => router.push(`/app/${sandboxTenant.slug}`)}
              className="px-3.5 py-2 rounded-xl bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/30 text-xs font-semibold text-amber-300 cursor-pointer transition-colors"
            >
              Open {sandboxTenant.name} →
            </button>
          )}
        </div>
      </div>

      {/* Create Custom Flag Panel */}
      {showNewFlag && (
        <form
          onSubmit={handleCreateFlag}
          className="os-panel p-5 border-sky-400/30 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-white">
              Create Custom Agency / Client Feature Flag
            </h3>
            <button
              type="button"
              onClick={() => setShowNewFlag(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Flag name (e.g. AI Call Summaries)"
              className="os-input px-3 py-2 text-xs sm:col-span-2"
            />
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="Category (e.g. Agency AI)"
              className="os-input px-3 py-2 text-xs"
            />
            <select
              value={newAudience}
              onChange={(e) =>
                setNewAudience(e.target.value as 'agency' | 'client' | 'both')
              }
              className="os-input px-3 py-2 text-xs"
            >
              <option value="agency">Agency HQ Only</option>
              <option value="client">Client Sub-Accounts</option>
              <option value="both">Both Agency &amp; Clients</option>
            </select>
            <select
              value={newStage}
              onChange={(e) =>
                setNewStage(e.target.value as 'GA' | 'Beta' | 'Lab')
              }
              className="os-input px-3 py-2 text-xs"
            >
              <option value="Lab">Lab (Experimental)</option>
              <option value="Beta">Beta</option>
              <option value="GA">GA (Production)</option>
            </select>
            <input
              type="text"
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Release notes (optional)"
              className="os-input px-3 py-2 text-xs"
            />
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Describe what this experiment unlocks..."
              className="os-input px-3 py-2 text-xs sm:col-span-3 resize-none"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Create Flag
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="os-panel p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${db.featureFlags.length})` },
              { id: 'agency', label: `Agency HQ (${agencyFlagCount})` },
              { id: 'client', label: `Clients (${clientFlagCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setAudienceFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer transition-colors ${
                audienceFilter === tab.id
                  ? 'bg-sky-500/15 border-sky-400/40 text-sky-200 font-semibold'
                  : 'bg-[#090B10] border-white/[0.07] text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
          <span className="text-slate-700 mx-1">|</span>
          {(['all', 'GA', 'Beta', 'Lab'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStageFilter(st)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-num border cursor-pointer ${
                stageFilter === st
                  ? 'bg-white/[0.12] border-white/25 text-white'
                  : 'bg-[#090B10] border-white/[0.06] text-slate-500 hover:text-slate-300'
              }`}
            >
              {st === 'all' ? 'All Stages' : st}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search flags or keys..."
          className="os-input px-3 py-1.5 text-xs w-52"
        />
      </div>

      <div className="space-y-3">
        {filteredFlags.map((flag) => {
          const isAgencyOnly = flag.audience === 'agency';
          const enabledClientCount = clientTenants.filter((t) =>
            dataService.isFeatureEnabled(t.id, flag.key)
          ).length;

          return (
            <div
              key={flag.key}
              className="os-panel p-4 sm:p-5 space-y-4 transition-colors hover:border-white/[0.12]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-sm sm:text-base font-bold tracking-[-0.02em] text-slate-50">
                      {flag.name}
                    </h3>
                    <span
                      className={`text-[10px] font-mono-num px-2 py-0.5 rounded-full border ${
                        flag.stage === 'GA'
                          ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-400'
                          : flag.stage === 'Beta'
                          ? 'bg-sky-500/12 border-sky-400/30 text-sky-300'
                          : 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                      }`}
                    >
                      {flag.stage} · {flag.tierLabel}
                    </span>
                    <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-slate-400">
                      {flag.audience === 'agency'
                        ? 'Agency HQ'
                        : flag.audience === 'both'
                        ? 'Agency + Clients'
                        : 'Clients'}
                    </span>
                    {!isAgencyOnly && clientTenants.length > 0 && (
                      <span className="text-[10px] font-mono-num px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
                        {enabledClientCount}/{clientTenants.length} active
                      </span>
                    )}
                    <code className="text-[10px] font-mono-num text-slate-500">
                      {flag.key}
                    </code>
                  </div>
                  <p className="text-xs text-slate-400">{flag.description}</p>
                  {flag.releaseNotes && (
                    <p className="text-[11px] text-sky-300/80">
                      Note: {flag.releaseNotes}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center gap-2.5 rounded-xl bg-[#090B10] border border-white/[0.07] px-3 py-1.5">
                    <span
                      className={`font-mono-num text-[11px] font-semibold ${
                        flag.globalEnabled ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {isAgencyOnly
                        ? flag.globalEnabled
                          ? 'HQ ON'
                          : 'HQ OFF'
                        : `Global ${flag.globalEnabled ? 'ON' : 'OFF'}`}
                    </span>
                    <ToggleSwitch
                      checked={flag.globalEnabled}
                      onChange={(next) => {
                        dataService.setGlobalFeatureFlag(flag.key, next);
                        pushToast({
                          title: `${flag.name}: ${next ? 'ON' : 'OFF'}`,
                        });
                      }}
                      label={`Toggle ${flag.name} globally`}
                      accent="emerald"
                    />
                  </div>
                  {flag.isCustom && (
                    <button
                      type="button"
                      title="Delete custom flag"
                      onClick={() => {
                        dataService.deleteCustomFeatureFlag(flag.key);
                        pushToast({ title: `Deleted ${flag.name}` });
                      }}
                      className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {!isAgencyOnly && (
                <>
                  {/* Tier Controls */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="text-slate-500 mr-1">Enabled Tiers:</span>
                    {(['wedge', 'full_os', 'sandbox'] as PlanTier[]).map((tier) => {
                      const enabled = flag.defaultTiers.includes(tier);
                      return (
                        <button
                          key={tier}
                          type="button"
                          onClick={() =>
                            dataService.setTierFeatureFlag(flag.key, tier, !enabled)
                          }
                          className={`px-2.5 py-1 rounded-full border font-mono-num cursor-pointer transition-colors ${
                            enabled
                              ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                              : 'bg-[#090B10] border-white/[0.08] text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          {tier === 'wedge'
                            ? 'Wedge ($199)'
                            : tier === 'full_os'
                            ? 'Full OS ($449)'
                            : 'Sandbox'}
                        </button>
                      );
                    })}
                  </div>

                  {/* Per-Sub-Account Overrides */}
                  <div className="pt-3 border-t border-white/[0.06]">
                    <p className="text-[11px] text-slate-500 mb-2">
                      Per Sub-Account Override (precedence: Override → Tier → Global):
                    </p>
                    {clientTenants.length === 0 ? (
                      <p className="text-[11px] text-slate-500">
                        No client sub-accounts created yet.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {clientTenants.map((t: Tenant) => {
                          const explicit = t.featureOverrides?.[flag.key];
                          const effective = dataService.isFeatureEnabled(t.id, flag.key);
                          return (
                            <div key={t.id} className="inline-flex items-center">
                              <button
                                type="button"
                                onClick={() => {
                                  dataService.setTenantFeatureOverride(
                                    t.id,
                                    flag.key,
                                    !effective
                                  );
                                  pushToast({
                                    title: `${flag.name} ${!effective ? 'unlocked' : 'disabled'} for ${t.name}`,
                                  });
                                }}
                                className={`px-2.5 py-1.5 ${
                                  typeof explicit === 'boolean' ? 'rounded-l-xl border-r-0' : 'rounded-xl'
                                } border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                  effective
                                    ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                                    : 'bg-[#090B10] border-white/[0.08] text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    effective ? 'bg-emerald-400' : 'bg-slate-600'
                                  }`}
                                />
                                {t.name}
                                {typeof explicit === 'boolean' && (
                                  <span className="text-[9px] font-mono-num uppercase opacity-75">
                                    ({explicit ? 'ovr' : 'off'})
                                  </span>
                                )}
                              </button>
                              {typeof explicit === 'boolean' && (
                                <button
                                  type="button"
                                  title="Reset override to tier default"
                                  onClick={() => {
                                    dataService.setTenantFeatureOverride(t.id, flag.key, null);
                                    pushToast({
                                      title: `Reset ${t.name} override to default`,
                                    });
                                  }}
                                  className="px-1.5 py-1.5 rounded-r-xl border border-white/[0.1] bg-[#090B10] text-[10px] text-slate-400 hover:text-white cursor-pointer"
                                >
                                  ↺
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const PAYMENT_PROVIDERS: {
  id: PaymentProviderType;
  label: string;
  placeholder: string;
  urlPlaceholder: string;
  defaultFeePct: number;
}[] = [
  {
    id: 'stripe',
    label: 'Stripe (Cards / Apple Pay / ACH)',
    placeholder: 'acct_... or pk_live_...',
    urlPlaceholder: 'https://buy.stripe.com/your-link',
    defaultFeePct: 2.9,
  },
  {
    id: 'square',
    label: 'Square Checkout',
    placeholder: 'Location ID or Merchant Email',
    urlPlaceholder: 'https://square.link/u/...',
    defaultFeePct: 2.6,
  },
  {
    id: 'paypal',
    label: 'PayPal / Venmo Business',
    placeholder: 'payments@youragency.com',
    urlPlaceholder: 'https://paypal.me/youragency',
    defaultFeePct: 2.9,
  },
  {
    id: 'interac_etransfer',
    label: 'Interac e-Transfer (0% Fee)',
    placeholder: 'billing@youragency.com (Autodeposit)',
    urlPlaceholder: '',
    defaultFeePct: 0,
  },
  {
    id: 'ach_wire',
    label: 'Direct Bank ACH / Wire',
    placeholder: 'Institution / Transit / Account #',
    urlPlaceholder: '',
    defaultFeePct: 0.5,
  },
  {
    id: 'custom_link',
    label: 'Custom Processor / Helcim / Authorize.net',
    placeholder: 'Processor Account ID or Name',
    urlPlaceholder: 'https://pay.yourdomain.com/invoice',
    defaultFeePct: 2.4,
  },
];

export function SaaSRebillingTracker() {
  const router = useRouter();
  const { db, pushToast } = usePocketDesk();
  const clients = useMemo(
    () => db.tenants.filter((t) => t.id !== 'hq'),
    [db.tenants]
  );
  const gateways = useMemo(
    () => dataService.getPaymentGateways(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.paymentGateways]
  );
  const charges = useMemo(
    () => dataService.getSaaSCharges(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.saasCharges]
  );
  const defaultGateway = useMemo(
    () =>
      gateways.find((g) => g.isDefault && g.status === 'connected') ||
      gateways.find((g) => g.status === 'connected') ||
      null,
    [gateways]
  );

  const addonFeeDefault = db.agencySettings.landingPageAddonFee ?? 99;
  const [showGatewayForm, setShowGatewayForm] = useState(false);
  const [gwProvider, setGwProvider] = useState<PaymentProviderType>('stripe');
  const [gwLabel, setGwLabel] = useState('');
  const [gwIdentifier, setGwIdentifier] = useState('');
  const [gwCheckoutUrl, setGwCheckoutUrl] = useState('');
  const [gwInstructions, setGwInstructions] = useState('');
  const [gwFeePct, setGwFeePct] = useState('2.9');
  const [gwRecurring, setGwRecurring] = useState(true);
  const [copiedChargeId, setCopiedChargeId] = useState<string | null>(null);

  const selectedProviderMeta =
    PAYMENT_PROVIDERS.find((p) => p.id === gwProvider) ?? PAYMENT_PROVIDERS[0];

  const totalMargin = useMemo(() => {
    return clients.reduce((sum, c) => {
      const cost = c.stats.smsUsageCost + c.stats.aiUsageCost;
      const effectivePlan = dataService.getEffectiveMonthlyFee(c);
      const rev = effectivePlan + c.stats.rebillingMarkup;
      return sum + (rev - cost);
    }, 0);
  }, [clients]);

  function handleConnectGateway(e: React.FormEvent) {
    e.preventDefault();
    if (!gwIdentifier.trim()) return;
    const created = dataService.addPaymentGateway({
      provider: gwProvider,
      label: gwLabel.trim() || selectedProviderMeta.label.split(' (')[0],
      accountIdentifier: gwIdentifier.trim(),
      checkoutBaseUrl: gwCheckoutUrl.trim() || undefined,
      instructions: gwInstructions.trim() || undefined,
      feePct: Math.max(0, Number(gwFeePct) || 0),
      supportsRecurring: gwRecurring,
    });
    setGwLabel('');
    setGwIdentifier('');
    setGwCheckoutUrl('');
    setGwInstructions('');
    setShowGatewayForm(false);
    pushToast({
      title: `Connected ${created.label}`,
      description: 'Ready to collect SaaS subscriptions and usage rebilling.',
    });
  }

  function handleSendClientPaymentLink(client: Tenant) {
    if (!defaultGateway) {
      setShowGatewayForm(true);
      pushToast({
        tone: 'warning',
        title: 'Connect a Payment Method First',
        description:
          'Add Stripe, Square, PayPal, Interac e-Transfer, or a custom checkout link below.',
      });
      return;
    }

    const totalMonthly =
      dataService.getEffectiveMonthlyFee(client) +
      client.stats.rebillingMarkup;
    const checkoutUrl = defaultGateway.checkoutBaseUrl
      ? `${defaultGateway.checkoutBaseUrl}${
          defaultGateway.checkoutBaseUrl.includes('?') ? '&' : '?'
        }client=${encodeURIComponent(client.slug)}&amount=${totalMonthly}`
      : buildAppUrl(`/app/${client.slug}/settings?invoice=${totalMonthly}`);

    const charge = dataService.createSaaSCharge({
      tenantId: client.id,
      tenantName: client.name,
      amount: totalMonthly,
      description: `${client.planTier.replace('_', ' ')} Plan${
        client.landingPageAddon
          ? ` + Website & Forms Add-On ($${
              client.landingPageFee ?? addonFeeDefault
            }/mo)`
          : ''
      }`,
      gatewayId: defaultGateway.id,
      gatewayLabel: defaultGateway.label,
      checkoutUrl,
    });

    navigator.clipboard?.writeText(checkoutUrl);
    pushToast({
      title: `Payment Link Generated ($${totalMonthly}/mo)`,
      description: `Copied ${defaultGateway.label} link for ${client.name} (logged to billing ledger).`,
    });
    setCopiedChargeId(charge.id);
    window.setTimeout(() => setCopiedChargeId(null), 1800);
  }

  return (
    <div className="space-y-5">
      {/* Header + Margin KPI + Website Add-On Default Pricing */}
      <div className="os-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-400" />
            SaaS Mode, Payment Gateways & Rebilling
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Connect your own payment methods, manage the Website & Forms Add-On fee, and track per-client gross margin.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-xl bg-[#090B10] border border-white/[0.08] px-3.5 py-2">
            <label className="block text-[10px] font-mono-num uppercase text-slate-400">
              Website & Forms Add-On ($/mo)
            </label>
            <input
              type="number"
              min={0}
              value={addonFeeDefault}
              onChange={(e) =>
                dataService.updateAgencySettings({
                  landingPageAddonFee: Math.max(0, Number(e.target.value) || 0),
                })
              }
              className="w-24 bg-transparent font-mono-num text-sm font-bold text-sky-400 focus:outline-none"
            />
          </div>
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-2 text-right">
            <p className="text-[10px] font-mono-num uppercase text-emerald-400/90">
              Projected Monthly Gross Margin
            </p>
            <p className="font-mono-num text-xl font-bold text-emerald-400">
              ${totalMargin.toFixed(0)}
            </p>
          </div>
        </div>
      </div>

      {/* Connected Payment Methods / Gateways */}
      <div className="os-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-sky-400" />
              Your Connected Forms of Payment
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Connect Stripe, Square, PayPal, Interac e-Transfer, Bank ACH/Wire, or your own processor checkout URLs to bill sub-accounts directly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowGatewayForm((v) => !v)}
            className="os-btn-primary px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {showGatewayForm ? (
              <>
                <X className="w-3.5 h-3.5" />
                Close
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" />
                Connect Payment Method
              </>
            )}
          </button>
        </div>

        {showGatewayForm && (
          <form
            onSubmit={handleConnectGateway}
            className="rounded-xl bg-[#090B10] border border-sky-400/25 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Payment Method / Processor
                </label>
                <select
                  value={gwProvider}
                  onChange={(e) => {
                    const next = e.target.value as PaymentProviderType;
                    setGwProvider(next);
                    const meta = PAYMENT_PROVIDERS.find((p) => p.id === next);
                    if (meta) setGwFeePct(String(meta.defaultFeePct));
                  }}
                  className="os-input w-full rounded-lg px-2.5 py-2 text-xs"
                >
                  {PAYMENT_PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  value={gwLabel}
                  onChange={(e) => setGwLabel(e.target.value)}
                  placeholder={selectedProviderMeta.label.split(' (')[0]}
                  className="os-input w-full rounded-lg px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Account ID / Email / Handle *
                </label>
                <input
                  type="text"
                  required
                  value={gwIdentifier}
                  onChange={(e) => setGwIdentifier(e.target.value)}
                  placeholder={selectedProviderMeta.placeholder}
                  className="os-input w-full rounded-lg px-2.5 py-2 font-mono-num text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div className="md:col-span-2">
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Checkout / Payment Link Base URL (Optional)
                </label>
                <input
                  type="url"
                  value={gwCheckoutUrl}
                  onChange={(e) => setGwCheckoutUrl(e.target.value)}
                  placeholder={
                    selectedProviderMeta.urlPlaceholder ||
                    'https://checkout.yourdomain.com/pay'
                  }
                  className="os-input w-full rounded-lg px-2.5 py-2 font-mono-num text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono-num uppercase text-slate-400 mb-1">
                  Processing Fee (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={gwFeePct}
                  onChange={(e) => setGwFeePct(e.target.value)}
                  className="os-input w-full rounded-lg px-2.5 py-2 font-mono-num text-xs"
                />
              </div>
              <div className="flex items-center gap-2.5 text-xs text-slate-200 pb-2">
                <ToggleSwitch
                  checked={gwRecurring}
                  onChange={setGwRecurring}
                  label="Supports Auto-Billing"
                  accent="sky"
                />
                <span>Supports Auto-Billing</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={gwInstructions}
                onChange={(e) => setGwInstructions(e.target.value)}
                placeholder="Optional invoice instructions (e.g. Autodeposit enabled — include business name in memo)"
                className="os-input flex-1 min-w-[240px] rounded-lg px-2.5 py-2 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
              >
                Save Payment Method
              </button>
            </div>
          </form>
        )}

        {gateways.length === 0 ? (
          <EmptyState
            icon={<CreditCard className="w-5 h-5" />}
            title="No payment gateways connected yet"
            description="Connect Stripe, Square, PayPal, Interac e-Transfer, or Bank ACH to issue SaaS checkout links directly."
            action={
              <button
                type="button"
                onClick={() => setShowGatewayForm(true)}
                className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Connect First Payment Method
              </button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {gateways.map((gw) => (
              <div
                key={gw.id}
                className={`rounded-xl border p-4 space-y-2.5 transition-colors ${
                  gw.isDefault
                    ? 'bg-[#090B10] border-sky-400/35 shadow-[inset_0_1px_0_rgba(56,189,248,0.12)]'
                    : 'bg-[#090B10] border-white/[0.07] hover:border-white/[0.14]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-bold text-slate-100">
                        {gw.label}
                      </p>
                      {gw.isDefault && (
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-[10px] font-mono-num text-sky-300">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono-num text-slate-400 mt-0.5 truncate max-w-[220px]">
                      {gw.accountIdentifier}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num border ${
                      gw.status === 'connected'
                        ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-400'
                        : 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                    }`}
                  >
                    {gw.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono-num text-slate-400">
                  <span>Fee: {gw.feePct}%</span>
                  <span>·</span>
                  <span>{gw.supportsRecurring ? 'Recurring' : 'One-Time / Manual'}</span>
                </div>

                {gw.instructions && (
                  <p className="text-[11px] text-slate-400 line-clamp-2">
                    {gw.instructions}
                  </p>
                )}

                <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {!gw.isDefault && (
                      <button
                        type="button"
                        onClick={() => {
                          dataService.setDefaultPaymentGateway(gw.id);
                          pushToast({ title: `${gw.label} set as default` });
                        }}
                        className="pd-btn-secondary px-2 py-1 rounded text-[10px] cursor-pointer"
                      >
                        Make Default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        dataService.updatePaymentGateway(gw.id, {
                          status:
                            gw.status === 'connected' ? 'paused' : 'connected',
                        })
                      }
                      className="pd-btn-secondary px-2 py-1 rounded text-[10px] cursor-pointer"
                    >
                      {gw.status === 'connected' ? 'Pause' : 'Resume'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      dataService.deletePaymentGateway(gw.id);
                      pushToast({ title: `Removed ${gw.label}` });
                    }}
                    aria-label={`Remove ${gw.label}`}
                    className="p-1 text-slate-500 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Per-Sub-Account Billing & Website Add-On Table */}
      <div className="os-panel p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/[0.06] text-slate-400 font-mono-num text-[11px]">
              <th className="py-2.5 pr-4">Sub-Account</th>
              <th className="py-2.5 pr-4">Base Plan</th>
              <th className="py-2.5 pr-4">Website Add-On</th>
              <th className="py-2.5 pr-4">SMS + AI Cost</th>
              <th className="py-2.5 pr-4">Rebill Markup</th>
              <th className="py-2.5 pr-4">Gross Margin</th>
              <th className="py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.05]">
            {clients.length === 0 ? (
              <tr>
                <td
                  colSpan={7}
                  className="py-8 text-center text-xs text-slate-400"
                >
                  No client sub-accounts provisioned yet. Create a sub-account to track plan MRR, website add-ons, and usage rebilling.
                </td>
              </tr>
            ) : (
              clients.map((c) => {
                const cost = c.stats.smsUsageCost + c.stats.aiUsageCost;
                const effectivePlan = dataService.getEffectiveMonthlyFee(c);
                const rev = effectivePlan + c.stats.rebillingMarkup;
                const margin = rev - cost;
                const marginPct = rev > 0 ? Math.round((margin / rev) * 100) : 0;
                const addonPrice = c.landingPageFee ?? addonFeeDefault;
                return (
                  <tr key={c.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 font-semibold text-slate-100">
                      {c.name}
                    </td>
                    <td className="py-3 pr-4 font-mono-num text-slate-200">
                      <span className="capitalize mr-1.5 text-slate-400">
                        {c.planTier.replace('_', ' ')}
                      </span>
                      ${c.monthlyFee}
                    </td>
                    <td className="py-3 pr-4">
                      {c.isSandbox ? (
                        <span className="text-[11px] text-slate-500">Sandbox</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            dataService.toggleTenantLandingPageAddon(
                              c.id,
                              !c.landingPageAddon,
                              addonFeeDefault
                            );
                            pushToast({
                              title: !c.landingPageAddon
                                ? `Website Add-On (+$${addonPrice}/mo) enabled`
                                : 'Website Add-On removed',
                            });
                          }}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono-num cursor-pointer transition-colors ${
                            c.landingPageAddon
                              ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                              : 'bg-[#090B10] border-white/[0.08] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {c.landingPageAddon
                            ? `✓ Active (+$${addonPrice}/mo)`
                            : `+ Add Website ($${addonFeeDefault})`}
                        </button>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-mono-num text-amber-400">
                      ${cost.toFixed(2)}
                    </td>
                    <td className="py-3 pr-4 font-mono-num text-emerald-300">
                      +${c.stats.rebillingMarkup}
                    </td>
                    <td className="py-3 pr-4 font-mono-num text-emerald-400 font-semibold">
                      ${margin.toFixed(2)} ({marginPct}%)
                    </td>
                    <td className="py-3 text-right space-x-1.5 whitespace-nowrap">
                      {!c.isSandbox && (
                        <button
                          type="button"
                          onClick={() => handleSendClientPaymentLink(c)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/30 text-[11px] text-emerald-300 cursor-pointer"
                        >
                          Bill Link
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => router.push(`/app/${c.slug}`)}
                        className="pd-btn-secondary px-2.5 py-1 rounded-lg text-[11px] cursor-pointer"
                      >
                        Enter
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Issued Payment Links / Billing Ledger */}
      {charges.length > 0 && (
        <div className="os-panel p-5 space-y-3">
          <h3 className="font-display text-sm font-bold tracking-[-0.02em] text-slate-100">
            Issued SaaS Rebilling Payment Links
          </h3>
          <div className="divide-y divide-white/[0.06]">
            {charges.map((chg) => (
              <div
                key={chg.id}
                className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-100">
                    {chg.tenantName} ·{' '}
                    <span className="font-mono-num text-emerald-400">
                      ${chg.amount.toFixed(2)}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {chg.description} · via {chg.gatewayLabel}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(chg.checkoutUrl);
                      setCopiedChargeId(chg.id);
                      pushToast({ title: 'Payment link copied' });
                      window.setTimeout(() => setCopiedChargeId(null), 1500);
                    }}
                    className="pd-btn-secondary px-2.5 py-1 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedChargeId === chg.id ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    Copy Link
                  </button>
                  <button
                    type="button"
                    onClick={() => dataService.toggleSaaSChargePaid(chg.id)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer ${
                      chg.status === 'paid'
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                    }`}
                  >
                    {chg.status === 'paid' ? 'Paid ✓' : 'Mark Paid'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
