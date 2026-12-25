'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Building2,
  Calendar,
  Check,
  DollarSign,
  GripVertical,
  Kanban,
  List,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Settings2,
  SlidersHorizontal,
  Tag,
  Trash2,
  TrendingUp,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import {
  DealStatus,
  PipelineDeal,
  PipelineStage,
  PipelineStageColor,
  SalesPipeline,
  Tenant,
} from '@/types/pocketdesk';

const STAGE_COLOR_STYLES: Record<
  PipelineStageColor,
  { bar: string; badge: string; dot: string; label: string }
> = {
  slate: {
    bar: 'bg-slate-400/70',
    badge: 'bg-slate-500/15 border-slate-400/30 text-slate-300',
    dot: 'bg-slate-400',
    label: 'Slate',
  },
  sky: {
    bar: 'bg-sky-400',
    badge: 'bg-sky-500/15 border-sky-400/35 text-sky-300',
    dot: 'bg-sky-400',
    label: 'Sky Blue',
  },
  blue: {
    bar: 'bg-blue-500',
    badge: 'bg-blue-500/15 border-blue-400/35 text-blue-200',
    dot: 'bg-blue-500',
    label: 'Royal Blue',
  },
  amber: {
    bar: 'bg-amber-400',
    badge: 'bg-amber-500/15 border-amber-400/35 text-amber-300',
    dot: 'bg-amber-400',
    label: 'Amber',
  },
  emerald: {
    bar: 'bg-emerald-400',
    badge: 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300',
    dot: 'bg-emerald-400',
    label: 'Emerald',
  },
  rose: {
    bar: 'bg-rose-400',
    badge: 'bg-rose-500/15 border-rose-400/35 text-rose-300',
    dot: 'bg-rose-400',
    label: 'Rose',
  },
};

const DEAL_SOURCES = [
  'Outbound',
  'Inbound',
  'Referral',
  'Demo',
  'Website',
  'Missed Call',
  'Email',
  'Cold Call',
];

const PIPELINE_TEMPLATES: {
  id: 'saas' | 'partnerships' | 'renewal' | 'blank';
  label: string;
  desc: string;
  stages: () => PipelineStage[];
}[] = [
  {
    id: 'saas',
    label: 'SaaS Sales',
    desc: '6 stages: Prospect → Won / Lost',
    stages: () => [
      { id: makeStageId(), name: 'New Prospect', probability: 10, color: 'slate' },
      { id: makeStageId(), name: 'Outreach Sent', probability: 25, color: 'sky' },
      { id: makeStageId(), name: 'Demo Booked', probability: 50, color: 'blue' },
      { id: makeStageId(), name: 'Trial / Proposal', probability: 75, color: 'amber' },
      { id: makeStageId(), name: 'Closed Won', probability: 100, color: 'emerald', isWonStage: true },
      { id: makeStageId(), name: 'Closed Lost', probability: 0, color: 'rose', isLostStage: true },
    ],
  },
  {
    id: 'partnerships',
    label: 'Partnerships',
    desc: '5 stages: Identified → Signed',
    stages: () => [
      { id: makeStageId(), name: 'Identified', probability: 15, color: 'slate' },
      { id: makeStageId(), name: 'Discovery', probability: 35, color: 'sky' },
      { id: makeStageId(), name: 'Pilot Active', probability: 65, color: 'blue' },
      { id: makeStageId(), name: 'Signed', probability: 100, color: 'emerald', isWonStage: true },
      { id: makeStageId(), name: 'Passed', probability: 0, color: 'rose', isLostStage: true },
    ],
  },
  {
    id: 'renewal',
    label: 'Upsells & Renewals',
    desc: '4 stages: Eligible → Upgraded',
    stages: () => [
      { id: makeStageId(), name: 'Upgrade Eligible', probability: 25, color: 'sky' },
      { id: makeStageId(), name: 'Pitch Sent', probability: 60, color: 'amber' },
      { id: makeStageId(), name: 'Upgraded', probability: 100, color: 'emerald', isWonStage: true },
      { id: makeStageId(), name: 'Deferred', probability: 0, color: 'slate', isLostStage: true },
    ],
  },
  {
    id: 'blank',
    label: 'Blank 3-Stage',
    desc: 'Open → Won / Lost',
    stages: () => [
      { id: makeStageId(), name: 'Open', probability: 25, color: 'sky' },
      { id: makeStageId(), name: 'Closed Won', probability: 100, color: 'emerald', isWonStage: true },
      { id: makeStageId(), name: 'Closed Lost', probability: 0, color: 'rose', isLostStage: true },
    ],
  },
];

function makeStageId(): string {
  return `stg-${Math.random().toString(36).slice(2, 9)}`;
}

function formatMoney(value: number, currency = 'CAD'): string {
  const sym = currency === 'USD' ? 'US$' : '$';
  return `${sym}${Math.round(value).toLocaleString('en-CA')}`;
}

function daysSince(iso: string): number {
  const ms = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(ms / 86400000));
}

interface DealFormState {
  id?: string;
  pipelineId: string;
  stageId: string;
  title: string;
  companyName: string;
  contactId: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  conversationId: string;
  value: string;
  status: DealStatus;
  source: string;
  assignedTo: string;
  expectedCloseDate: string;
  tagsText: string;
  notes: string;
  priority: 'low' | 'normal' | 'high';
  lostReason: string;
}

