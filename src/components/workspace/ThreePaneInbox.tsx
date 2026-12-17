'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  Sparkles,
  Send,
  PhoneMissed,
  CalendarPlus,
  MessageSquare,
  Copy,
  Check,
  PanelRightClose,
  PanelRightOpen,
  Slash,
  ExternalLink,
  CheckCircle2,
  DollarSign,
  CreditCard,
  Kanban,
  List,
  Smartphone,
  ShieldAlert,
  Building2,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import {
  dataService,
  encodeMagicConfig,
  interpolateCustomValues,
} from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import {
  ClientConversationStatus,
  Conversation,
  HQProspectStage,
  Tenant,
  WorkspaceView,
  ZeroOnboardingConfig,
} from '@/types/pocketdesk';

interface ThreePaneInboxProps {
  tenant: Tenant;
  initialConversationId?: string;
  onNavigate: (view: WorkspaceView) => void;
  onOpenSnippetsDrawer: () => void;
}

export function ThreePaneInbox({
  tenant,
  initialConversationId,
  onNavigate,
  onOpenSnippetsDrawer,
}: ThreePaneInboxProps) {
  const router = useRouter();
  const { db, pushToast } = usePocketDesk();
  const isHQ = tenant.id === 'hq';

  const conversations = useMemo(
    () => dataService.getConversations(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  const [selectedOverride, setSelectedOverride] = useState<{
    baseInitial?: string;
    id: string;
  } | null>(null);
  const selectedId =
    selectedOverride && selectedOverride.baseInitial === initialConversationId
      ? selectedOverride.id
      : initialConversationId || conversations[0]?.id || '';

  const setSelectedId = (id: string) => {
    setSelectedOverride({ baseInitial: initialConversationId, id });
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [clientTab, setClientTab] = useState<'all' | ClientConversationStatus>('all');
  const [hqTab, setHqTab] = useState<'all' | HQProspectStage>('all');
  const [hqKanbanMode, setHqKanbanMode] = useState(false);

  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [composerText, setComposerText] = useState('');
  const [aiDrafting, setAiDrafting] = useState(false);
  const [showSnippetPicker, setShowSnippetPicker] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revenueDrafts, setRevenueDrafts] = useState<Record<string, string>>({});
  const [quickBookOpen, setQuickBookOpen] = useState(false);
  const [quickBookDate, setQuickBookDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });

  const activeConv = useMemo(
    () => conversations.find((c) => c.id === selectedId) || conversations[0],
    [conversations, selectedId]
  );

  const revenueInput = activeConv
    ? revenueDrafts[activeConv.id] ??
      String(activeConv.bookedRevenue ?? activeConv.estimatedValue ?? 290)
    : '290';

  const setRevenueInput = (val: string) => {
    if (!activeConv) return;
    setRevenueDrafts((prev) => ({ ...prev, [activeConv.id]: val }));
  };

  const messages = useMemo(
    () =>
      activeConv ? dataService.getMessages(tenant.id, activeConv.id) : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id, activeConv?.id]
  );

  const snippets = useMemo(
    () => dataService.getTextSnippets(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  const filteredConvs = useMemo(() => {
    return conversations.filter((c) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        c.contactName.toLowerCase().includes(q) ||
        c.requestedService.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q);
      if (!matchesQuery) return false;

      if (isHQ) {
        if (hqTab === 'all') return true;
        return c.prospectAudit?.stage === hqTab;
      }
      if (clientTab === 'all') return true;
      return c.status === clientTab;
    });
  }, [conversations, searchQuery, isHQ, hqTab, clientTab]);

  const quoteToCashEnabled = dataService.isFeatureEnabled(
    tenant.id,
    'quote_to_cash_text_to_pay'
  );

  function selectConversation(conv: Conversation) {
    setSelectedId(conv.id);
    dataService.markConversationRead(tenant.id, conv.id);
  }

  function handleSendOwnerMessage(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!activeConv || !composerText.trim()) return;
    const interpolated = interpolateCustomValues(
      composerText.trim(),
      tenant.customValues
    );
    dataService.sendMessage(tenant.id, activeConv.id, 'owner', interpolated);
    setComposerText('');
    setShowSnippetPicker(false);
  }

  async function handleAiDraft() {
    if (!activeConv) return;
    setAiDrafting(true);
    const draft = await geminiService.draftChatReply({
      tenant,
      conversation: activeConv,
      recentMessages: messages.map((m) => ({
        sender: m.sender,
        body: m.body,
      })),
    });
    setComposerText(draft);
    setAiDrafting(false);
  }

  function handleSimulateMissedCallInChat() {
    const created = dataService.simulateMissedCall(tenant.id, {
      inquiryText: isHQ
        ? 'Saw your missed call text — how fast can this go live for my shop?'
        : `Hi! Looking for ${tenant.services[0]?.name || 'an estimate'} this week — what openings do you have?`,
    });
    setSelectedId(created.id);
    pushToast({
      title: 'Missed Call Simulated & Rescued',
      description: `Auto-texted ${created.contactName} in 3.7s.`,
    });
  }

  function handleSimulateInboundReply() {
    if (!activeConv) return;
    const sampleReply = isHQ
      ? 'Can you send me that Magic Link again so I can show my partner?'
      : 'Sounds great — can we lock in tomorrow morning?';
    dataService.sendMessage(tenant.id, activeConv.id, 'inbound', sampleReply);
    dataService.addNotification(tenant.id, {
      category: 'reply',
      title: `New Reply from ${activeConv.contactName}`,
      body: sampleReply,
      targetView: 'inbox',
      targetId: activeConv.id,
    });
    if (activeConv.aiAutopilot) {
      window.setTimeout(() => {
        dataService.sendMessage(
          tenant.id,
          activeConv.id,
          'ai',
          isHQ
            ? `Sending your custom Magic Link right now — and here is our 15-min walkthrough calendar: ${tenant.customValues.booking_url}`
            : `We have an opening tomorrow morning! Tap here to lock your slot in 10 seconds: ${tenant.customValues.booking_url}`
        );
      }, 650);
    }
    pushToast({ title: `Simulated reply from ${activeConv.contactName}` });
  }

  function handleBookSlotQuick() {
    if (!activeConv) return;
    const slots = dataService.getAvailableSlotsForDate(tenant.id, quickBookDate);
    if (slots.length === 0) {
      pushToast({
        tone: 'warning',
        title: 'No open slots on that date',
        description: 'Pick another date or adjust Availability Rules.',
      });
      return;
    }
    const chosen = slots[0];
    const res = dataService.bookAppointment(tenant.id, {
      serviceId: tenant.services[0]?.id || 'svc-1',
      serviceName: activeConv.requestedService || tenant.services[0]?.name || 'Service',
      customerName: activeConv.contactName,
      customerPhone: activeConv.contactPhone,
      startsAt: chosen.startsAt,
      endsAt: chosen.endsAt,
      price: activeConv.estimatedValue || 290,
      conversationId: activeConv.id,
    });
    if (res.ok) {
      setQuickBookOpen(false);
      pushToast({
        title: `Booked ${activeConv.contactName} for ${chosen.label}`,
        description: 'Added to calendar, notifications, and chat stream.',
      });
    }
  }

  function handleCopyMagicLinkForProspect() {
    if (!activeConv?.prospectAudit) return;
    const audit = activeConv.prospectAudit;
    const cfg: ZeroOnboardingConfig = {
      businessName: audit.businessName,
      vertical: audit.vertical,
      city: audit.city,
      phone: activeConv.contactPhone,
      brandTone: 'Sharp, local service pro',
      topServices: [
        {
          name: `${audit.vertical.toUpperCase()} Signature Package`,
          priceRange: '$240 – $390',
          defaultPrice: 295,
          durationMins: 90,
        },
        {
          name: 'Priority Express Service',
          priceRange: '$145 – $220',
          defaultPrice: 180,
          durationMins: 60,
        },
      ],
      customMissedCallScript: `Hey! Sorry we missed your call at ${audit.businessName} (${audit.city}) — our crew is on a job. What can we quote for you today?`,
      sampleJobRequests: [
        {
          contactName: 'Local Homeowner',
          contactPhone: '+1 (403) 555-0811',
          service: 'Signature Package',
          estimatedValue: 295,
          inboundMessage: 'Hi! Looking for availability this Thursday morning.',
        },
      ],
    };
    const link = `${window.location.origin}/?config=${encodeMagicConfig(cfg)}`;
    navigator.clipboard?.writeText(link);
    setCopiedId('magic');
    pushToast({
      title: `Magic Link copied for ${audit.businessName}`,
      description: 'Paste in SMS or Loom to boot their pre-branded OS.',
    });
    window.setTimeout(() => setCopiedId(null), 1800);
  }

  const openSlotsPreview = useMemo(
    () => dataService.getAvailableSlotsForDate(tenant.id, quickBookDate).slice(0, 4),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id, quickBookDate]
  );

  // HQ Kanban view
  if (isHQ && hqKanbanMode) {
    const stages: { key: HQProspectStage; label: string }[] = [
      { key: 'needs_reply', label: 'Needs Reply' },
      { key: 'magic_link_sent', label: 'Magic Link Sent' },
      { key: 'demo_booked', label: 'Demo Booked' },
      { key: 'closed_won', label: 'Active Sub-Accounts' },
    ];
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-50">
              Founder Outreach Board
            </h2>
            <p className="text-xs text-slate-400">
              Click any prospect card to jump straight into their chat thread.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHqKanbanMode(false)}
            className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <List className="w-4 h-4" />
            3-Pane Chat View
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {stages.map((st) => {
            const items = conversations.filter(
              (c) => c.prospectAudit?.stage === st.key
            );
            return (
              <div
                key={st.key}
                className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-3.5 space-y-2.5 min-h-[360px]"
              >
                <div className="flex items-center justify-between pb-2 border-b border-white/10">
                  <span className="text-xs font-semibold text-slate-200">
                    {st.label}
                  </span>
                  <span className="font-mono-num text-[11px] px-2 py-0.5 rounded-full bg-white/5 text-slate-400">
                    {items.length}
                  </span>
                </div>
                {items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setHqKanbanMode(false);
                    }}
                    className="w-full text-left rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 p-3 transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-slate-100">
                      {item.contactName}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {item.prospectAudit?.city} · {item.prospectAudit?.vertical}
                    </p>
                    <p className="font-mono-num text-xs text-emerald-400 mt-2">
                      ${item.estimatedValue}/mo
                    </p>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-[#11131D]/90 backdrop-blur-xl border border-white/10 overflow-hidden flex flex-col lg:flex-row min-h-[520px] lg:h-[calc(100vh-8.75rem)]">
      {/* PANE 1 (Left ~300px): Work-State Queue */}
      <aside className="w-full lg:w-[300px] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col shrink-0 bg-[#0B0D14]/60">
        <div className="p-3.5 border-b border-white/10 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-semibold text-slate-100">
              {isHQ ? 'Outreach Inbox' : 'Job Requests & Chat'}
            </h2>
            {isHQ && (
              <button
                type="button"
                onClick={() => setHqKanbanMode(true)}
                className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Kanban className="w-3 h-3" />
                Board
              </button>
            )}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or service..."
              className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400/50"
            />
          </div>

          {/* Work-state filter tabs */}
          <div className="flex flex-wrap gap-1">
            {isHQ
              ? (
                  [
                    { id: 'all', label: 'All' },
                    { id: 'needs_reply', label: 'Needs Reply' },
                    { id: 'magic_link_sent', label: 'Magic Link' },
                    { id: 'demo_booked', label: 'Demo Booked' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setHqTab(tab.id)}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                      hqTab === tab.id
                        ? 'bg-violet-600/30 border-violet-400/50 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))
              : (
                  [
                    { id: 'all', label: 'All' },
                    { id: 'needs_owner', label: 'Needs Owner' },
                    { id: 'ai_handling', label: 'AI Handling' },
                    { id: 'estimate_sent', label: 'Sent Estimates' },
                    { id: 'booked', label: 'Booked Jobs' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setClientTab(tab.id)}
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                      clientTab === tab.id
                        ? 'bg-violet-600/30 border-violet-400/50 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
          </div>
        </div>

        {/* Queue Rows */}
        <div className="flex-1 overflow-y-auto divide-y divide-white/5 max-h-[260px] lg:max-h-none">
          {filteredConvs.length === 0 ? (
            <div className="p-6 text-center space-y-2">
              <p className="text-xs text-slate-400">No conversations match.</p>
              <button
                type="button"
                onClick={handleSimulateMissedCallInChat}
                className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs text-white font-medium cursor-pointer"
              >
                Simulate Missed Call
              </button>
            </div>
          ) : (
            filteredConvs.map((c) => {
              const selected = activeConv?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => selectConversation(c)}
                  className={`w-full text-left p-3.5 transition-colors cursor-pointer flex items-start gap-3 ${
                    selected
                      ? 'bg-violet-600/15 border-l-2 border-l-violet-400'
                      : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-violet-500/30 to-indigo-500/30 border border-white/15 flex items-center justify-center text-xs font-bold text-slate-100 shrink-0">
                    {c.contactName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-100 truncate">
                        {c.contactName}
                      </p>
                      <span className="font-mono-num text-[10px] text-slate-500 shrink-0">
                        {new Date(c.lastMessageAt).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {c.lastMessagePreview}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="text-[10px] font-mono-num px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-slate-300">
                        {c.channel}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full border ${
                          c.status === 'booked'
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                            : c.status === 'needs_owner'
                            ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                            : c.status === 'estimate_sent'
                            ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                            : 'bg-white/5 border-white/10 text-slate-300'
                        }`}
                      >
                        {c.status === 'booked'
                          ? 'Booked Job'
                          : c.status === 'needs_owner'
                          ? isHQ
                            ? 'Needs Reply'
                            : 'Needs Owner'
                          : c.status === 'estimate_sent'
                          ? isHQ
                            ? 'Magic Link Sent'
                            : 'Sent Estimate'
                          : 'AI Handling'}
                      </span>
                      {c.unreadCount > 0 && (
                        <span className="ml-auto w-2 h-2 rounded-full bg-violet-400" />
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* PANE 2 (Center): Live Conversation & Smart Composer */}
      <section className="flex-1 flex flex-col min-w-0 bg-[#07080D]/55">
        {activeConv ? (
          <>
            {/* Sticky Conversation Header */}
            <div className="px-4 py-3 border-b border-white/10 bg-[#11131D]/70 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-50 truncate">
                    {activeConv.contactName}
                  </h3>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    {activeConv.contactPhone}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  {activeConv.requestedService} · Est.{' '}
                  <span className="font-mono-num text-emerald-400">
                    ${activeConv.estimatedValue}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {/* Status selector */}
                <select
                  value={activeConv.status}
                  onChange={(e) =>
                    dataService.updateConversation(tenant.id, activeConv.id, {
                      status: e.target.value as ClientConversationStatus,
                    })
                  }
                  aria-label="Conversation status"
                  className="bg-[#07080D] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-slate-200 focus:outline-none"
                >
                  <option value="needs_owner">
                    {isHQ ? 'Needs Reply' : 'Needs Owner'}
                  </option>
                  <option value="ai_handling">AI Handling</option>
                  <option value="estimate_sent">
                    {isHQ ? 'Magic Link Sent' : 'Sent Estimate'}
                  </option>
                  <option value="booked">Booked Job</option>
                </select>

                {/* AI Auto-Pilot Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    dataService.updateConversation(tenant.id, activeConv.id, {
                      aiAutopilot: !activeConv.aiAutopilot,
                    });
                    pushToast({
                      title: !activeConv.aiAutopilot
                        ? 'AI Auto-Pilot enabled'
                        : 'AI Auto-Pilot paused',
                    });
                  }}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    activeConv.aiAutopilot
                      ? 'bg-violet-600/25 border-violet-400/40 text-violet-200'
                      : 'bg-white/[0.04] border-white/10 text-slate-400'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  AI Auto-Pilot {activeConv.aiAutopilot ? 'ON' : 'OFF'}
                </button>

                <button
                  type="button"
                  onClick={handleSimulateMissedCallInChat}
                  className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-[11px] font-medium text-red-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <PhoneMissed className="w-3 h-3" />
                  Sim Missed Call
                </button>

                <button
                  type="button"
                  onClick={handleSimulateInboundReply}
                  className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <MessageSquare className="w-3 h-3" />
                  Sim Reply
                </button>

                <button
                  type="button"
                  onClick={() => setQuickBookOpen((v) => !v)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-medium text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <CalendarPlus className="w-3 h-3" />
                  Book Slot
                </button>

                <button
                  type="button"
                  onClick={() => setInspectorOpen((v) => !v)}
                  aria-label="Toggle context inspector"
                  className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-slate-300 cursor-pointer"
                >
                  {inspectorOpen ? (
                    <PanelRightClose className="w-3.5 h-3.5" />
                  ) : (
                    <PanelRightOpen className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Quick Book Bar */}
            {quickBookOpen && (
              <div className="px-4 py-2.5 bg-emerald-950/30 border-b border-emerald-500/25 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-emerald-200">
                  <CalendarPlus className="w-4 h-4 text-emerald-400" />
                  <span>Book next open slot for {activeConv.contactName}:</span>
                  <input
                    type="date"
                    value={quickBookDate}
                    onChange={(e) => setQuickBookDate(e.target.value)}
                    className="bg-[#07080D] border border-white/15 rounded-lg px-2 py-1 text-xs text-slate-100"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {openSlotsPreview.slice(0, 3).map((slot) => (
                    <button
                      key={slot.startsAt}
                      type="button"
                      onClick={() => {
                        const res = dataService.bookAppointment(tenant.id, {
                          serviceId: tenant.services[0]?.id || 'svc-1',
                          serviceName: activeConv.requestedService,
                          customerName: activeConv.contactName,
                          customerPhone: activeConv.contactPhone,
                          startsAt: slot.startsAt,
                          endsAt: slot.endsAt,
                          price: activeConv.estimatedValue || 290,
                          conversationId: activeConv.id,
                        });
                        if (res.ok) {
                          setQuickBookOpen(false);
                          pushToast({
                            title: `Booked ${slot.label}`,
                            description: 'Confirmed on calendar & chat.',
                          });
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono-num text-[11px] font-semibold cursor-pointer"
                    >
                      {slot.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleBookSlotQuick}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white cursor-pointer"
                  >
                    Auto-Pick
                  </button>
                </div>
              </div>
            )}

            {/* Message Stream */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {messages.map((m) => {
                if (m.sender === 'system') {
                  const isMissed = m.systemType === 'missed_call';
                  const isSuccess =
                    m.systemType === 'appointment_confirmed' ||
                    m.systemType === 'job_booked';
                  return (
                    <div
                      key={m.id}
                      className={`mx-auto max-w-md rounded-xl px-3.5 py-2 border text-xs flex items-center gap-2 ${
                        isMissed
                          ? 'bg-red-500/10 border-red-500/30 text-red-200'
                          : isSuccess
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                      }`}
                    >
                      {isMissed ? (
                        <PhoneMissed className="w-3.5 h-3.5 shrink-0" />
                      ) : isSuccess ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <CreditCard className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="flex-1">{m.body}</span>
                      <span className="font-mono-num text-[10px] opacity-70">
                        {new Date(m.timestamp).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  );
                }

                const isInbound = m.sender === 'inbound';
                const isAI = m.sender === 'ai';

                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      isInbound ? 'items-start' : 'items-end'
                    }`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed border ${
                        isInbound
                          ? 'bg-white/[0.06] border-white/10 text-slate-100'
                          : isAI
                          ? 'bg-violet-600/20 border-violet-400/35 text-slate-50'
                          : 'bg-emerald-600/20 border-emerald-400/35 text-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <span
                          className={`text-[10px] font-semibold uppercase tracking-wider inline-flex items-center gap-1 ${
                            isInbound
                              ? 'text-slate-400'
                              : isAI
                              ? 'text-violet-300'
                              : 'text-emerald-300'
                          }`}
                        >
                          {isAI && <Sparkles className="w-2.5 h-2.5" />}
                          {isInbound
                            ? activeConv.contactName
                            : isAI
                            ? 'Pocket Desk AI'
                            : isHQ
                            ? 'Founder'
                            : 'Owner'}
                        </span>
                        <span className="font-mono-num text-[10px] text-slate-500">
                          {new Date(m.timestamp).toLocaleTimeString([], {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap">{m.body}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Smart Composer */}
            <div className="p-3.5 border-t border-white/10 bg-[#11131D]/80 relative">
              {showSnippetPicker && (
                <div className="absolute bottom-full left-3.5 right-3.5 mb-2 rounded-2xl bg-[#171A27] border border-white/15 p-3 shadow-2xl z-20 space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span>Quick Text Snippets</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowSnippetPicker(false);
                        onOpenSnippetsDrawer();
                      }}
                      className="text-violet-300 hover:underline cursor-pointer"
                    >
                      Manage Snippets →
                    </button>
                  </div>
                  {snippets.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setComposerText(
                          interpolateCustomValues(s.body, tenant.customValues)
                        );
                        setShowSnippetPicker(false);
                      }}
                      className="w-full text-left rounded-xl px-3 py-2 bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div>
                        <span className="font-mono-num text-[11px] text-violet-300 mr-2">
                          {s.shortcut}
                        </span>
                        <span className="text-xs font-medium text-slate-100">
                          {s.title}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={handleSendOwnerMessage} className="space-y-2.5">
                <textarea
                  rows={2}
                  value={composerText}
                  onChange={(e) => {
                    const val = e.target.value;
                    setComposerText(val);
                    if (val === '/') setShowSnippetPicker(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendOwnerMessage();
                    }
                  }}
                  placeholder='Reply to customer... (type "/" for Text Snippets)'
                  className="w-full bg-[#07080D]/80 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400/50 resize-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowSnippetPicker((v) => !v)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Slash className="w-3 h-3" />
                      Snippets
                    </button>
                    <button
                      type="button"
                      onClick={handleAiDraft}
                      disabled={aiDrafting}
                      className="px-2.5 py-1.5 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/40 text-[11px] font-medium text-violet-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      {aiDrafting ? 'Drafting...' : 'AI Draft'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setComposerText((prev) =>
                          `${prev ? prev + ' ' : ''}Grab an open time here: ${
                            tenant.customValues.booking_url
                          }`
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CalendarPlus className="w-3 h-3" />
                      Insert Booking Link
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {composerText.trim() && (
                      <>
                        <a
                          href={`sms:${activeConv.contactPhone.replace(
                            /[^+\d]/g,
                            ''
                          )}?&body=${encodeURIComponent(composerText)}`}
                          className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-200 inline-flex items-center gap-1"
                        >
                          <Smartphone className="w-3 h-3" />
                          Send via SMS
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(composerText);
                            setCopiedId('draft');
                            pushToast({ title: 'Message copied' });
                            window.setTimeout(() => setCopiedId(null), 1500);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === 'draft' ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          Copy
                        </button>
                      </>
                    )}
                    <button
                      type="submit"
                      disabled={!composerText.trim()}
                      className="px-3.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      Send
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-center">
            <div>
              <p className="text-sm text-slate-400">No conversation selected.</p>
              <button
                type="button"
                onClick={handleSimulateMissedCallInChat}
                className="mt-3 px-4 py-2 rounded-xl bg-violet-600 text-xs font-semibold text-white cursor-pointer"
              >
                Simulate Missed Call
              </button>
            </div>
          </div>
        )}
      </section>

      {/* PANE 3 (Right ~320px, collapsible): Context & Action Inspector */}
      {inspectorOpen && activeConv && (
        <aside className="w-full lg:w-[320px] border-t lg:border-t-0 lg:border-l border-white/10 bg-[#0B0D14]/70 p-4 space-y-4 overflow-y-auto shrink-0">
          {isHQ && activeConv.prospectAudit ? (
            <>
              <div>
                <p className="text-[10px] font-mono-num uppercase tracking-wider text-violet-300">
                  Founder Prospect Inspector
                </p>
                <h4 className="font-display text-base font-bold text-slate-100 mt-1">
                  {activeConv.prospectAudit.businessName}
                </h4>
                <p className="text-xs text-slate-400">
                  {activeConv.prospectAudit.city} ·{' '}
                  <span className="capitalize">
                    {activeConv.prospectAudit.vertical}
                  </span>
                </p>
              </div>

              {/* Prospect Stage Selector */}
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Outreach Stage
                </label>
                <select
                  value={activeConv.prospectAudit.stage}
                  onChange={(e) =>
                    dataService.updateConversation(tenant.id, activeConv.id, {
                      prospectAudit: {
                        ...activeConv.prospectAudit!,
                        stage: e.target.value as HQProspectStage,
                      },
                    })
                  }
                  className="w-full bg-[#07080D] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-100"
                >
                  <option value="needs_reply">Needs Reply</option>
                  <option value="magic_link_sent">Magic Link Sent</option>
                  <option value="demo_booked">Demo Booked</option>
                  <option value="closed_won">Active Sub-Account</option>
                </select>
              </div>

              {/* Instant Prospect Audit Scorecard */}
              <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2.5">
                <p className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                  Instant Prospect Audit
                </p>
                <div className="grid grid-cols-2 gap-2 font-mono-num text-xs">
                  <div className="rounded-lg bg-[#07080D] p-2">
                    <p className="text-[10px] text-slate-400">Google Reviews</p>
                    <p className="text-slate-100 font-bold">
                      {activeConv.prospectAudit.googleReviewsCount} ({activeConv.prospectAudit.googleRating}★)
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#07080D] p-2">
                    <p className="text-[10px] text-slate-400">Est. Missed/Wk</p>
                    <p className="text-red-400 font-bold">
                      ~{activeConv.prospectAudit.estimatedMissedCallsPerWeek} calls
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  • {activeConv.prospectAudit.responseGapSummary}
                </p>
                <p className="text-[11px] text-slate-400">
                  • {activeConv.prospectAudit.reviewGapSummary}
                </p>
              </div>

              {/* Zero-Setup Magic Link & Promote */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleCopyMagicLinkForProspect}
                  className="w-full py-2.5 px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-medium text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedId === 'magic' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy Zero-Setup Magic Link
                </button>

                {activeConv.prospectAudit.promotedTenantId ? (
                  <button
                    type="button"
                    onClick={() =>
                      router.push(
                        `/app/${activeConv.prospectAudit?.promotedTenantId}`
                      )
                    }
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Promoted Sub-Account
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const created = dataService.promoteProspectToSubAccount(
                        activeConv.id
                      );
                      if (created) {
                        pushToast({
                          title: `${created.name} promoted to Active Sub-Account!`,
                          description: 'Full OS provisioned on $449/mo plan.',
                          action: {
                            label: 'Open Account',
                            onClick: () => router.push(`/app/${created.slug}`),
                          },
                        });
                      }
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    Promote to Active Sub-Account
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div>
                <p className="text-[10px] font-mono-num uppercase tracking-wider text-emerald-300">
                  Job Request Inspector
                </p>
                <h4 className="font-display text-base font-bold text-slate-100 mt-1">
                  {activeConv.contactName}
                </h4>
                <p className="font-mono-num text-xs text-slate-400">
                  {activeConv.contactPhone}
                </p>
              </div>

              <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2">
                <p className="text-[11px] text-slate-400">Requested Service</p>
                <p className="text-xs font-semibold text-slate-100">
                  {activeConv.requestedService}
                </p>
                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <span className="text-[11px] text-slate-400">Est. Job Value</span>
                  <span className="font-mono-num text-sm font-bold text-emerald-400">
                    ${activeConv.estimatedValue}
                  </span>
                </div>
              </div>

              {/* Mark Booked + Log Revenue ($) */}
              <div className="rounded-xl bg-emerald-500/[0.07] border border-emerald-500/25 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                  Mark Booked & Log Revenue
                </p>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    value={revenueInput}
                    onChange={(e) => setRevenueInput(e.target.value)}
                    aria-label="Booked job revenue"
                    className="w-24 bg-[#07080D] border border-white/15 rounded-xl px-2.5 py-1.5 font-mono-num text-xs text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const amt = Math.max(1, Number(revenueInput) || 290);
                      dataService.markJobBookedAndLogRevenue(
                        tenant.id,
                        activeConv.id,
                        amt
                      );
                      pushToast({
                        title: `+$${amt.toLocaleString()} Logged to Gained Revenue`,
                        description: 'AI Value Showcase & HQ rollup updated.',
                      });
                    }}
                    className="flex-1 py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    Mark Booked
                  </button>
                </div>
              </div>

              {/* Quick Text-to-Pay Estimate if Feature Flag is ON */}
              {quoteToCashEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    const amt = Number(revenueInput) || activeConv.estimatedValue || 290;
                    dataService.createAndSendEstimate(tenant.id, {
                      conversationId: activeConv.id,
                      customerName: activeConv.contactName,
                      serviceName: activeConv.requestedService,
                      amount: amt,
                    });
                    pushToast({
                      title: `Sent $${amt} Text-to-Pay Estimate`,
                      description: 'Payment card dropped into chat.',
                    });
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/40 text-xs font-medium text-violet-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  Drop Text-to-Pay Card (${revenueInput || activeConv.estimatedValue})
                </button>
              )}

              {/* Quick Jump to Calendar */}
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="w-full py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-slate-300 cursor-pointer"
              >
                View Calendar & Availability →
              </button>
            </>
          )}
        </aside>
      )}
    </div>
  );
}
