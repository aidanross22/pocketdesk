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
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import {
  CampaignChannel,
  CaseStudyResult,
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
    clientTenants[0]?.id || 'apex-mobile-detailing'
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

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-50 flex items-center gap-2">
            <Layers className="w-5 h-5 text-violet-400" />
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
            className="bg-[#07080D] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
          />
          <select
            value={newSnapSourceTenant}
            onChange={(e) => setNewSnapSourceTenant(e.target.value)}
            aria-label="Clone from sub-account"
            className="bg-[#07080D] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-200"
          >
            {clientTenants.map((t) => (
              <option key={t.id} value={t.id}>
                From: {t.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Save Snapshot
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {db.snapshots.map((snap) => {
          const targetId =
            deployTargetBySnap[snap.id] ||
            clientTenants[0]?.id ||
            'pocket-desk-lab';
          return (
            <div
              key={snap.id}
              className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono-num uppercase px-2.5 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-300">
                    {snap.vertical}
                  </span>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    Deployed {snap.deployedCount}x
                  </span>
                </div>
                <h3 className="font-display text-base font-bold text-slate-50 mt-2">
                  {snap.name}
                </h3>
                <p className="text-xs text-slate-400 mt-1">{snap.description}</p>
                <div className="mt-3 rounded-xl bg-[#07080D]/80 border border-white/10 p-3 text-[11px] text-slate-300">
                  <span className="text-violet-300 font-medium">
                    Missed-Call Script:{' '}
                  </span>
                  {snap.missedCallScript}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                <select
                  value={targetId}
                  onChange={(e) =>
                    setDeployTargetBySnap((prev) => ({
                      ...prev,
                      [snap.id]: e.target.value,
                    }))
                  }
                  aria-label="Select target sub-account"
                  className="flex-1 bg-[#07080D] border border-white/10 rounded-xl px-2.5 py-2 text-xs text-slate-200"
                >
                  {clientTenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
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
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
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
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-100">
              Sub-Account Custom Values
            </h3>
            <p className="text-xs text-slate-400">
              Auto-populates {'{{business_name}}'}, {'{{owner_first_name}}'},{' '}
              {'{{phone}}'}, {'{{review_link}}'}, and {'{{booking_url}}'} across every script.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {clientTenants.map((t) => (
            <div
              key={t.id}
              className="rounded-xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2"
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
                className="w-full py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-violet-200 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Sliders className="w-3 h-3" />
                Edit Custom Values
              </button>
            </div>
          ))}
        </div>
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

  const [newName, setNewName] = useState('');
  const [newChannel, setNewChannel] = useState<CampaignChannel>('Cold Outreach');
  const [newSpend, setNewSpend] = useState('350');

  const [selectedTenantId, setSelectedTenantId] = useState(
    clientTenants[0]?.id || 'apex-mobile-detailing'
  );
  const [caseStudy, setCaseStudy] = useState<CaseStudyResult | null>(null);
  const [generatingCase, setGeneratingCase] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const totals = useMemo(() => {
    const spend = db.hqCampaigns.reduce((s, c) => s + c.spend, 0);
    const closed = db.hqCampaigns.reduce((s, c) => s + c.clientsClosed, 0);
    const avgLtv =
      db.hqCampaigns.length > 0
        ? Math.round(
            db.hqCampaigns.reduce((s, c) => s + c.ltvPerClient, 0) /
              db.hqCampaigns.length
          )
        : 4200;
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
      leads: 10,
      demosBooked: 3,
      clientsClosed: 1,
      ltvPerClient: 4200,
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
      {/* CAC vs LTV Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4">
          <p className="text-[11px] font-mono-num uppercase text-slate-400">
            Total Spend
          </p>
          <p className="font-mono-num text-2xl font-bold text-slate-100 mt-1">
            ${totals.spend.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4">
          <p className="text-[11px] font-mono-num uppercase text-slate-400">
            Clients Closed
          </p>
          <p className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
            {totals.closed}
          </p>
        </div>
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4">
          <p className="text-[11px] font-mono-num uppercase text-slate-400">
            Blended CAC
          </p>
          <p className="font-mono-num text-2xl font-bold text-amber-300 mt-1">
            ${totals.cac}
          </p>
        </div>
        <div className="rounded-2xl bg-[#11131D]/90 border border-emerald-500/30 p-4">
          <p className="text-[11px] font-mono-num uppercase text-emerald-300">
            Avg. Client LTV (LTV:CAC)
          </p>
          <p className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
            ${totals.avgLtv.toLocaleString()} (
            {totals.cac > 0 ? Math.round(totals.avgLtv / totals.cac) : 12}x)
          </p>
        </div>
      </div>

      {/* Acquisition Campaigns Table */}
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
            <Megaphone className="w-4 h-4 text-violet-400" />
            Acquisition Channels & Campaigns
          </h2>
          <form onSubmit={handleAddCampaign} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New campaign name..."
              className="bg-[#07080D] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-100"
            />
            <select
              value={newChannel}
              onChange={(e) => setNewChannel(e.target.value as CampaignChannel)}
              className="bg-[#07080D] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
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
              className="w-24 bg-[#07080D] border border-white/10 rounded-xl px-2.5 py-1.5 font-mono-num text-xs text-slate-100"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
            >
              + Add
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400 font-mono-num text-[11px]">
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
            <tbody className="divide-y divide-white/5">
              {db.hqCampaigns.map((c) => {
                const cac =
                  c.clientsClosed > 0 ? Math.round(c.spend / c.clientsClosed) : c.spend;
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
                    <td className="py-3 pr-4 font-mono-num text-amber-300">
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
                        className="px-2 py-1 rounded bg-emerald-500/15 text-emerald-300 text-[11px] hover:bg-emerald-500/25 cursor-pointer"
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
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI Proof-to-Marketing Generator */}
      <div className="rounded-2xl bg-gradient-to-br from-violet-950/35 to-[#11131D]/95 border border-violet-500/30 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-400" />
              AI Proof-to-Marketing Generator
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Turn any client’s real rescued revenue into an anonymized case study, outreach hook, and ad angle.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedTenantId}
              onChange={(e) => setSelectedTenantId(e.target.value)}
              aria-label="Select client for case study"
              className="bg-[#07080D] border border-white/15 rounded-xl px-3 py-2 text-xs text-slate-100"
            >
              {clientTenants.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} (${t.stats.monthlyGainedRevenue.toLocaleString()} rescued)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleGenerateCaseStudy}
              disabled={generatingCase}
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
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
                  className="rounded-xl bg-[#07080D]/80 border border-white/10 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <p className="text-[11px] font-mono-num uppercase text-violet-300 mb-1.5">
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {item.text}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(item.text);
                      setCopiedKey(item.key);
                      pushToast({ title: `${item.label} copied` });
                      window.setTimeout(() => setCopiedKey(null), 1500);
                    }}
                    className="self-start px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === item.key ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    Copy
                  </button>
                </div>
              ))}
            </div>
          )
        )}
      </div>
    </div>
  );
}

export function FeatureLabManager() {
  const router = useRouter();
  const { db, pushToast } = usePocketDesk();
  const clientTenants = useMemo(
    () => db.tenants.filter((t) => t.id !== 'hq'),
    [db.tenants]
  );

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-50 flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-amber-400" />
            Feature Lab & Rollout Manager
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Control modules globally, by plan tier, or per sub-account. Toggling ON unlocks that working tab immediately inside that sub-account.
          </p>
        </div>
        <button
          type="button"
          onClick={() => router.push('/app/pocket-desk-lab')}
          className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs font-semibold text-amber-200 cursor-pointer"
        >
          Open Sandbox Account →
        </button>
      </div>

      <div className="space-y-3">
        {db.featureFlags.map((flag) => (
          <div
            key={flag.key}
            className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-50">
                    {flag.name}
                  </h3>
                  <span
                    className={`text-[10px] font-mono-num px-2 py-0.5 rounded-full border ${
                      flag.stage === 'GA'
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                        : flag.stage === 'Beta'
                        ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                        : 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                    }`}
                  >
                    {flag.stage} · {flag.tierLabel}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">{flag.description}</p>
              </div>

              <button
                type="button"
                onClick={() => {
                  dataService.setGlobalFeatureFlag(flag.key, !flag.globalEnabled);
                  pushToast({
                    title: `${flag.name} Global: ${
                      !flag.globalEnabled ? 'ON' : 'OFF'
                    }`,
                  });
                }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  flag.globalEnabled
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                    : 'bg-white/[0.04] border-white/10 text-slate-400'
                }`}
              >
                Global: {flag.globalEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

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
                    className={`px-2.5 py-1 rounded-full border cursor-pointer ${
                      enabled
                        ? 'bg-violet-600/30 border-violet-400/50 text-violet-100'
                        : 'bg-white/[0.02] border-white/10 text-slate-500'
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
            <div className="pt-3 border-t border-white/10">
              <p className="text-[11px] text-slate-500 mb-2">
                Per Sub-Account Toggle:
              </p>
              <div className="flex flex-wrap gap-2">
                {clientTenants.map((t: Tenant) => {
                  const effective = dataService.isFeatureEnabled(t.id, flag.key);
                  return (
                    <button
                      key={t.id}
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
                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        effective
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                          : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          effective ? 'bg-emerald-400' : 'bg-slate-600'
                        }`}
                      />
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SaaSRebillingTracker() {
  const router = useRouter();
  const { db } = usePocketDesk();
  const clients = useMemo(
    () => db.tenants.filter((t) => t.id !== 'hq'),
    [db.tenants]
  );

  const totalMargin = useMemo(() => {
    return clients.reduce((sum, c) => {
      const cost = c.stats.smsUsageCost + c.stats.aiUsageCost;
      const rev = c.monthlyFee + c.stats.rebillingMarkup;
      return sum + (rev - cost);
    }, 0);
  }, [clients]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-50 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-emerald-400" />
            SaaS Mode & Usage Rebilling Tracker
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Track subscription tiers, wholesale Twilio SMS + Gemini AI costs, rebilling markup, and projected gross margin.
          </p>
        </div>
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-2 text-right">
          <p className="text-[10px] font-mono-num uppercase text-emerald-300">
            Projected Monthly Gross Margin
          </p>
          <p className="font-mono-num text-xl font-bold text-emerald-400">
            ${totalMargin.toFixed(0)}
          </p>
        </div>
      </div>

      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-5 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-slate-400 font-mono-num text-[11px]">
              <th className="py-2.5 pr-4">Sub-Account</th>
              <th className="py-2.5 pr-4">Plan Tier</th>
              <th className="py-2.5 pr-4">Plan MRR</th>
              <th className="py-2.5 pr-4">SMS + AI Cost</th>
              <th className="py-2.5 pr-4">Rebill Markup</th>
              <th className="py-2.5 pr-4">Gross Margin</th>
              <th className="py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {clients.map((c) => {
              const cost = c.stats.smsUsageCost + c.stats.aiUsageCost;
              const rev = c.monthlyFee + c.stats.rebillingMarkup;
              const margin = rev - cost;
              const marginPct = rev > 0 ? Math.round((margin / rev) * 100) : 0;
              return (
                <tr key={c.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-4 font-semibold text-slate-100">
                    {c.name}
                  </td>
                  <td className="py-3 pr-4">
                    <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] capitalize">
                      {c.planTier.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 pr-4 font-mono-num text-slate-200">
                    ${c.monthlyFee}
                  </td>
                  <td className="py-3 pr-4 font-mono-num text-amber-300">
                    ${cost.toFixed(2)}
                  </td>
                  <td className="py-3 pr-4 font-mono-num text-violet-300">
                    +${c.stats.rebillingMarkup}
                  </td>
                  <td className="py-3 pr-4 font-mono-num text-emerald-400 font-semibold">
                    ${margin.toFixed(2)} ({marginPct}%)
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => router.push(`/app/${c.slug}`)}
                      className="px-2.5 py-1 rounded-lg bg-violet-600/70 hover:bg-violet-500 text-[11px] text-white cursor-pointer"
                    >
                      Enter
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
