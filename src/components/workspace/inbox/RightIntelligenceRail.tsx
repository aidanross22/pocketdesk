'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bot,
  Building2,
  Calendar,
  Check,
  CheckSquare,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  ExternalLink,
  Image as ImageIcon,
  Plus,
  ShieldAlert,
  Sparkles,
  Square,
  Tag,
  Trash2,
  UserCheck,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { ToggleSwitch } from '@/components/ui';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import {
  AntigravityAgent,
  Appointment,
  AutomationWorkflow,
  ClientConversationStatus,
  ContactFact,
  ContactRecord,
  Conversation,
  EstimateInvoice,
  HQProspectStage,
  Message,
  TaskItem,
  Tenant,
  WorkspaceTeamMember,
  WorkspaceView,
} from '@/types/pocketdesk';

type RailTab = 'overview' | 'timeline' | 'ai';

interface RightIntelligenceRailProps {
  tenant: Tenant;
  conversation: Conversation;
  contact?: ContactRecord;
  messages: Message[];
  tasks: TaskItem[];
  appointments: Appointment[];
  estimates: EstimateInvoice[];
  teamMembers: WorkspaceTeamMember[];
  agents: AntigravityAgent[];
  workflows: AutomationWorkflow[];
  isHQ: boolean;
  quoteToCashEnabled: boolean;
  unreadTotal: number;
  revenueInput: string;
  setRevenueInput: (v: string) => void;
  copiedId: string | null;
  formatCompactAge: (iso: string) => string;
  onNavigate: (view: WorkspaceView, convId?: string) => void;
  onCopyMagicLink: () => void;
  onPromoteProspect: () => void;
  onOpenSubAccount: (slug: string) => void;
  onCopyText: (text: string, label: string) => void;
  pushToast: (opts: {
    title: string;
    description?: string;
    tone?: 'info' | 'warning' | 'error';
    action?: { label: string; onClick: () => void };
  }) => void;
}