export function SalesPipelinesWorkspace({ tenant }: { tenant: Tenant }) {
  const router = useRouter();
  const { db, pushToast } = usePocketDesk();

  const pipelines = useMemo(
    () => dataService.getSalesPipelines(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.salesPipelines, tenant.id]
  );

  const allTenantDeals = useMemo(
    () => dataService.getPipelineDeals(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.pipelineDeals, tenant.id]
  );

  const contacts = useMemo(
    () => dataService.getContacts(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.contacts, tenant.id]
  );

  const conversations = useMemo(
    () => dataService.getConversations(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.conversations, tenant.id]
  );

  const teamMembers = useMemo(
    () => dataService.getTeamMembers(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.teamMembers, tenant.id]
  );

  const [activePipelineId, setActivePipelineId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | DealStatus>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<
    'newest' | 'value_desc' | 'close_date' | 'stale'
  >('newest');

  // Drag & Drop state
  const [dragDealId, setDragDealId] = useState<string | null>(null);
  const [dropStageId, setDropStageId] = useState<string | null>(null);

  // Table bulk selection
  const [selectedDealIds, setSelectedDealIds] = useState<string[]>([]);

  // Modals
  const [dealModal, setDealModal] = useState<DealFormState | null>(null);
  const [newPipelineModalOpen, setNewPipelineModalOpen] = useState(false);
  const [newPipelineName, setNewPipelineName] = useState('');
  const [newPipelineDesc, setNewPipelineDesc] = useState('');
  const [newPipelineCurrency, setNewPipelineCurrency] = useState<'CAD' | 'USD'>('CAD');
  const [newPipelineTemplate, setNewPipelineTemplate] =
    useState<'saas' | 'partnerships' | 'renewal' | 'blank'>('saas');

  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [editPipeName, setEditPipeName] = useState('');
  const [editPipeDesc, setEditPipeDesc] = useState('');
  const [editPipeCurrency, setEditPipeCurrency] = useState<'CAD' | 'USD'>('CAD');
  const [editStages, setEditStages] = useState<PipelineStage[]>([]);

  const [pendingConfirm, setPendingConfirm] = useState<
    | { kind: 'deals'; ids: string[]; label: string }
    | { kind: 'pipeline'; pipeline: SalesPipeline }
    | null
  >(null);

  const activePipeline = useMemo(() => {
    if (pipelines.length === 0) return null;
    return (
      pipelines.find((p) => p.id === activePipelineId) ||
      pipelines.find((p) => p.isDefault) ||
      pipelines[0]
    );
  }, [pipelines, activePipelineId]);

  useEffect(() => {
    if (activePipeline && activePipeline.id !== activePipelineId) {
      setActivePipelineId(activePipeline.id);
    }
    setSelectedDealIds([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePipeline?.id]);

  // Close modals on Escape
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (pendingConfirm) setPendingConfirm(null);
      else if (dealModal) setDealModal(null);
      else if (manageModalOpen) setManageModalOpen(false);
      else if (newPipelineModalOpen) setNewPipelineModalOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingConfirm, dealModal, manageModalOpen, newPipelineModalOpen]);

  const ownerOptions = useMemo(() => {
    const names = new Set<string>(['Founder']);
    for (const m of teamMembers) names.add(m.name);
    for (const d of allTenantDeals) {
      if (d.assignedTo) names.add(d.assignedTo);
    }
    return Array.from(names);
  }, [teamMembers, allTenantDeals]);

  const pipelineDeals = useMemo(() => {
    if (!activePipeline) return [];
    return allTenantDeals.filter((d) => d.pipelineId === activePipeline.id);
  }, [allTenantDeals, activePipeline]);

  const stageById = useMemo(() => {
    const map = new Map<string, PipelineStage>();
    for (const s of activePipeline?.stages || []) map.set(s.id, s);
    return map;
  }, [activePipeline]);

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = pipelineDeals.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (ownerFilter !== 'all' && (d.assignedTo || 'Unassigned') !== ownerFilter)
        return false;
      if (q) {
        const hay = [
          d.title,
          d.companyName,
          d.contactName,
          d.contactEmail,
          d.contactPhone,
          d.source,
          ...(d.tags || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'value_desc') return b.value - a.value;
      if (sortBy === 'close_date') {
        if (!a.expectedCloseDate && !b.expectedCloseDate) return 0;
        if (!a.expectedCloseDate) return 1;
        if (!b.expectedCloseDate) return -1;
        return a.expectedCloseDate.localeCompare(b.expectedCloseDate);
      }
      if (sortBy === 'stale') {
        return a.stageEnteredAt.localeCompare(b.stageEnteredAt);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
    return sorted;
  }, [pipelineDeals, searchQuery, statusFilter, ownerFilter, sortBy]);

  const metrics = useMemo(() => {
    let openValue = 0;
    let weightedValue = 0;
    let wonValue = 0;
    let wonCount = 0;
    let lostCount = 0;
    let openCount = 0;

    for (const d of pipelineDeals) {
      if (d.status === 'won') {
        wonValue += d.value;
        wonCount += 1;
      } else if (d.status === 'lost') {
        lostCount += 1;
      } else {
        openCount += 1;
        openValue += d.value;
        const prob = stageById.get(d.stageId)?.probability ?? 25;
        weightedValue += (d.value * prob) / 100;
      }
    }
    const closedTotal = wonCount + lostCount;
    const winRate =
      closedTotal > 0 ? Math.round((wonCount / closedTotal) * 100) : 0;

    return {
      openValue,
      weightedValue,
      wonValue,
      wonCount,
      lostCount,
      openCount,
      winRate,
      totalCount: pipelineDeals.length,
    };
  }, [pipelineDeals, stageById]);

  function openNewDealModal(stageId?: string) {
    if (!activePipeline) return;
    const fallbackStage = stageId || activePipeline.stages[0]?.id || '';
    setDealModal({
      pipelineId: activePipeline.id,
      stageId: fallbackStage,
      title: '',
      companyName: '',
      contactId: '',
      contactName: '',
      contactPhone: '',
      contactEmail: '',
      conversationId: '',
      value: '449',
      status: 'open',
      source: 'Outbound',
      assignedTo: 'Founder',
      expectedCloseDate: '',
      tagsText: '',
      notes: '',
      priority: 'normal',
      lostReason: '',
    });
  }

  function openEditDealModal(deal: PipelineDeal) {
    setDealModal({
      id: deal.id,
      pipelineId: deal.pipelineId,
      stageId: deal.stageId,
      title: deal.title,
      companyName: deal.companyName || '',
      contactId: deal.contactId || '',
      contactName: deal.contactName || '',
      contactPhone: deal.contactPhone || '',
      contactEmail: deal.contactEmail || '',
      conversationId: deal.conversationId || '',
      value: String(deal.value),
      status: deal.status,
      source: deal.source || 'Outbound',
      assignedTo: deal.assignedTo || 'Founder',
      expectedCloseDate: deal.expectedCloseDate || '',
      tagsText: (deal.tags || []).join(', '),
      notes: deal.notes || '',
      priority: deal.priority || 'normal',
      lostReason: deal.lostReason || '',
    });
  }

  function handlePickContactInModal(contactId: string) {
    if (!dealModal) return;
    if (!contactId) {
      setDealModal({ ...dealModal, contactId: '' });
      return;
    }
    const c = contacts.find((item) => item.id === contactId);
    if (!c) return;
    const linkedConv = conversations.find(
      (conv) =>
        conv.contactPhone &&
        c.phone &&
        conv.contactPhone.replace(/\D+/g, '') === c.phone.replace(/\D+/g, '')
    );
    setDealModal({
      ...dealModal,
      contactId: c.id,
      contactName: c.name,
      companyName: dealModal.companyName || c.companyOrCity || '',
      contactPhone: c.phone || '',
      contactEmail: c.email || '',
      conversationId:
        dealModal.conversationId || c.conversationId || linkedConv?.id || '',
      title:
        dealModal.title ||
        `${c.companyOrCity || c.name} — Pocket Desk Plan`,
    });
  }

  function handleSaveDeal(e: React.FormEvent) {
    e.preventDefault();
    if (!dealModal || !dealModal.title.trim()) {
      pushToast({ tone: 'warning', title: 'Enter a deal title' });
      return;
    }
    const tags = dealModal.tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const numVal = Math.max(0, Number(dealModal.value) || 0);
    const targetPipe = pipelines.find((p) => p.id === dealModal.pipelineId);
    const targetStage = targetPipe?.stages.find(
      (s) => s.id === dealModal.stageId
    );
    const finalStatus: DealStatus = targetStage?.isWonStage
      ? 'won'
      : targetStage?.isLostStage
      ? 'lost'
      : dealModal.status;

    if (dealModal.id) {
      dataService.updatePipelineDeal(tenant.id, dealModal.id, {
        pipelineId: dealModal.pipelineId,
        stageId: dealModal.stageId,
        title: dealModal.title.trim(),
        companyName: dealModal.companyName.trim() || undefined,
        contactId: dealModal.contactId || undefined,
        contactName: dealModal.contactName.trim() || undefined,
        contactPhone: dealModal.contactPhone.trim() || undefined,
        contactEmail: dealModal.contactEmail.trim() || undefined,
        conversationId: dealModal.conversationId || undefined,
        value: numVal,
        status: finalStatus,
        source: dealModal.source,
        assignedTo: dealModal.assignedTo || undefined,
        expectedCloseDate: dealModal.expectedCloseDate || undefined,
        tags,
        notes: dealModal.notes.trim() || undefined,
        priority: dealModal.priority,
        lostReason:
          finalStatus === 'lost'
            ? dealModal.lostReason.trim() || undefined
            : undefined,
      });
      pushToast({ title: `Updated "${dealModal.title.trim()}"` });
    } else {
      dataService.createPipelineDeal(tenant.id, {
        pipelineId: dealModal.pipelineId,
        stageId: dealModal.stageId,
        title: dealModal.title.trim(),
        companyName: dealModal.companyName.trim() || undefined,
        contactId: dealModal.contactId || undefined,
        contactName: dealModal.contactName.trim() || undefined,
        contactPhone: dealModal.contactPhone.trim() || undefined,
        contactEmail: dealModal.contactEmail.trim() || undefined,
        conversationId: dealModal.conversationId || undefined,
        value: numVal,
        status: finalStatus,
        source: dealModal.source,
        assignedTo: dealModal.assignedTo || undefined,
        expectedCloseDate: dealModal.expectedCloseDate || undefined,
        tags,
        notes: dealModal.notes.trim() || undefined,
        priority: dealModal.priority,
      });
      pushToast({
        title: `Added deal "${dealModal.title.trim()}"`,
        description: `${formatMoney(numVal, targetPipe?.currency)} → ${
          targetStage?.name || 'Stage'
        }`,
      });
    }
    if (dealModal.pipelineId !== activePipelineId) {
      setActivePipelineId(dealModal.pipelineId);
    }
    setDealModal(null);
  }

  function handleMoveDealStage(dealId: string, targetStageId: string) {
    const deal = allTenantDeals.find((d) => d.id === dealId);
    if (!deal || deal.stageId === targetStageId) return;
    const targetStage = stageById.get(targetStageId);
    dataService.movePipelineDeal(tenant.id, dealId, targetStageId);
    if (targetStage) {
      pushToast({
        title: targetStage.isWonStage
          ? `Closed Won: ${deal.title}`
          : targetStage.isLostStage
          ? `Moved to ${targetStage.name}`
          : `Moved to ${targetStage.name}`,
        description: targetStage.isWonStage
          ? formatMoney(deal.value, activePipeline?.currency)
          : undefined,
      });
    }
  }

  function handleCreatePipeline(e: React.FormEvent) {
    e.preventDefault();
    if (!newPipelineName.trim()) {
      pushToast({ tone: 'warning', title: 'Enter a pipeline name' });
      return;
    }
    const tpl =
      PIPELINE_TEMPLATES.find((t) => t.id === newPipelineTemplate) ||
      PIPELINE_TEMPLATES[0];
    const created = dataService.createSalesPipeline(tenant.id, {
      name: newPipelineName.trim(),
      description: newPipelineDesc.trim() || undefined,
      currency: newPipelineCurrency,
      stages: tpl.stages(),
    });
    setActivePipelineId(created.id);
    setNewPipelineModalOpen(false);
    setNewPipelineName('');
    setNewPipelineDesc('');
    pushToast({
      title: `Created pipeline "${created.name}"`,
      description: `${created.stages.length} stages ready.`,
    });
  }

  function openManageStagesModal() {
    if (!activePipeline) return;
    setEditPipeName(activePipeline.name);
    setEditPipeDesc(activePipeline.description || '');
    setEditPipeCurrency((activePipeline.currency as 'CAD' | 'USD') || 'CAD');
    setEditStages(activePipeline.stages.map((s) => ({ ...s })));
    setManageModalOpen(true);
  }

  function handleSavePipelineSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!activePipeline) return;
    const cleaned = editStages
      .map((s) => ({
        ...s,
        name: s.name.trim() || 'Stage',
        probability: Math.max(0, Math.min(100, Number(s.probability) || 0)),
      }));
    if (cleaned.length === 0) {
      pushToast({ tone: 'warning', title: 'Keep at least 1 stage' });
      return;
    }
    dataService.updateSalesPipeline(tenant.id, activePipeline.id, {
      name: editPipeName.trim() || activePipeline.name,
      description: editPipeDesc.trim() || undefined,
      currency: editPipeCurrency,
      stages: cleaned,
    });
    setManageModalOpen(false);
    pushToast({ title: 'Pipeline & stages saved' });
  }

  function executeConfirmDelete() {
    if (!pendingConfirm) return;
    if (pendingConfirm.kind === 'deals') {
      const removed = dataService.deletePipelineDeals(
        tenant.id,
        pendingConfirm.ids
      );
      setSelectedDealIds((prev) =>
        prev.filter((id) => !pendingConfirm.ids.includes(id))
      );
      if (dealModal?.id && pendingConfirm.ids.includes(dealModal.id)) {
        setDealModal(null);
      }
      pushToast({
        title: `Deleted ${removed} deal${removed === 1 ? '' : 's'}`,
      });
    } else if (pendingConfirm.kind === 'pipeline') {
      const deletedName = pendingConfirm.pipeline.name;
      dataService.deleteSalesPipeline(tenant.id, pendingConfirm.pipeline.id);
      setManageModalOpen(false);
      setPendingConfirm(null);
      pushToast({ title: `Deleted pipeline "${deletedName}"` });
      return;
    }
    setPendingConfirm(null);
  }

  const modalPipeline =
    pipelines.find((p) => p.id === dealModal?.pipelineId) || activePipeline;

  return (
    <div className="space-y-5">
      {/* Header & Multi-Pipeline Switcher */}
      <div className="os-panel p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-sky-500/12 border border-sky-400/25 flex items-center justify-center">
                <Kanban className="w-4 h-4 text-sky-400" />
              </span>
              <h1 className="font-display text-xl font-bold tracking-[-0.02em] text-slate-50">
                Sales Pipelines
              </h1>
              <span className="font-mono-num text-[10px] uppercase px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.1] text-slate-300">
                {pipelines.length} {pipelines.length === 1 ? 'Pipeline' : 'Pipelines'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {activePipeline?.description ||
                'Manage multiple sales pipelines, custom stages, deal values, and weighted forecasts.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setNewPipelineModalOpen(true)}
              className="pd-btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-sky-400" />
              New Pipeline
            </button>
            {activePipeline && (
              <button
                type="button"
                onClick={openManageStagesModal}
                className="pd-btn-secondary px-3 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                Manage Stages
              </button>
            )}
            <button
              type="button"
              disabled={!activePipeline}
              onClick={() => openNewDealModal()}
              className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              New Deal
            </button>
          </div>
        </div>

        {/* Multi-Pipeline Pill Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.06]">
          {pipelines.map((p) => {
            const isActive = activePipeline?.id === p.id;
            const pDeals = allTenantDeals.filter((d) => d.pipelineId === p.id);
            const openVal = pDeals
              .filter((d) => d.status === 'open')
              .reduce((sum, d) => sum + d.value, 0);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePipelineId(p.id)}
                className={`relative px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-200 bg-[#07080C] border border-white/[0.06]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activePipelineTab"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-sky-500/20 to-blue-600/15 border border-sky-400/40"
                  />
                )}
                <span className="relative z-10 font-semibold">{p.name}</span>
                <span className="relative z-10 font-mono-num text-[10px] px-1.5 py-0.5 rounded-md bg-white/[0.06] text-slate-300 tabular-nums">
                  {pDeals.length}
                </span>
                {openVal > 0 && (
                  <span className="relative z-10 font-mono-num text-[10px] text-emerald-400 tabular-nums">
                    {formatMoney(openVal, p.currency)}
                  </span>
                )}
              </button>
            );
          })}
          {pipelines.length === 0 && (
            <p className="text-xs text-slate-500">
              No pipelines yet — click <strong className="text-slate-200">New Pipeline</strong> to create your first one.
            </p>
          )}
        </div>
      </div>

      {activePipeline && (
        <>
          {/* 4-Card KPI Summary */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="os-panel p-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Open Pipeline</span>
                <DollarSign className="w-3.5 h-3.5 text-sky-400" />
              </div>
              <p className="font-mono-num text-2xl font-bold text-slate-50 tabular-nums">
                {formatMoney(metrics.openValue, activePipeline.currency)}
              </p>
              <p className="font-mono-num text-[11px] text-slate-500 tabular-nums">
                {metrics.openCount} open deal{metrics.openCount === 1 ? '' : 's'}
              </p>
            </div>
            <div className="os-panel p-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Weighted Forecast</span>
                <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
              </div>
              <p className="font-mono-num text-2xl font-bold text-sky-300 tabular-nums">
                {formatMoney(metrics.weightedValue, activePipeline.currency)}
              </p>
              <p className="font-mono-num text-[11px] text-slate-500">
                Adjusted by stage probability
              </p>
            </div>
            <div className="os-panel p-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Closed Won</span>
                <Trophy className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <p className="font-mono-num text-2xl font-bold text-emerald-400 tabular-nums">
                {formatMoney(metrics.wonValue, activePipeline.currency)}
              </p>
              <p className="font-mono-num text-[11px] text-slate-500 tabular-nums">
                {metrics.wonCount} won · {metrics.lostCount} lost
              </p>
            </div>
            <div className="os-panel p-4 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Win Rate</span>
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <p className="font-mono-num text-2xl font-bold text-slate-50 tabular-nums">
                {metrics.winRate}%
              </p>
              <p className="font-mono-num text-[11px] text-slate-500 tabular-nums">
                {metrics.totalCount} total in pipeline
              </p>
            </div>
          </div>

          {/* Search, Filters & View Switcher */}
          <div className="os-panel p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search deals, companies, tags..."
                  className="os-input w-full pl-8 pr-3 py-1.5 text-xs"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | DealStatus)
                }
                aria-label="Filter by deal status"
                className="os-input px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="open">Open</option>
                <option value="won">Won</option>
                <option value="lost">Lost</option>
              </select>

              <select
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
                aria-label="Filter by owner"
                className="os-input px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Owners</option>
                {ownerOptions.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as
                      | 'newest'
                      | 'value_desc'
                      | 'close_date'
                      | 'stale'
                  )
                }
                aria-label="Sort deals"
                className="os-input px-2.5 py-1.5 text-xs"
              >
                <option value="newest">Sort: Newest</option>
                <option value="value_desc">Sort: Highest Value</option>
                <option value="close_date">Sort: Close Date</option>
                <option value="stale">Sort: Longest in Stage</option>
              </select>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-[#07080C] border border-white/[0.07]">
              {(
                [
                  { id: 'board', label: 'Board', icon: Kanban },
                  { id: 'list', label: 'List', icon: List },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = viewMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={`relative px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="pipelineViewMode"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-[#11131B] border border-sky-400/35"
                      />
                    )}
                    <Icon className="relative z-10 w-3.5 h-3.5" />
                    <span className="relative z-10">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* KANBAN BOARD VIEW */}
          {viewMode === 'board' ? (
            <div className="flex gap-3.5 overflow-x-auto pb-4 -mx-1 px-1">
              {activePipeline.stages.map((stage, sIdx) => {
                const style = STAGE_COLOR_STYLES[stage.color] || STAGE_COLOR_STYLES.sky;
                const colDeals = filteredDeals.filter(
                  (d) => d.stageId === stage.id
                );
                const colSum = colDeals.reduce((sum, d) => sum + d.value, 0);
                const isDropTarget = dropStageId === stage.id;
                const prevStage = activePipeline.stages[sIdx - 1];
                const nextStage = activePipeline.stages[sIdx + 1];

                return (
                  <div
                    key={stage.id}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dropStageId !== stage.id) setDropStageId(stage.id);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                        setDropStageId(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const dragged =
                        e.dataTransfer.getData('text/plain') || dragDealId;
                      if (dragged) handleMoveDealStage(dragged, stage.id);
                      setDragDealId(null);
                      setDropStageId(null);
                    }}
                    className={`w-[300px] shrink-0 rounded-2xl bg-[#07080C] border transition-colors flex flex-col min-h-[420px] ${
                      isDropTarget
                        ? 'border-sky-400/70 ring-2 ring-sky-500/20 bg-[#0C1220]'
                        : 'border-white/[0.07]'
                    }`}
                  >
                    {/* Top accent bar */}
                    <div className={`h-1 rounded-t-2xl ${style.bar}`} />

                    {/* Column header */}
                    <div className="p-3.5 border-b border-white/[0.06] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${style.dot}`} />
                          <h3 className="text-xs font-bold text-slate-100 truncate">
                            {stage.name}
                          </h3>
                          <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-white/[0.05] text-slate-400 tabular-nums">
                            {colDeals.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openNewDealModal(stage.id)}
                          title={`Add deal to ${stage.name}`}
                          className="p-1 rounded-lg hover:bg-white/[0.08] text-slate-400 hover:text-sky-300 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-mono-num tabular-nums">
                        <span className="text-emerald-400 font-semibold">
                          {formatMoney(colSum, activePipeline.currency)}
                        </span>
                        <span className="text-slate-500">
                          {stage.probability}% prob
                        </span>
                      </div>
                    </div>

                    {/* Cards */}
                    <div className="p-2.5 space-y-2.5 flex-1">
                      {colDeals.map((deal) => {
                        const age = daysSince(deal.stageEnteredAt);
                        return (
                          <div
                            key={deal.id}
                            draggable
                            onDragStart={(e) => {
                              setDragDealId(deal.id);
                              e.dataTransfer.setData('text/plain', deal.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDragDealId(null);
                              setDropStageId(null);
                            }}
                            className={`group rounded-xl bg-[#0A0B10] border border-white/[0.08] hover:border-[#00E5FF]/45 p-3 space-y-2.5 cursor-grab active:cursor-grabbing transition-all ${
                              dragDealId === deal.id ? 'opacity-45 scale-[0.98]' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openEditDealModal(deal)}
                                className="text-left flex-1 min-w-0 cursor-pointer"
                              >
                                <div className="flex items-center gap-1.5">
                                  {deal.priority === 'high' && (
                                    <span
                                      title="High priority"
                                      className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"
                                    />
                                  )}
                                  <p className="text-xs font-semibold text-slate-100 leading-snug line-clamp-2">
                                    {deal.title}
                                  </p>
                                </div>
                              </button>
                              <GripVertical className="w-3.5 h-3.5 text-slate-600 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>

                            {(deal.companyName || deal.contactName) && (
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                                <Building2 className="w-3 h-3 shrink-0 text-slate-500" />
                                <span className="truncate">
                                  {deal.companyName || deal.contactName}
                                  {deal.companyName && deal.contactName
                                    ? ` · ${deal.contactName}`
                                    : ''}
                                </span>
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-num text-sm font-bold text-emerald-400 tabular-nums">
                                {formatMoney(deal.value, activePipeline.currency)}
                              </span>
                              <span className="font-mono-num text-[10px] text-slate-500 tabular-nums">
                                {age}d in stage
                              </span>
                            </div>

                            {/* Badges / Tags */}
                            <div className="flex flex-wrap items-center gap-1">
                              {deal.source && (
                                <span className="text-[9.5px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.07] text-slate-400">
                                  {deal.source}
                                </span>
                              )}
                              {deal.status !== 'open' && (
                                <span
                                  className={`text-[9.5px] font-mono-num uppercase px-1.5 py-0.5 rounded border ${
                                    deal.status === 'won'
                                      ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                                      : 'bg-rose-500/12 border-rose-500/30 text-rose-300'
                                  }`}
                                >
                                  {deal.status}
                                </span>
                              )}
                              {(deal.tags || []).slice(0, 2).map((t) => (
                                <span
                                  key={t}
                                  className="text-[9.5px] px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-400/20 text-sky-300"
                                >
                                  #{t}
                                </span>
                              ))}
                            </div>

                            {/* Card footer actions */}
                            <div className="pt-2 border-t border-white/[0.05] flex items-center justify-between gap-1">
                              <div className="flex items-center gap-1 text-[10px] text-slate-500 truncate">
                                <User className="w-3 h-3 shrink-0" />
                                <span className="truncate">
                                  {deal.assignedTo || 'Unassigned'}
                                </span>
                              </div>
                              <div className="flex items-center gap-0.5">
                                {prevStage && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleMoveDealStage(deal.id, prevStage.id)
                                    }
                                    title={`Move left to ${prevStage.name}`}
                                    className="p-1 rounded hover:bg-white/[0.08] text-slate-500 hover:text-slate-200 cursor-pointer"
                                  >
                                    <ArrowLeft className="w-3 h-3" />
                                  </button>
                                )}
                                {nextStage && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleMoveDealStage(deal.id, nextStage.id)
                                    }
                                    title={`Move right to ${nextStage.name}`}
                                    className="p-1 rounded hover:bg-white/[0.08] text-slate-500 hover:text-slate-200 cursor-pointer"
                                  >
                                    <ArrowRight className="w-3 h-3" />
                                  </button>
                                )}
                                {deal.conversationId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      router.push(
                                        `/hq/outreach?conv=${encodeURIComponent(
                                          deal.conversationId!
                                        )}`
                                      )
                                    }
                                    title="Open chat thread"
                                    className="p-1 rounded hover:bg-sky-500/15 text-slate-500 hover:text-sky-300 cursor-pointer"
                                  >
                                    <MessageSquare className="w-3 h-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openEditDealModal(deal)}
                                  title="Edit deal"
                                  className="p-1 rounded hover:bg-white/[0.08] text-slate-500 hover:text-slate-200 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingConfirm({
                                      kind: 'deals',
                                      ids: [deal.id],
                                      label: deal.title,
                                    })
                                  }
                                  title="Delete deal"
                                  className="p-1 rounded hover:bg-red-500/15 text-slate-500 hover:text-red-300 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {colDeals.length === 0 && (
                        <button
                          type="button"
                          onClick={() => openNewDealModal(stage.id)}
                          className="w-full py-6 rounded-xl border border-dashed border-white/[0.08] hover:border-[#00E5FF]/40 text-[11px] text-slate-500 hover:text-sky-300 transition-colors cursor-pointer"
                        >
                          Drop deal here or + Add
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* TABLE / LIST VIEW */
            <div className="os-panel overflow-hidden">
              {selectedDealIds.length > 0 && (
                <div className="px-4 py-2.5 bg-sky-500/10 border-b border-sky-400/25 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-sky-200">
                    {selectedDealIds.length} selected
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const targetStageId = e.target.value;
                        if (!targetStageId) return;
                        for (const id of selectedDealIds) {
                          dataService.movePipelineDeal(
                            tenant.id,
                            id,
                            targetStageId
                          );
                        }
                        pushToast({
                          title: `Moved ${selectedDealIds.length} deals`,
                        });
                        setSelectedDealIds([]);
                        e.target.value = '';
                      }}
                      className="os-input px-2 py-1 text-[11px]"
                    >
                      <option value="">Move to stage...</option>
                      {activePipeline.stages.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setPendingConfirm({
                          kind: 'deals',
                          ids: selectedDealIds,
                          label: `${selectedDealIds.length} selected deals`,
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-[11px] font-semibold text-red-200 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete Selected
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDealIds([])}
                      className="px-2 py-1 rounded-lg bg-white/[0.06] text-[11px] text-slate-300 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/[0.07] bg-[#07080C] text-[10px] font-mono-num uppercase tracking-wider text-slate-500">
                      <th className="py-3 pl-4 pr-2 w-8">
                        <button
                          type="button"
                          aria-label="Select all deals"
                          onClick={() =>
                            setSelectedDealIds(
                              selectedDealIds.length === filteredDeals.length
                                ? []
                                : filteredDeals.map((d) => d.id)
                            )
                          }
                          className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${
                            filteredDeals.length > 0 &&
                            selectedDealIds.length === filteredDeals.length
                              ? 'bg-sky-500 border-sky-400 text-slate-950'
                              : 'border-white/20 text-transparent'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-3">Deal / Company</th>
                      <th className="py-3 px-3">Stage</th>
                      <th className="py-3 px-3 text-right">Value</th>
                      <th className="py-3 px-3 text-right">Weighted</th>
                      <th className="py-3 px-3">Owner</th>
                      <th className="py-3 px-3">Close Date</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 pl-3 pr-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {filteredDeals.map((deal) => {
                      const stage = stageById.get(deal.stageId);
                      const weighted =
                        deal.status === 'won'
                          ? deal.value
                          : deal.status === 'lost'
                          ? 0
                          : (deal.value * (stage?.probability ?? 25)) / 100;
                      const checked = selectedDealIds.includes(deal.id);
                      return (
                        <tr
                          key={deal.id}
                          className="hover:bg-white/[0.025] transition-colors"
                        >
                          <td className="py-3 pl-4 pr-2">
                            <button
                              type="button"
                              aria-label={`Select ${deal.title}`}
                              onClick={() =>
                                setSelectedDealIds((prev) =>
                                  prev.includes(deal.id)
                                    ? prev.filter((id) => id !== deal.id)
                                    : [...prev, deal.id]
                                )
                              }
                              className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${
                                checked
                                  ? 'bg-sky-500 border-sky-400 text-slate-950'
                                  : 'border-white/20 text-transparent'
                              }`}
                            >
                              <Check className="w-3 h-3" />
                            </button>
                          </td>
                          <td className="py-3 px-3">
                            <button
                              type="button"
                              onClick={() => openEditDealModal(deal)}
                              className="text-left cursor-pointer group"
                            >
                              <p className="font-semibold text-slate-100 group-hover:text-sky-300">
                                {deal.title}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {deal.companyName || deal.contactName || '—'}
                              </p>
                            </button>
                          </td>
                          <td className="py-3 px-3">
                            <select
                              value={deal.stageId}
                              onChange={(e) =>
                                handleMoveDealStage(deal.id, e.target.value)
                              }
                              className="os-input px-2 py-1 text-[11px]"
                            >
                              {activePipeline.stages.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num font-semibold text-emerald-400 tabular-nums">
                            {formatMoney(deal.value, activePipeline.currency)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono-num text-slate-300 tabular-nums">
                            {formatMoney(weighted, activePipeline.currency)}
                          </td>
                          <td className="py-3 px-3 text-slate-300">
                            {deal.assignedTo || 'Unassigned'}
                          </td>
                          <td className="py-3 px-3 font-mono-num text-[11px] text-slate-400 tabular-nums">
                            {deal.expectedCloseDate || '—'}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full border ${
                                deal.status === 'won'
                                  ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                                  : deal.status === 'lost'
                                  ? 'bg-rose-500/12 border-rose-500/30 text-rose-300'
                                  : 'bg-sky-500/12 border-sky-400/30 text-sky-300'
                              }`}
                            >
                              {deal.status}
                            </span>
                          </td>
                          <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditDealModal(deal)}
                                className="p-1.5 rounded-lg hover:bg-white/[0.08] text-slate-400 hover:text-slate-100 cursor-pointer"
                                title="Edit deal"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingConfirm({
                                    kind: 'deals',
                                    ids: [deal.id],
                                    label: deal.title,
                                  })
                                }
                                className="p-1.5 rounded-lg hover:bg-red-500/15 text-slate-400 hover:text-red-300 cursor-pointer"
                                title="Delete deal"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredDeals.length === 0 && (
                      <tr>
                        <td
                          colSpan={9}
                          className="py-10 text-center text-xs text-slate-500"
                        >
                          No deals match your current filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* NEW / EDIT DEAL MODAL */}
      {dealModal && (
        <div
          className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setDealModal(null)}
        >
          <form
            onSubmit={handleSaveDeal}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl hq-glass-popover p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-50">
                {dealModal.id ? 'Edit Deal' : 'New Sales Deal'}
              </h2>
              <button
                type="button"
                onClick={() => setDealModal(null)}
                aria-label="Close deal modal"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">
                  Deal Title *
                </label>
                <input
                  type="text"
                  required
                  value={dealModal.title}
                  onChange={(e) =>
                    setDealModal({ ...dealModal, title: e.target.value })
                  }
                  placeholder="Summit Detailing — Full OS Plan"
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Pipeline
                </label>
                <select
                  value={dealModal.pipelineId}
                  onChange={(e) => {
                    const nextPipe = pipelines.find(
                      (p) => p.id === e.target.value
                    );
                    setDealModal({
                      ...dealModal,
                      pipelineId: e.target.value,
                      stageId: nextPipe?.stages[0]?.id || '',
                    });
                  }}
                  className="os-input w-full px-3 py-2 text-xs"
                >
                  {pipelines.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Stage
                </label>
                <select
                  value={dealModal.stageId}
                  onChange={(e) =>
                    setDealModal({ ...dealModal, stageId: e.target.value })
                  }
                  className="os-input w-full px-3 py-2 text-xs"
                >
                  {(modalPipeline?.stages || []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.probability}%)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Deal Value ({modalPipeline?.currency || 'CAD'})
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={dealModal.value}
                  onChange={(e) =>
                    setDealModal({ ...dealModal, value: e.target.value })
                  }
                  className="os-input w-full px-3 py-2 font-mono-num text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Company / Business Name
                </label>
                <input
                  type="text"
                  value={dealModal.companyName}
                  onChange={(e) =>
                    setDealModal({ ...dealModal, companyName: e.target.value })
                  }
                  placeholder="Summit Mobile Detailing"
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1.5">
                  <Users className="w-3 h-3 text-sky-400" />
                  Link Existing Contact (optional)
                </label>
                <select
                  value={dealModal.contactId}
                  onChange={(e) => handlePickContactInModal(e.target.value)}
                  className="os-input w-full px-3 py-2 text-xs"
                >
                  <option value="">— No linked contact —</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.companyOrCity ? ` (${c.companyOrCity})` : ''}
                      {c.phone ? ` · ${c.phone}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Contact Name
                </label>
                <input
                  type="text"
                  value={dealModal.contactName}
                  onChange={(e) =>
                    setDealModal({ ...dealModal, contactName: e.target.value })
                  }
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Contact Phone / Email
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="tel"
                    placeholder="Phone"
                    value={dealModal.contactPhone}
                    onChange={(e) =>
                      setDealModal({
                        ...dealModal,
                        contactPhone: e.target.value,
                      })
                    }
                    className="os-input w-full px-2.5 py-2 font-mono-num text-[11px]"
                  />
                  <input
                    type="email"
                    placeholder="Email"
                    value={dealModal.contactEmail}
                    onChange={(e) =>
                      setDealModal({
                        ...dealModal,
                        contactEmail: e.target.value,
                      })
                    }
                    className="os-input w-full px-2.5 py-2 font-mono-num text-[11px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Owner / Rep
                </label>
                <select
                  value={dealModal.assignedTo}
                  onChange={(e) =>
                    setDealModal({ ...dealModal, assignedTo: e.target.value })
                  }
                  className="os-input w-full px-3 py-2 text-xs"
                >
                  {ownerOptions.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                  <option value="">Unassigned</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Source &amp; Priority
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={dealModal.source}
                    onChange={(e) =>
                      setDealModal({ ...dealModal, source: e.target.value })
                    }
                    className="os-input w-full px-2.5 py-2 text-xs"
                  >
                    {DEAL_SOURCES.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </select>
                  <select
                    value={dealModal.priority}
                    onChange={(e) =>
                      setDealModal({
                        ...dealModal,
                        priority: e.target.value as 'low' | 'normal' | 'high',
                      })
                    }
                    className="os-input w-full px-2.5 py-2 text-xs"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-slate-500" />
                  Expected Close Date
                </label>
                <input
                  type="date"
                  value={dealModal.expectedCloseDate}
                  onChange={(e) =>
                    setDealModal({
                      ...dealModal,
                      expectedCloseDate: e.target.value,
                    })
                  }
                  className="os-input w-full px-3 py-2 font-mono-num text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1 flex items-center gap-1">
                  <Tag className="w-3 h-3 text-slate-500" />
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={dealModal.tagsText}
                  onChange={(e) =>
                    setDealModal({ ...dealModal, tagsText: e.target.value })
                  }
                  placeholder="calgary, detailing, hot"
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={dealModal.notes}
                  onChange={(e) =>
                    setDealModal({ ...dealModal, notes: e.target.value })
                  }
                  placeholder="Discovery notes, objections, next follow-up..."
                  className="os-input w-full px-3 py-2 text-xs resize-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.07]">
              <div className="flex items-center gap-2">
                {dealModal.id && (
                  <button
                    type="button"
                    onClick={() =>
                      setPendingConfirm({
                        kind: 'deals',
                        ids: [dealModal.id!],
                        label: dealModal.title || 'this deal',
                      })
                    }
                    className="px-3 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-xs font-semibold text-red-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                )}
                {dealModal.contactId && (
                  <button
                    type="button"
                    onClick={() => {
                      setDealModal(null);
                      router.push(`/hq/contacts/${dealModal.contactId}`);
                    }}
                    className="pd-btn-secondary px-3 py-2 rounded-xl text-xs cursor-pointer"
                  >
                    View Contact
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDealModal(null)}
                  className="pd-btn-secondary px-4 py-2 rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {dealModal.id ? 'Save Changes' : 'Create Deal'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* NEW PIPELINE MODAL */}
      {newPipelineModalOpen && (
        <div
          className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setNewPipelineModalOpen(false)}
        >
          <form
            onSubmit={handleCreatePipeline}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl hq-glass-popover p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-50">
                Create New Sales Pipeline
              </h2>
              <button
                type="button"
                onClick={() => setNewPipelineModalOpen(false)}
                aria-label="Close new pipeline modal"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Pipeline Name *
                </label>
                <input
                  type="text"
                  required
                  value={newPipelineName}
                  onChange={(e) => setNewPipelineName(e.target.value)}
                  placeholder="e.g. Calgary Detailing Outbound"
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Description
                  </label>
                  <input
                    type="text"
                    value={newPipelineDesc}
                    onChange={(e) => setNewPipelineDesc(e.target.value)}
                    placeholder="Optional short goal for this pipeline"
                    className="os-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Currency
                  </label>
                  <select
                    value={newPipelineCurrency}
                    onChange={(e) =>
                      setNewPipelineCurrency(e.target.value as 'CAD' | 'USD')
                    }
                    className="os-input w-full px-3 py-2 font-mono-num text-xs"
                  >
                    <option value="CAD">CAD ($)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] text-slate-400">
                  Stage Template
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {PIPELINE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setNewPipelineTemplate(tpl.id)}
                      className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
                        newPipelineTemplate === tpl.id
                          ? 'bg-[#11131B] border-sky-400/45 text-white'
                          : 'bg-[#07080C] border-white/[0.07] text-slate-400 hover:border-white/[0.15]'
                      }`}
                    >
                      <p className="text-xs font-semibold">{tpl.label}</p>
                      <p className="text-[10.5px] text-slate-500 mt-0.5">
                        {tpl.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.07]">
              <button
                type="button"
                onClick={() => setNewPipelineModalOpen(false)}
                className="pd-btn-secondary px-4 py-2 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Create Pipeline
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MANAGE PIPELINE & STAGES MODAL */}
      {manageModalOpen && activePipeline && (
        <div
          className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setManageModalOpen(false)}
        >
          <form
            onSubmit={handleSavePipelineSettings}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl hq-glass-popover p-6 space-y-4 my-8"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-50">
                Manage Pipeline &amp; Stages
              </h2>
              <button
                type="button"
                onClick={() => setManageModalOpen(false)}
                aria-label="Close stages modal"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">
                  Pipeline Name
                </label>
                <input
                  type="text"
                  required
                  value={editPipeName}
                  onChange={(e) => setEditPipeName(e.target.value)}
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Currency
                </label>
                <select
                  value={editPipeCurrency}
                  onChange={(e) =>
                    setEditPipeCurrency(e.target.value as 'CAD' | 'USD')
                  }
                  className="os-input w-full px-3 py-2 font-mono-num text-xs"
                >
                  <option value="CAD">CAD ($)</option>
                  <option value="USD">USD ($)</option>
                </select>
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() =>
                    setEditStages((prev) => [
                      ...prev,
                      {
                        id: makeStageId(),
                        name: `Stage ${prev.length + 1}`,
                        probability: 50,
                        color: 'sky',
                      },
                    ])
                  }
                  className="w-full py-2 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-200 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Stage
                </button>
              </div>
              <div className="sm:col-span-4">
                <input
                  type="text"
                  value={editPipeDesc}
                  onChange={(e) => setEditPipeDesc(e.target.value)}
                  placeholder="Optional pipeline description..."
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
              {editStages.map((stg, idx) => (
                <div
                  key={stg.id}
                  className="rounded-xl bg-[#07080C] border border-white/[0.07] p-2.5 flex flex-wrap items-center gap-2"
                >
                  <div className="flex flex-col gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        setEditStages((prev) => {
                          const next = [...prev];
                          [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                          return next;
                        });
                      }}
                      className="text-slate-500 hover:text-white disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === editStages.length - 1}
                      onClick={() => {
                        setEditStages((prev) => {
                          const next = [...prev];
                          [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                          return next;
                        });
                      }}
                      className="text-slate-500 hover:text-white disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={stg.name}
                    onChange={(e) =>
                      setEditStages((prev) =>
                        prev.map((item) =>
                          item.id === stg.id
                            ? { ...item, name: e.target.value }
                            : item
                        )
                      )
                    }
                    className="os-input flex-1 min-w-[130px] px-2.5 py-1.5 text-xs"
                  />

                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={stg.probability}
                      onChange={(e) =>
                        setEditStages((prev) =>
                          prev.map((item) =>
                            item.id === stg.id
                              ? { ...item, probability: Number(e.target.value) }
                              : item
                          )
                        )
                      }
                      className="os-input w-16 px-2 py-1.5 font-mono-num text-xs text-right"
                    />
                    <span className="text-[11px] font-mono-num text-slate-500">
                      %
                    </span>
                  </div>

                  <select
                    value={stg.color}
                    onChange={(e) =>
                      setEditStages((prev) =>
                        prev.map((item) =>
                          item.id === stg.id
                            ? {
                                ...item,
                                color: e.target.value as PipelineStageColor,
                              }
                            : item
                        )
                      )
                    }
                    className="os-input px-2 py-1.5 text-[11px]"
                  >
                    {(Object.keys(STAGE_COLOR_STYLES) as PipelineStageColor[]).map(
                      (c) => (
                        <option key={c} value={c}>
                          {STAGE_COLOR_STYLES[c].label}
                        </option>
                      )
                    )}
                  </select>

                  <select
                    value={
                      stg.isWonStage ? 'won' : stg.isLostStage ? 'lost' : 'open'
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setEditStages((prev) =>
                        prev.map((item) =>
                          item.id === stg.id
                            ? {
                                ...item,
                                isWonStage: val === 'won',
                                isLostStage: val === 'lost',
                                probability:
                                  val === 'won'
                                    ? 100
                                    : val === 'lost'
                                    ? 0
                                    : item.probability,
                              }
                            : item
                        )
                      );
                    }}
                    className="os-input px-2 py-1.5 text-[11px]"
                  >
                    <option value="open">Open Stage</option>
                    <option value="won">Won Stage</option>
                    <option value="lost">Lost Stage</option>
                  </select>

                  <button
                    type="button"
                    disabled={editStages.length <= 1}
                    onClick={() =>
                      setEditStages((prev) =>
                        prev.filter((item) => item.id !== stg.id)
                      )
                    }
                    title="Remove stage"
                    className="p-1.5 rounded-lg hover:bg-red-500/15 text-slate-500 hover:text-red-300 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/[0.07]">
              <button
                type="button"
                onClick={() =>
                  setPendingConfirm({
                    kind: 'pipeline',
                    pipeline: activePipeline,
                  })
                }
                className="px-3 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-xs font-semibold text-red-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Pipeline
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setManageModalOpen(false)}
                  className="pd-btn-secondary px-4 py-2 rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Save Pipeline
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* CONFIRM DELETE MODAL */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-[105] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPendingConfirm(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl hq-glass-popover border-red-500/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-red-400" />
                {pendingConfirm.kind === 'pipeline'
                  ? 'Delete Pipeline?'
                  : `Delete ${pendingConfirm.ids.length === 1 ? 'Deal' : `${pendingConfirm.ids.length} Deals`}?`}
              </h3>
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                aria-label="Close confirmation modal"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {pendingConfirm.kind === 'pipeline'
                ? `This permanently deletes "${pendingConfirm.pipeline.name}" and all deals inside it. This cannot be undone.`
                : `This permanently deletes ${pendingConfirm.label}. Linked contacts and chats are kept intact.`}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="pd-btn-secondary px-4 py-2 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
              >
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