export function RightIntelligenceRail({
  tenant,
  conversation: activeConv,
  contact: activeContact,
  messages,
  tasks,
  appointments,
  estimates,
  teamMembers,
  agents,
  workflows,
  isHQ,
  quoteToCashEnabled,
  unreadTotal,
  revenueInput,
  setRevenueInput,
  copiedId,
  formatCompactAge,
  onNavigate,
  onCopyMagicLink,
  onPromoteProspect,
  onOpenSubAccount,
  onCopyText,
  pushToast,
}: RightIntelligenceRailProps) {
  const [activeTab, setActiveTab] = useState<RailTab>('overview');
  const [tagInput, setTagInput] = useState('');
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailDraft, setEmailDraft] = useState('');
  const [quickTaskInput, setQuickTaskInput] = useState('');
  const [extractingFacts, setExtractingFacts] = useState(false);
  const [newFactLabel, setNewFactLabel] = useState('');
  const [newFactValue, setNewFactValue] = useState('');

  const linkedTasks = useMemo(
    () => tasks.filter((t) => t.conversationId === activeConv.id),
    [tasks, activeConv.id]
  );

  const linkedAppointments = useMemo(
    () =>
      appointments.filter(
        (a) =>
          a.conversationId === activeConv.id ||
          (activeConv.contactPhone &&
            a.customerPhone.replace(/\D/g, '').slice(-10) ===
              activeConv.contactPhone.replace(/\D/g, '').slice(-10))
      ),
    [appointments, activeConv.id, activeConv.contactPhone]
  );

  const linkedEstimates = useMemo(
    () => estimates.filter((e) => e.conversationId === activeConv.id),
    [estimates, activeConv.id]
  );

  const uploadedPhotos = useMemo(
    () => messages.filter((m) => Boolean(m.imageUrl)),
    [messages]
  );

  const timelineItems = useMemo(() => {
    const items: {
      id: string;
      date: string;
      kind: 'job' | 'estimate' | 'photo';
      title: string;
      subtitle: string;
      badge: string;
      onClick: () => void;
    }[] = [];

    for (const apt of linkedAppointments) {
      items.push({
        id: `apt-${apt.id}`,
        date: apt.startsAt,
        kind: 'job',
        title: apt.serviceName,
        subtitle: `$${apt.price.toLocaleString()} · ${new Date(
          apt.startsAt
        ).toLocaleDateString([], { month: 'short', day: 'numeric' })}`,
        badge: apt.status.replace(/_/g, ' '),
        onClick: () => onNavigate('booking_hub'),
      });
    }
    for (const est of linkedEstimates) {
      items.push({
        id: `est-${est.id}`,
        date: est.createdAt,
        kind: 'estimate',
        title: est.serviceName,
        subtitle: `$${est.amount.toLocaleString()} ${est.isDeposit ? 'Deposit' : 'Estimate'}`,
        badge: est.status,
        onClick: () => onNavigate('quote_to_cash'),
      });
    }
    for (const msg of uploadedPhotos) {
      items.push({
        id: `ph-${msg.id}`,
        date: msg.timestamp,
        kind: 'photo',
        title: msg.sender === 'inbound' ? 'Customer Photo' : 'Uploaded Photo',
        subtitle: msg.body || 'Attached to chat stream',
        badge: 'Media',
        onClick: () => onNavigate('inbox', activeConv.id),
      });
    }

    return items.sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [linkedAppointments, linkedEstimates, uploadedPhotos, onNavigate, activeConv.id]);

  function handleAddTag(e: React.FormEvent) {
    e.preventDefault();
    const clean = tagInput.trim();
    if (!clean) return;
    if (activeContact) {
      dataService.addTagToContact(activeContact.id, clean);
    } else {
      dataService.createContact(tenant.id, {
        name: activeConv.contactName,
        phone: activeConv.contactPhone,
        email: activeConv.contactEmail,
        tags: [clean],
        source: activeConv.channel === 'Web' ? 'website' : 'inbox',
        conversationId: activeConv.id,
      });
    }
    setTagInput('');
    pushToast({ title: `Assigned tag "${clean}"` });
  }

  function handleAddQuickTask(e: React.FormEvent) {
    e.preventDefault();
    const title = quickTaskInput.trim();
    if (!title) return;
    dataService.addTask(tenant.id, {
      title,
      priority: 'medium',
      dueTime: 'Today',
      contactName: activeConv.contactName,
      conversationId: activeConv.id,
    });
    setQuickTaskInput('');
    pushToast({ title: 'Follow-up task added' });
  }

  async function handleExtractFacts() {
    setExtractingFacts(true);
    try {
      const extracted = await geminiService.extractContactFacts({
        conversation: activeConv,
        messages,
      });
      dataService.updateConversation(tenant.id, activeConv.id, {
        extractedFacts: extracted,
      });
      pushToast({
        title: `Extracted ${extracted.length} AI memory fact${
          extracted.length === 1 ? '' : 's'
        }`,
      });
    } finally {
      setExtractingFacts(false);
    }
  }

  function handleSaveNewFact(e: React.FormEvent) {
    e.preventDefault();
    const label = newFactLabel.trim();
    const value = newFactValue.trim();
    if (!label || !value) return;
    const next: ContactFact[] = [
      ...(activeConv.extractedFacts || []),
      { id: `fact-${Date.now()}`, label, value },
    ];
    dataService.updateConversation(tenant.id, activeConv.id, {
      extractedFacts: next,
    });
    setNewFactLabel('');
    setNewFactValue('');
    pushToast({ title: 'Memory fact saved' });
  }

  const tabs: { id: RailTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'timeline', label: 'Timeline' },
    { id: 'ai', label: 'AI & Auto' },
  ];

  const facts = activeConv.extractedFacts || [];
  const enrolledIds = activeConv.enrolledWorkflowIds || [];

  return (
    <aside className="w-full lg:w-[320px] border-t lg:border-t-0 lg:border-l border-white/[0.06] bg-[#090B10] flex flex-col shrink-0 overflow-hidden">
      {/* Header + Tabs */}
      <div className="px-4 pt-3.5 border-b border-white/[0.06] bg-[#090B10]">
        <div className="flex items-center justify-between mb-2.5">
          <span className="font-display text-xs font-semibold uppercase tracking-wider text-slate-200 inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#38BDF8]" />
            {isHQ ? 'Prospect Intel' : 'Customer Intel'}
          </span>
          <span className="text-[10px] font-mono-num text-slate-500">
            #{activeConv.id.slice(-6)}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative pb-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
                {active && (
                  <motion.span
                    layoutId="pd-inbox-rail-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute left-1 right-1 bottom-0 h-[2px] rounded-full bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.85)]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'overview' && (
          <>
            {/* Est. Value + Live AI Auto-Pilot Card (breathing cyan glow when ON) */}
            <div
              className={`rounded-xl bg-[#0E1117] border border-white/[0.07] p-3 flex items-center justify-between gap-3 transition-all ${
                activeConv.aiAutopilot ? 'hq-ai-breathing' : ''
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5 text-[#38BDF8]" />
                  AI Auto-Pilot
                </p>
                <p className="font-mono-num text-[10px] text-slate-400 mt-0.5">
                  {activeConv.aiAutopilot ? 'AI ACTIVE · AUTO-REPLY' : 'PAUSED · MANUAL'}
                </p>
              </div>
              <ToggleSwitch
                checked={activeConv.aiAutopilot}
                accent="sky"
                label="Toggle thread AI Auto-Pilot"
                onChange={(next) => {
                  dataService.updateConversation(tenant.id, activeConv.id, {
                    aiAutopilot: next,
                  });
                  pushToast({
                    title: next ? 'AI Auto-Pilot enabled' : 'AI Auto-Pilot paused',
                  });
                }}
              />
            </div>

            {/* 2x2 Matte KPI Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#0E1117] border border-white/[0.07] p-2.5">
                <p className="pd-eyebrow !text-[10px]">Est. Value</p>
                <p className="font-mono-num text-base font-bold text-emerald-400 mt-0.5 tabular-nums">
                  ${activeConv.estimatedValue.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-[#0E1117] border border-white/[0.07] p-2.5">
                <p className="pd-eyebrow !text-[10px]">Messages</p>
                <p className="font-mono-num text-base font-bold text-slate-100 mt-0.5 tabular-nums">
                  {messages.length}
                </p>
              </div>
              <div className="rounded-xl bg-[#0E1117] border border-white/[0.07] p-2.5">
                <p className="pd-eyebrow !text-[10px]">Unread</p>
                <p className="font-mono-num text-base font-bold text-slate-100 mt-0.5 tabular-nums">
                  {unreadTotal}
                </p>
              </div>
              <div className="rounded-xl bg-[#0E1117] border border-white/[0.07] p-2.5">
                <p className="pd-eyebrow !text-[10px]">Channel</p>
                <p className="font-mono-num text-xs font-semibold text-sky-300 mt-1 uppercase">
                  {activeConv.channel}
                </p>
              </div>
            </div>

            {/* Assignment & Status */}
            <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
              <p className="text-[11px] font-semibold text-slate-300 inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
                Assignment &amp; Status
              </p>

              <div className="space-y-2">
                <select
                  aria-label="Assign conversation"
                  value={activeConv.assignedTo || ''}
                  onChange={(e) => {
                    const val = e.target.value || undefined;
                    dataService.updateConversation(tenant.id, activeConv.id, {
                      assignedTo: val,
                    });
                    pushToast({
                      title: val ? `Assigned to ${val}` : 'Unassigned thread',
                    });
                  }}
                  className="os-input !py-2 !text-xs w-full"
                >
                  <option value="">Unassigned</option>
                  <option value="Pocket Desk AI">Pocket Desk AI</option>
                  <option value={isHQ ? 'Founder' : 'Business Owner'}>
                    {isHQ ? 'Founder' : 'Business Owner'}
                  </option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name} ({m.role})
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Thread status"
                    value={activeConv.status}
                    onChange={(e) =>
                      dataService.updateConversation(tenant.id, activeConv.id, {
                        status: e.target.value as ClientConversationStatus,
                      })
                    }
                    className="os-input !py-2 !text-xs w-full"
                  >
                    <option value="needs_owner">
                      {isHQ ? 'Needs Reply' : 'Needs Owner'}
                    </option>
                    <option value="ai_handling">AI Handling</option>
                    <option value="estimate_sent">
                      {isHQ ? 'Magic Link' : 'Sent Estimate'}
                    </option>
                    <option value="booked">Booked Job</option>
                  </select>

                  <select
                    aria-label="Thread priority"
                    value={activeConv.priority || 'normal'}
                    onChange={(e) =>
                      dataService.updateConversation(tenant.id, activeConv.id, {
                        priority: e.target.value as 'normal' | 'high' | 'urgent',
                      })
                    }
                    className="os-input !py-2 !text-xs w-full"
                  >
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>
            </div>

            {/* HQ Outreach Controls OR Client Revenue & Drop Text-to-Pay */}
            {isHQ && activeConv.prospectAudit ? (
              <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
                <select
                  aria-label="Outreach stage"
                  value={activeConv.prospectAudit.stage}
                  onChange={(e) =>
                    dataService.updateConversation(tenant.id, activeConv.id, {
                      prospectAudit: {
                        ...activeConv.prospectAudit!,
                        stage: e.target.value as HQProspectStage,
                      },
                    })
                  }
                  className="os-input !py-2 !text-xs w-full"
                >
                  <option value="needs_reply">Needs Reply</option>
                  <option value="magic_link_sent">Magic Link Sent</option>
                  <option value="demo_booked">Demo Booked</option>
                  <option value="closed_won">Active Sub-Account</option>
                </select>

                <div className="rounded-xl bg-[#11131D] border border-white/[0.08] p-3 space-y-1">
                  <p className="text-[11px] font-semibold text-zinc-200 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                    Prospect Audit
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    {activeConv.prospectAudit.city} · {activeConv.prospectAudit.vertical}
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    • {activeConv.prospectAudit.responseGapSummary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onCopyMagicLink}
                  className="pd-btn-secondary w-full py-2 px-3 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedId === 'magic' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy Magic Link
                </button>

                {activeConv.prospectAudit.promotedTenantId ? (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenSubAccount(activeConv.prospectAudit!.promotedTenantId!)
                    }
                    className="w-full py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Sub-Account
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onPromoteProspect}
                    className="os-btn-primary w-full py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    Promote to Sub-Account
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
                <div className="rounded-xl bg-emerald-500/[0.08] border border-emerald-500/25 p-3 space-y-2">
                  <p className="text-[11px] font-semibold text-emerald-200 flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                    Mark Booked &amp; Log Revenue
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      value={revenueInput}
                      onChange={(e) => setRevenueInput(e.target.value)}
                      aria-label="Booked job revenue"
                      className="w-20 os-input rounded-lg px-2 py-1.5 font-mono-num text-xs text-slate-100 tabular-nums"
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
                        });
                      }}
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Mark Booked
                    </button>
                  </div>
                </div>

                {quoteToCashEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      const amt =
                        Number(revenueInput) || activeConv.estimatedValue || 290;
                      dataService.createAndSendEstimate(tenant.id, {
                        conversationId: activeConv.id,
                        customerName: activeConv.contactName,
                        serviceName: activeConv.requestedService,
                        amount: amt,
                      });
                      pushToast({
                        title: `Sent $${amt} Text-to-Pay Estimate`,
                      });
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-sky-500/18 hover:bg-sky-500/30 border border-sky-400/35 text-xs font-medium text-sky-100 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    Drop Text-to-Pay (${revenueInput || activeConv.estimatedValue})
                  </button>
                )}
              </div>
            )}

            {/* Quick Tasks Mini-List */}
            <div className="space-y-2 pt-2 border-t border-white/[0.07]">
              <p className="pd-eyebrow !text-[10px] inline-flex items-center gap-1">
                <CheckSquare className="w-3 h-3 text-emerald-400" />
                Quick Tasks ({linkedTasks.filter((t) => !t.completed).length})
              </p>
              {linkedTasks.length > 0 && (
                <div className="space-y-1.5">
                  {linkedTasks.slice(0, 4).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        dataService.toggleTaskCompleted(t.id);
                        pushToast({
                          title: t.completed ? 'Task reopened' : 'Task completed',
                          action: {
                            label: 'Undo',
                            onClick: () => dataService.toggleTaskCompleted(t.id),
                          },
                        });
                      }}
                      className="w-full text-left flex items-start gap-2 rounded-lg bg-white/[0.02] hover:bg-white/[0.05] border border-white/[0.06] px-2.5 py-1.5 text-[11px] cursor-pointer"
                    >
                      {t.completed ? (
                        <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                      )}
                      <span
                        className={
                          t.completed
                            ? 'line-through text-zinc-500 flex-1'
                            : 'text-zinc-200 flex-1'
                        }
                      >
                        {t.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <form onSubmit={handleAddQuickTask} className="flex gap-1.5">
                <input
                  type="text"
                  value={quickTaskInput}
                  onChange={(e) => setQuickTaskInput(e.target.value)}
                  placeholder="Add follow-up task..."
                  className="os-input !py-1.5 !px-2.5 !text-[11px] flex-1"
                />
                <button
                  type="submit"
                  className="pd-btn-secondary px-2.5 py-1.5 rounded-xl text-[11px] cursor-pointer"
                  aria-label="Add task"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>

            {/* Tags */}
            <div className="space-y-2 pt-2 border-t border-white/[0.07]">
              <p className="pd-eyebrow !text-[10px] inline-flex items-center gap-1">
                <Tag className="w-3 h-3 text-sky-300" />
                Tags
              </p>
              <div className="flex flex-wrap gap-1.5">
                {activeContact?.tags.length ? (
                  activeContact.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-[10px] text-sky-200"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() =>
                          dataService.removeTagFromContact(activeContact.id, tag)
                        }
                        className="hover:text-white cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))
                ) : (
                  <span className="text-[11px] text-zinc-500">No tags assigned</span>
                )}
              </div>
              <form onSubmit={handleAddTag} className="flex gap-1.5">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="Assign tag..."
                  className="os-input !py-1.5 !px-2.5 !text-[11px] flex-1"
                />
                <button
                  type="submit"
                  className="pd-btn-secondary px-2.5 py-1.5 rounded-xl text-[11px] cursor-pointer"
                >
                  + Tag
                </button>
              </form>
            </div>

            {/* Contact Details */}
            <div className="space-y-2.5 pt-2 border-t border-white/[0.07] text-xs">
              <div>
                <p className="pd-eyebrow !text-[10px]">Contact Details</p>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <span className="font-semibold text-zinc-100 truncate">
                    {activeConv.contactName}
                  </span>
                  {activeConv.contactPhone && (
                    <button
                      type="button"
                      onClick={() =>
                        onCopyText(activeConv.contactPhone, 'Phone copied')
                      }
                      className="font-mono-num text-[11px] text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {activeConv.contactPhone}
                      <Copy className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <p className="pd-eyebrow !text-[10px]">Email</p>
                  <button
                    type="button"
                    onClick={() => {
                      setEmailDraft(activeConv.contactEmail || '');
                      setEditingEmail((v) => !v);
                    }}
                    className="text-[10px] text-sky-300 hover:underline cursor-pointer"
                  >
                    {editingEmail ? 'Cancel' : activeConv.contactEmail ? 'Edit' : '+ Add'}
                  </button>
                </div>
                {editingEmail ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      dataService.updateConversation(tenant.id, activeConv.id, {
                        contactEmail: emailDraft.trim() || undefined,
                      });
                      if (activeContact) {
                        dataService.updateContact(activeContact.id, {
                          email: emailDraft.trim() || undefined,
                        });
                      }
                      setEditingEmail(false);
                      pushToast({ title: 'Contact email updated' });
                    }}
                    className="flex gap-1.5 mt-1"
                  >
                    <input
                      type="email"
                      value={emailDraft}
                      onChange={(e) => setEmailDraft(e.target.value)}
                      placeholder="name@example.com"
                      className="os-input !py-1 !px-2 !text-[11px] flex-1"
                    />
                    <button
                      type="submit"
                      className="os-btn-primary px-2.5 py-1 rounded-lg text-[11px] cursor-pointer"
                    >
                      Save
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p className="text-[11px] text-zinc-300 truncate">
                      {activeConv.contactEmail || 'Not set'}
                    </p>
                    {activeConv.contactEmail && (
                      <button
                        type="button"
                        onClick={() =>
                          onCopyText(activeConv.contactEmail!, 'Email copied')
                        }
                        className="text-zinc-500 hover:text-white cursor-pointer"
                      >
                        <Copy className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => onNavigate('contacts')}
                  className="text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 cursor-pointer font-medium"
                >
                  <Users className="w-3 h-3" />
                  Open Full Profile ↗
                </button>
                <span className="text-zinc-400 inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {formatCompactAge(activeConv.lastMessageAt)}
                </span>
              </div>
            </div>
          </>
        )}

        {activeTab === 'timeline' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="pd-eyebrow !text-[10px]">
                Activity History ({timelineItems.length})
              </p>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="text-[10px] text-emerald-300 hover:underline cursor-pointer"
              >
                Open Calendar →
              </button>
            </div>

            {timelineItems.length === 0 ? (
              <div className="rounded-xl bg-white/[0.02] border border-dashed border-white/[0.1] p-5 text-center space-y-2">
                <p className="text-xs text-zinc-400">
                  No jobs, estimates, or photos linked to this thread yet.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('booking_hub')}
                  className="pd-btn-secondary px-3 py-1.5 rounded-lg text-[11px] cursor-pointer"
                >
                  Book First Appointment
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {timelineItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.onClick}
                    className="w-full text-left rounded-xl bg-[#11131D]/90 hover:bg-[#161926] border border-white/[0.07] hover:border-white/[0.14] p-3 flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <span
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                        item.kind === 'job'
                          ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                          : item.kind === 'estimate'
                          ? 'bg-amber-500/15 border-amber-400/30 text-amber-300'
                          : 'bg-sky-500/15 border-sky-400/30 text-sky-300'
                      }`}
                    >
                      {item.kind === 'job' ? (
                        <Calendar className="w-3.5 h-3.5" />
                      ) : item.kind === 'estimate' ? (
                        <CreditCard className="w-3.5 h-3.5" />
                      ) : (
                        <ImageIcon className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-100 truncate">
                          {item.title}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[9px] font-mono-num uppercase text-zinc-300 shrink-0">
                          {item.badge}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'ai' && (
          <div className="space-y-4">
            {/* Auto-Pilot & Agent */}
            <div
              className={`rounded-xl bg-[#0E1117] border border-white/[0.07] p-3.5 space-y-3 transition-all ${
                activeConv.aiAutopilot ? 'hq-ai-breathing' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5 text-[#38BDF8]" />
                    AI Auto-Pilot
                  </p>
                  <p className="text-[10.5px] text-slate-400">
                    Auto-reply &amp; qualify new inbound messages
                  </p>
                </div>
                <ToggleSwitch
                  checked={activeConv.aiAutopilot}
                  accent="sky"
                  label="Toggle AI Auto-Pilot"
                  onChange={(next) => {
                    dataService.updateConversation(tenant.id, activeConv.id, {
                      aiAutopilot: next,
                    });
                    pushToast({
                      title: next ? 'AI Auto-Pilot enabled' : 'AI Auto-Pilot paused',
                    });
                  }}
                />
              </div>

              <div className="space-y-1">
                <label className="pd-eyebrow !text-[10px]">
                  Assigned AI Agent
                </label>
                <select
                  value={activeConv.assignedAgentId || ''}
                  onChange={(e) => {
                    const val = e.target.value || undefined;
                    dataService.updateConversation(tenant.id, activeConv.id, {
                      assignedAgentId: val,
                    });
                    const ag = agents.find((a) => a.id === val);
                    pushToast({
                      title: ag ? `Assigned ${ag.name}` : 'Using default AI assistant',
                    });
                  }}
                  className="os-input !py-2 !text-xs w-full"
                >
                  <option value="">Default Pocket Desk Assistant</option>
                  {agents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name} ({ag.roleType})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Active Workflows */}
            <div className="space-y-2 pt-1 border-t border-white/[0.07]">
              <div className="flex items-center justify-between">
                <p className="pd-eyebrow !text-[10px] inline-flex items-center gap-1">
                  <Workflow className="w-3 h-3 text-sky-300" />
                  Automations ({enrolledIds.length} active)
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('automations')}
                  className="text-[10px] text-sky-300 hover:underline cursor-pointer"
                >
                  Builder →
                </button>
              </div>

              {workflows.length === 0 ? (
                <p className="text-[11px] text-zinc-500">
                  No custom workflows created yet.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {workflows.slice(0, 6).map((wf) => {
                    const active = enrolledIds.includes(wf.id);
                    return (
                      <div
                        key={wf.id}
                        className="rounded-xl bg-[#11131D]/90 border border-white/[0.07] px-3 py-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11.5px] font-medium text-zinc-100 truncate">
                            {wf.name}
                          </p>
                          <p className="text-[10px] text-zinc-500 font-mono-num uppercase">
                            {wf.status}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const enrolled = dataService.toggleConversationWorkflow(
                              tenant.id,
                              activeConv.id,
                              wf.id
                            );
                            pushToast({
                              title: enrolled
                                ? `Enrolled in "${wf.name}"`
                                : `Paused "${wf.name}"`,
                            });
                          }}
                          className={`px-2 py-1 rounded-lg border text-[10px] font-semibold cursor-pointer shrink-0 ${
                            active
                              ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                              : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
                          }`}
                        >
                          {active ? 'Pause' : 'Enroll'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* AI Memory / Extracted Facts */}
            <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
              <div className="flex items-center justify-between gap-2">
                <p className="pd-eyebrow !text-[10px]">
                  AI Memory / Extracted Facts
                </p>
                <button
                  type="button"
                  onClick={() => void handleExtractFacts()}
                  disabled={extractingFacts}
                  className="px-2 py-1 rounded-lg bg-sky-500/12 hover:bg-sky-500/20 border border-sky-400/30 text-[10px] font-medium text-sky-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-colors"
                >
                  <Sparkles className="w-2.5 h-2.5 text-sky-400" />
                  {extractingFacts ? 'Scanning...' : 'Extract'}
                </button>
              </div>

              {facts.length === 0 ? (
                <p className="text-[11px] text-zinc-500">
                  Tap Extract to pull service details, vehicle/asset, or preferred window automatically.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {facts.map((fact) => (
                    <div
                      key={fact.id}
                      className="rounded-xl bg-[#11131D]/90 border border-white/[0.07] px-2.5 py-2 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[9.5px] font-mono-num uppercase text-zinc-500">
                          {fact.label}
                        </p>
                        <p className="text-[11.5px] text-zinc-100 break-words">
                          {fact.value}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${fact.label}`}
                        onClick={() =>
                          dataService.updateConversation(tenant.id, activeConv.id, {
                            extractedFacts: facts.filter((f) => f.id !== fact.id),
                          })
                        }
                        className="text-zinc-500 hover:text-red-300 cursor-pointer shrink-0 p-0.5"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSaveNewFact} className="space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={newFactLabel}
                    onChange={(e) => setNewFactLabel(e.target.value)}
                    placeholder="Label (e.g. Vehicle)"
                    className="os-input !py-1.5 !px-2 !text-[11px]"
                  />
                  <input
                    type="text"
                    value={newFactValue}
                    onChange={(e) => setNewFactValue(e.target.value)}
                    placeholder="Value (e.g. 2024 F-150)"
                    className="os-input !py-1.5 !px-2 !text-[11px]"
                  />
                </div>
                <button
                  type="submit"
                  className="pd-btn-secondary w-full py-1.5 rounded-lg text-[11px] font-medium cursor-pointer"
                >
                  + Add Memory Fact
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
