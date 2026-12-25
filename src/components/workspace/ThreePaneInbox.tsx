'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  ArrowUpDown,
  Ban,
  BellOff,
  BellRing,
  Bot,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Filter,
  Hash,
  HelpCircle,
  ImagePlus,
  Inbox,
  Kanban,
  Languages,
  List,
  Lock,
  Mail,
  MailOpen,
  MailWarning,
  MessageSquare,
  Mic,
  MicOff,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Phone,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Slash,
  Smartphone,
  Sparkles,
  Star,
  Trash2,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { useOptionalWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';
import { AiThreadBriefBanner } from '@/components/workspace/inbox/AiThreadBriefBanner';
import {
  RichMessageBubble,
  RichSystemEventCard,
} from '@/components/workspace/inbox/RichTimelineCards';
import { RightIntelligenceRail } from '@/components/workspace/inbox/RightIntelligenceRail';
import {
  dataService,
  encodeMagicConfig,
  interpolateCustomValues,
} from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import { buildAppUrl, buildPortalUrl } from '@/lib/domains';
import { connectGoogleWorkspaceWithPopup } from '@/lib/firebase';
import { compressImageFile } from '@/lib/imageCompress';
import {
  ClientConversationStatus,
  Conversation,
  ConversationSentiment,
  EstimateInvoice,
  HQProspectStage,
  Message,
  MessageChannel,
  PhotoQuoteResult,
  Tenant,
  ThreadAiBrief,
  VoiceActionResult,
  WorkspaceView,
  ZeroOnboardingConfig,
} from '@/types/pocketdesk';

function futureIso(hoursFromNow: number): string {
  return new Date(Date.now() + hoursFromNow * 3600_000).toISOString();
}

interface ThreePaneInboxProps {
  tenant: Tenant;
  initialConversationId?: string;
  onNavigate: (view: WorkspaceView, convId?: string) => void;
  onOpenSnippetsDrawer: () => void;
}

type ChannelFilter = 'all' | 'SMS' | 'Web' | 'DM' | 'Email';
type AiModeFilter = 'all' | 'automated' | 'manual';

export function ThreePaneInbox({
  tenant,
  initialConversationId,
  onNavigate,
  onOpenSnippetsDrawer,
}: ThreePaneInboxProps) {
  const router = useRouter();
  const routeCtx = useOptionalWorkspaceRoute();
  const { db, pushToast } = usePocketDesk();
  const isHQ = tenant.id === 'hq';

  const integration = useMemo(
    () => dataService.getWorkspaceIntegration(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.workspaceIntegrations, tenant.id]
  );

  const conversations = useMemo(
    () => dataService.getConversations(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  const contacts = useMemo(
    () => dataService.getContacts(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.contacts, tenant.id]
  );

  const contactTags = useMemo(
    () => dataService.getContactTags(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.contacts, tenant.id]
  );

  const teamMembers = useMemo(
    () => dataService.getTeamMembers(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.teamMembers, tenant.id]
  );

  const agents = useMemo(
    () => dataService.getAntigravityAgents(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.antigravityAgents, tenant.id]
  );

  const workflows = useMemo(
    () => dataService.getWorkflows(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.workflows, tenant.id]
  );

  const allTasks = useMemo(
    () => dataService.getTasks(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.tasks, tenant.id]
  );

  const allAppointments = useMemo(
    () => dataService.getAppointments(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.appointments, tenant.id]
  );

  const allEstimates = useMemo(
    () => dataService.getEstimates(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.estimates, tenant.id]
  );

  const composerRef = useRef<HTMLTextAreaElement | null>(null);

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

  // Left filter sidebar & queue controls
  const [searchQuery, setSearchQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');
  const [aiModeFilter, setAiModeFilter] = useState<AiModeFilter>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [triageFilter, setTriageFilter] = useState<
    'active' | 'snoozed' | 'resolved' | 'spam' | 'all'
  >('active');
  const [sortBy, setSortBy] = useState<
    'newest' | 'oldest' | 'unread' | 'value_desc' | 'priority' | 'waiting'
  >('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [starredOnly, setStarredOnly] = useState(false);
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState<
    'all' | 'urgent' | 'high' | 'normal'
  >('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');
  const [contactTypeFilter, setContactTypeFilter] = useState<
    'all' | 'lead' | 'regular'
  >('all');
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [queueCollapsed, setQueueCollapsed] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  const [sendOnEnter, setSendOnEnter] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem('pd_inbox_send_enter');
    return saved === null ? true : saved === '1';
  });
  const [editingPhoneEmail, setEditingPhoneEmail] = useState(false);
  const [phoneDraft, setPhoneDraft] = useState('');
  const [emailDraft, setEmailDraft] = useState('');
  const [pipelineModal, setPipelineModal] = useState<{
    pipelineId: string;
    stageId: string;
    title: string;
    companyName: string;
    value: string;
  } | null>(null);
  const [clientTab, setClientTab] = useState<'all' | ClientConversationStatus>(
    'all'
  );
  const [hqTab, setHqTab] = useState<'all' | HQProspectStage>('all');
  const [hqKanbanMode, setHqKanbanMode] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    threads: true,
    ai: true,
    tags: true,
  });

  // Bulk select state
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([]);
  const [bulkTagInput, setBulkTagInput] = useState('');
  const [bulkAssignValue, setBulkAssignValue] = useState('');
  const [pendingDeleteConvs, setPendingDeleteConvs] = useState<
    Conversation[] | null
  >(null);

  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [composerChannel, setComposerChannel] = useState<MessageChannel>('SMS');
  const [emailSubject, setEmailSubject] = useState('');
  const [selectedFromEmail, setSelectedFromEmail] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [syncingVoice, setSyncingVoice] = useState(false);
  const [syncingEmail, setSyncingEmail] = useState(false);
  const [syncMenuOpen, setSyncMenuOpen] = useState(false);
  const [lastVoiceSyncAt, setLastVoiceSyncAt] = useState<string | null>(null);
  const [lastEmailSyncAt, setLastEmailSyncAt] = useState<string | null>(null);
  const [composerText, setComposerText] = useState('');
  const [aiDrafting, setAiDrafting] = useState(false);
  const [rewritingTone, setRewritingTone] = useState<string | null>(null);
  const [refreshingBrief, setRefreshingBrief] = useState(false);
  const [listeningVoice, setListeningVoice] = useState(false);
  const [voiceSuggestion, setVoiceSuggestion] = useState<
    VoiceActionResult['suggestedAction'] | null
  >(null);
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [photoQuotingMsgId, setPhotoQuotingMsgId] = useState<string | null>(null);
  const [photoQuoteBanner, setPhotoQuoteBanner] = useState<PhotoQuoteResult | null>(null);
  const [composerImage, setComposerImage] = useState<string | null>(null);
  const [showSnippetPicker, setShowSnippetPicker] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [selectedMentions, setSelectedMentions] = useState<string[]>([]);
  const [quotedMessage, setQuotedMessage] = useState<Message | null>(null);
  const [scheduleMenuOpen, setScheduleMenuOpen] = useState(false);
  const [customScheduleTime, setCustomScheduleTime] = useState('');
  const [snoozeMenuOpen, setSnoozeMenuOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraftInput, setNameDraftInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revenueDrafts, setRevenueDrafts] = useState<Record<string, string>>(
    {}
  );
  const [quickBookOpen, setQuickBookOpen] = useState(false);
  const [quickBookDate, setQuickBookDate] = useState('');

  const findLinkedContact = (conv?: Conversation) => {
    if (!conv) return undefined;
    const digits = (conv.contactPhone || '').replace(/\D+/g, '');
    return contacts.find(
      (ct) =>
        ct.conversationId === conv.id ||
        (digits.length >= 7 &&
          (ct.phone || '').replace(/\D+/g, '') === digits) ||
        (conv.contactEmail &&
          ct.email?.toLowerCase() === conv.contactEmail.toLowerCase())
    );
  };

  const [nowMs, setNowMs] = useState<number>(0);

  useEffect(() => {
    const initTimer = window.setTimeout(() => setNowMs(Date.now()), 0);
    const interval = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, []);

  const salesPipelines = useMemo(
    () => (isHQ ? dataService.getSalesPipelines(tenant.id) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isHQ, db.salesPipelines, tenant.id]
  );

  const filteredConvs = useMemo(() => {
    const priorityRank = (p?: Conversation['priority']) =>
      p === 'urgent' ? 3 : p === 'high' ? 2 : 1;

    const list = conversations.filter((c) => {
      const isSpamOrBlocked = Boolean(c.isSpam || c.blocked);
      const isSnoozed =
        Boolean(c.snoozedUntil) &&
        (!nowMs || new Date(c.snoozedUntil!).getTime() > nowMs);
      if (triageFilter === 'spam') {
        if (!isSpamOrBlocked) return false;
      } else if (triageFilter === 'active') {
        if (isSpamOrBlocked || c.resolved || isSnoozed) return false;
      } else if (triageFilter === 'snoozed') {
        if (isSpamOrBlocked || !isSnoozed) return false;
      } else if (triageFilter === 'resolved') {
        if (isSpamOrBlocked || !c.resolved) return false;
      }

      if (unreadOnly && c.unreadCount <= 0) return false;
      if (starredOnly && !c.starred) return false;
      if (pinnedOnly && !c.pinned) return false;
      if (
        priorityFilter !== 'all' &&
        (c.priority || 'normal') !== priorityFilter
      ) {
        return false;
      }
      if (assigneeFilter !== 'all') {
        if (assigneeFilter === '__unassigned__' && c.assignedTo) return false;
        if (
          assigneeFilter !== '__unassigned__' &&
          c.assignedTo !== assigneeFilter
        ) {
          return false;
        }
      }

      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        c.contactName.toLowerCase().includes(q) ||
        c.contactPhone.toLowerCase().includes(q) ||
        (c.contactEmail || '').toLowerCase().includes(q) ||
        c.requestedService.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q);
      if (!matchesQuery) return false;

      if (channelFilter !== 'all' && c.channel !== channelFilter) return false;
      if (aiModeFilter === 'automated' && !c.aiAutopilot) return false;
      if (aiModeFilter === 'manual' && c.aiAutopilot) return false;

      if (tagFilter !== 'all' || contactTypeFilter !== 'all') {
        const linked = contacts.find((ct) => {
          const d1 = (c.contactPhone || '').replace(/\D+/g, '');
          const d2 = (ct.phone || '').replace(/\D+/g, '');
          return (
            ct.conversationId === c.id ||
            (d1.length >= 7 && d1 === d2) ||
            (c.contactEmail &&
              ct.email?.toLowerCase() === c.contactEmail.toLowerCase())
          );
        });
        if (tagFilter !== 'all') {
          if (
            !linked ||
            !linked.tags.some((t) => t.toLowerCase() === tagFilter.toLowerCase())
          ) {
            return false;
          }
        }
        if (contactTypeFilter !== 'all') {
          const kind = linked?.contactType || 'lead';
          if (kind !== contactTypeFilter) return false;
        }
      }

      if (isHQ) {
        if (hqTab === 'all') return true;
        return c.prospectAudit?.stage === hqTab;
      }
      if (clientTab === 'all') return true;
      return c.status === clientTab;
    });

    return [...list].sort((a, b) => {
      if (triageFilter !== 'spam') {
        const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
        if (pinDiff !== 0) return pinDiff;
      }
      if (sortBy === 'oldest') {
        return a.lastMessageAt.localeCompare(b.lastMessageAt);
      }
      if (sortBy === 'unread') {
        const uDiff = (b.unreadCount > 0 ? 1 : 0) - (a.unreadCount > 0 ? 1 : 0);
        if (uDiff !== 0) return uDiff;
        return b.lastMessageAt.localeCompare(a.lastMessageAt);
      }
      if (sortBy === 'value_desc') {
        return (b.estimatedValue || 0) - (a.estimatedValue || 0);
      }
      if (sortBy === 'priority') {
        const pDiff = priorityRank(b.priority) - priorityRank(a.priority);
        if (pDiff !== 0) return pDiff;
        return b.lastMessageAt.localeCompare(a.lastMessageAt);
      }
      if (sortBy === 'waiting') {
        const aWait = a.status === 'needs_owner' && !a.resolved ? 1 : 0;
        const bWait = b.status === 'needs_owner' && !b.resolved ? 1 : 0;
        if (bWait !== aWait) return bWait - aWait;
        return a.lastMessageAt.localeCompare(b.lastMessageAt);
      }
      return b.lastMessageAt.localeCompare(a.lastMessageAt);
    });
  }, [
    conversations,
    triageFilter,
    nowMs,
    unreadOnly,
    starredOnly,
    pinnedOnly,
    priorityFilter,
    assigneeFilter,
    contactTypeFilter,
    sortBy,
    searchQuery,
    channelFilter,
    aiModeFilter,
    tagFilter,
    contacts,
    isHQ,
    hqTab,
    clientTab,
  ]);

  const activeConv = useMemo(
    () =>
      filteredConvs.find((c) => c.id === selectedId) ||
      conversations.find((c) => c.id === selectedId) ||
      filteredConvs[0] ||
      conversations[0],
    [filteredConvs, conversations, selectedId]
  );

  const activeContact = findLinkedContact(activeConv);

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

  const messageById = useMemo(() => {
    const map = new Map<string, Message>();
    for (const m of messages) map.set(m.id, m);
    return map;
  }, [messages]);

  const snippets = useMemo(
    () => dataService.getTextSnippets(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  const emailSenderOptions = useMemo(() => {
    const routes = dataService
      .getInboundEmailRoutes(tenant.id)
      .filter((r) => r.enabled);
    const seen = new Set<string>();
    const list: { email: string; label: string; fromName: string }[] = [];

    for (const r of routes) {
      const addr = r.address.trim().toLowerCase();
      if (!addr || seen.has(addr)) continue;
      seen.add(addr);
      const baseName = integration.gmail.fromName || tenant.name;
      const fromName =
        r.department === 'general' ? baseName : `${baseName} ${r.label}`;
      list.push({
        email: addr,
        label: `${r.label} (${addr})`,
        fromName,
      });
    }

    const connectedGmail = integration.gmail.connectedEmail?.trim().toLowerCase();
    if (connectedGmail && !seen.has(connectedGmail)) {
      seen.add(connectedGmail);
      list.push({
        email: connectedGmail,
        label: `Primary Gmail (${connectedGmail})`,
        fromName: integration.gmail.fromName || tenant.name,
      });
    }

    const fallbackTenantEmail = tenant.email?.trim().toLowerCase();
    if (fallbackTenantEmail && !seen.has(fallbackTenantEmail)) {
      seen.add(fallbackTenantEmail);
      list.push({
        email: fallbackTenantEmail,
        label: `${tenant.name} (${fallbackTenantEmail})`,
        fromName: integration.gmail.fromName || tenant.name,
      });
    }

    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.inboundEmailRoutes, tenant.id, tenant.name, tenant.email, integration.gmail.connectedEmail, integration.gmail.fromName]);

  const smartDefaultFromEmail = useMemo(() => {
    if (emailSenderOptions.length === 0) return '';
    // 1. Match latest inbound message's routed emailTo (e.g. support@getpocketdesk.ca or sales@getpocketdesk.ca)
    for (let i = messages.length - 1; i >= 0; i--) {
      const toAddr = messages[i].emailTo?.trim().toLowerCase();
      if (toAddr) {
        const match = emailSenderOptions.find((o) => o.email === toAddr);
        if (match) return match.email;
      }
    }
    // 2. Match conversation's requestedService label (e.g. Support / Sales)
    const serviceLower = (activeConv?.requestedService || '').toLowerCase();
    if (serviceLower) {
      const match = emailSenderOptions.find(
        (o) =>
          o.label.toLowerCase().startsWith(serviceLower) ||
          o.email.startsWith(`${serviceLower}@`)
      );
      if (match) return match.email;
    }
    return emailSenderOptions[0].email;
  }, [emailSenderOptions, messages, activeConv?.requestedService]);

  const effectiveFromOption = useMemo(() => {
    const chosen = selectedFromEmail
      ? emailSenderOptions.find((o) => o.email === selectedFromEmail)
      : undefined;
    if (chosen) return chosen;
    const smart = emailSenderOptions.find((o) => o.email === smartDefaultFromEmail);
    return (
      smart ||
      emailSenderOptions[0] || {
        email: integration.gmail.connectedEmail || tenant.email || '',
        label: integration.gmail.connectedEmail || tenant.email || 'Default',
        fromName: integration.gmail.fromName || tenant.name,
      }
    );
  }, [
    selectedFromEmail,
    emailSenderOptions,
    smartDefaultFromEmail,
    integration.gmail.connectedEmail,
    integration.gmail.fromName,
    tenant.email,
    tenant.name,
  ]);

  const quoteToCashEnabled = dataService.isFeatureEnabled(
    tenant.id,
    'quote_to_cash_text_to_pay'
  );

  const metrics = useMemo(() => {
    const nonSpam = conversations.filter((c) => !c.isSpam && !c.blocked);
    const unread = nonSpam.filter((c) => c.unreadCount > 0).length;
    const automated = nonSpam.filter((c) => c.aiAutopilot).length;
    const manual = nonSpam.length - automated;
    const smsCount = nonSpam.filter((c) => c.channel === 'SMS').length;
    const webCount = nonSpam.filter((c) => c.channel === 'Web').length;
    const dmCount = nonSpam.filter((c) => c.channel === 'DM').length;
    const emailCount = nonSpam.filter((c) => c.channel === 'Email').length;
    const resolvedCount = nonSpam.filter((c) => Boolean(c.resolved)).length;
    const snoozedCount = nonSpam.filter(
      (c) =>
        Boolean(c.snoozedUntil) &&
        (!nowMs || new Date(c.snoozedUntil!).getTime() > nowMs)
    ).length;
    const spamCount = conversations.filter((c) => c.isSpam || c.blocked).length;
    const starredCount = nonSpam.filter((c) => Boolean(c.starred)).length;
    const pinnedCount = nonSpam.filter((c) => Boolean(c.pinned)).length;
    return {
      unread,
      automated,
      manual,
      smsCount,
      webCount,
      dmCount,
      emailCount,
      resolvedCount,
      snoozedCount,
      spamCount,
      starredCount,
      pinnedCount,
    };
  }, [conversations, nowMs]);

  const extraFilterCount =
    (unreadOnly ? 1 : 0) +
    (starredOnly ? 1 : 0) +
    (pinnedOnly ? 1 : 0) +
    (priorityFilter !== 'all' ? 1 : 0) +
    (assigneeFilter !== 'all' ? 1 : 0) +
    (contactTypeFilter !== 'all' ? 1 : 0);

  const pinnedMessages = useMemo(
    () => messages.filter((m) => m.pinned),
    [messages]
  );

  const isRawPhoneName = (name: string) =>
    /^[\d\s()+-]{7,}$/.test((name || '').trim());

  const activeBrief: ThreadAiBrief | null = useMemo(() => {
    if (!activeConv) return null;
    if (activeConv.aiBrief) return activeConv.aiBrief;

    const lastInbound = [...messages].reverse().find((m) => m.sender === 'inbound');
    const lastCall = [...messages]
      .reverse()
      .find(
        (m) =>
          m.systemType === 'call_logged' || m.systemType === 'missed_call'
      );
    const joined = messages.map((m) => m.body.toLowerCase()).join(' ');
    const greetName = isRawPhoneName(activeConv.contactName)
      ? 'there'
      : activeConv.contactName.split(' ')[0] || 'there';

    let sentiment: ConversationSentiment = 'Warm';
    if (/asap|today|urgent|leak|emergency|broken/.test(joined)) {
      sentiment = 'Urgent';
    } else if (/price|cost|how much|quote|budget|discount/.test(joined)) {
      sentiment = 'Price Sensitive';
    } else if (/book|schedule|tomorrow|available|ready|confirm|yes/.test(joined)) {
      sentiment = 'Ready to Book';
    } else if (messages.length <= 1 || (!lastInbound && lastCall)) {
      sentiment = 'Cold';
    }

    const summary =
      messages.length === 0
        ? `New ${activeConv.channel} thread for ${activeConv.requestedService} ($${activeConv.estimatedValue.toLocaleString()} est. value). Ready for first outreach.`
        : lastInbound
        ? `${
            isRawPhoneName(activeConv.contactName)
              ? activeConv.contactPhone
              : activeConv.contactName
          } last wrote: "${lastInbound.body.slice(0, 95)}${
            lastInbound.body.length > 95 ? '…' : ''
          }" — $${activeConv.estimatedValue.toLocaleString()} est. value.`
        : lastCall
        ? `${lastCall.body.slice(0, 100)}${
            lastCall.body.length > 100 ? '…' : ''
          } No reply yet — $${activeConv.estimatedValue.toLocaleString()} est. value.`
        : `${messages.length} message${
            messages.length === 1 ? '' : 's'
          } on ${activeConv.channel} · $${activeConv.estimatedValue.toLocaleString()} est. value.`;

    let nextBestActionLabel = 'Send 2-sentence follow-up';
    let nextBestActionType: ThreadAiBrief['nextBestActionType'] =
      'prefill_followup';
    let suggestedDraft = `Hey ${greetName}! Just checking in on ${activeConv.requestedService} from ${tenant.name} — want me to hold a spot or text pricing?`;

    if (activeConv.status === 'booked') {
      nextBestActionLabel = 'Send Job Portal Link';
      nextBestActionType = 'send_portal';
      suggestedDraft = `Hey ${greetName}! Everything is confirmed for ${activeConv.requestedService}. Reach out right here anytime.`;
    } else if (sentiment === 'Ready to Book') {
      nextBestActionLabel = 'Offer Tomorrow 10 AM Slot';
      nextBestActionType = 'offer_slot';
      suggestedDraft = `Hey ${greetName}! Does tomorrow at 10:00 AM work for ${activeConv.requestedService}? Or grab a slot: ${
        tenant.customValues.booking_url || ''
      }`;
    } else if (
      sentiment === 'Price Sensitive' ||
      activeConv.status === 'estimate_sent'
    ) {
      nextBestActionLabel = `Drop $${activeConv.estimatedValue} Deposit Link`;
      nextBestActionType = 'drop_deposit';
      suggestedDraft = `Hey ${greetName}! Happy to lock in ${activeConv.requestedService} at $${activeConv.estimatedValue.toLocaleString()}. Want me to text the approval & deposit link?`;
    }

    return {
      summary,
      sentiment,
      nextBestActionLabel,
      nextBestActionType,
      suggestedDraft,
      generatedAt: activeConv.lastMessageAt,
      isFallback: true,
    };
  }, [activeConv, messages, tenant.name, tenant.customValues.booking_url]);

  const linkedPortalUrl = useMemo(() => {
    if (!activeConv) return '';
    const est = allEstimates.find(
      (e) => e.conversationId === activeConv.id && e.portalToken
    );
    if (est?.portalToken) return buildPortalUrl(est.portalToken);
    const apt = allAppointments.find(
      (a) => a.conversationId === activeConv.id && a.portalToken
    );
    if (apt?.portalToken) return buildPortalUrl(apt.portalToken);
    return tenant.customValues.booking_url || '';
  }, [activeConv, allEstimates, allAppointments, tenant.customValues.booking_url]);

  const slashCommands = useMemo(() => {
    const builtIns: {
      id: string;
      cmd: string;
      title: string;
      subtitle: string;
      run: () => void;
    }[] = [
      {
        id: 'cmd-book',
        cmd: '/book',
        title: 'Insert live booking slots',
        subtitle: 'Appends your public booking link',
        run: () => {
          setComposerChannel('SMS');
          setComposerText(
            (prev) =>
              `${prev && prev !== '/' ? `${prev.replace(/\/$/, '')} ` : ''}Grab an open slot anytime here: ${
                tenant.customValues.booking_url
              }`
          );
          setShowSnippetPicker(false);
        },
      },
      {
        id: 'cmd-pay',
        cmd: '/pay',
        title: 'Insert Text-to-Pay deposit link',
        subtitle: activeConv
          ? `Sends $${activeConv.estimatedValue} payment link`
          : 'Creates payment estimate',
        run: () => {
          if (activeConv) {
            const amt = Number(revenueInput) || activeConv.estimatedValue || 250;
            const est = dataService.createAndSendEstimate(tenant.id, {
              conversationId: activeConv.id,
              customerName: activeConv.contactName,
              serviceName: activeConv.requestedService,
              amount: amt,
              isDeposit: true,
              depositPct: 20,
            });
            const url = est.portalToken ? buildPortalUrl(est.portalToken) : '';
            setComposerText(
              `Hey ${
                isRawPhoneName(activeConv.contactName)
                  ? 'there'
                  : activeConv.contactName.split(' ')[0]
              }! Tap here to approve & submit your $${amt.toLocaleString()} deposit: ${url}`
            );
            pushToast({ title: `Deposit link created ($${amt})` });
          }
          setShowSnippetPicker(false);
        },
      },
      {
        id: 'cmd-quote',
        cmd: '/quote',
        title: 'Attach Good/Better/Best estimate',
        subtitle: 'Opens Quotes & builds 3-tier proposal',
        run: () => {
          setShowSnippetPicker(false);
          onNavigate('quote_to_cash');
        },
      },
      {
        id: 'cmd-portal',
        cmd: '/portal',
        title: 'Insert Customer Portal link',
        subtitle: 'Zero-login status, quote & photos hub',
        run: () => {
          setComposerText(
            `Track your job status, estimates, and photos right here: ${linkedPortalUrl}`
          );
          setShowSnippetPicker(false);
        },
      },
      {
        id: 'cmd-review',
        cmd: '/review',
        title: 'Insert 1-tap 5-Star Review link',
        subtitle: 'Sends your review request script',
        run: () => {
          setComposerText(
            `Thanks for choosing ${tenant.name}! If we earned 5 stars today, a quick review means the world: ${
              tenant.customValues.review_link || linkedPortalUrl
            }`
          );
          setShowSnippetPicker(false);
        },
      },
      {
        id: 'cmd-omw',
        cmd: '/omw',
        title: 'On My Way — ETA 15 mins',
        subtitle: 'Updates customer with arrival window',
        run: () => {
          const greet =
            activeConv && !isRawPhoneName(activeConv.contactName)
              ? activeConv.contactName.split(' ')[0]
              : 'there';
          setComposerText(
            `Hey ${greet}! Our crew from ${tenant.name} is on the way — ETA about 15 minutes.`
          );
          setShowSnippetPicker(false);
        },
      },
    ];

    const snippetItems = snippets.map((s) => ({
      id: `snip-${s.id}`,
      cmd: s.shortcut,
      title: s.title,
      subtitle: 'Saved Text Snippet',
      run: () => {
        setComposerText(interpolateCustomValues(s.body, tenant.customValues));
        setShowSnippetPicker(false);
      },
    }));

    const query = composerText.startsWith('/')
      ? composerText.slice(1).trim().toLowerCase()
      : '';
    const combined = [...builtIns, ...snippetItems];
    if (!query) return combined;
    return combined.filter(
      (item) =>
        item.cmd.toLowerCase().includes(query) ||
        item.title.toLowerCase().includes(query)
    );
  }, [
    snippets,
    tenant,
    activeConv,
    revenueInput,
    linkedPortalUrl,
    composerText,
    onNavigate,
    pushToast,
  ]);

  const mentionCandidates = useMemo(() => {
    const base = [
      { id: 'm-founder', name: isHQ ? 'Founder' : 'Owner', role: 'Team Lead' },
      ...teamMembers.map((m) => ({ id: m.id, name: m.name, role: m.role })),
      ...agents.map((a) => ({ id: a.id, name: a.name, role: `AI · ${a.roleType}` })),
    ];
    const q = mentionQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q)
    );
  }, [isHQ, teamMembers, agents, mentionQuery]);

  function handleCopyText(text: string, label: string) {
    navigator.clipboard?.writeText(text);
    pushToast({ title: label });
  }

  function handleToggleResolve(conv: Conversation) {
    const nextResolved = !conv.resolved;
    dataService.updateConversation(tenant.id, conv.id, {
      resolved: nextResolved,
      resolvedAt: nextResolved ? new Date().toISOString() : undefined,
      snoozedUntil: undefined,
    });
    pushToast({
      title: nextResolved ? 'Thread resolved' : 'Thread reopened',
      description: conv.contactName,
      action: {
        label: 'Undo',
        onClick: () =>
          dataService.updateConversation(tenant.id, conv.id, {
            resolved: !nextResolved,
          }),
      },
    });
  }

  function handleSnooze(conv: Conversation, label: string, hoursFromNow: number) {
    const target = futureIso(hoursFromNow);
    dataService.updateConversation(tenant.id, conv.id, {
      snoozedUntil: target,
      resolved: false,
    });
    setSnoozeMenuOpen(false);
    pushToast({
      title: `Snoozed until ${label}`,
      description: conv.contactName,
      action: {
        label: 'Undo',
        onClick: () =>
          dataService.updateConversation(tenant.id, conv.id, {
            snoozedUntil: undefined,
          }),
      },
    });
  }

  async function handleRefreshBrief() {
    if (!activeConv) return;
    setRefreshingBrief(true);
    try {
      const brief = await geminiService.summarizeThread({
        tenant,
        conversation: activeConv,
        messages,
      });
      dataService.updateConversation(tenant.id, activeConv.id, {
        aiBrief: brief,
        aiSummary: brief.summary,
        sentiment: brief.sentiment,
      });
      pushToast({ title: 'AI Thread Brief refreshed' });
    } finally {
      setRefreshingBrief(false);
    }
  }

  function handleRunNextBestAction(brief: ThreadAiBrief) {
    if (!activeConv) return;
    if (brief.nextBestActionType === 'drop_deposit' && quoteToCashEnabled) {
      const amt = Number(revenueInput) || activeConv.estimatedValue || 250;
      const est = dataService.createAndSendEstimate(tenant.id, {
        conversationId: activeConv.id,
        customerName: activeConv.contactName,
        serviceName: activeConv.requestedService,
        amount: amt,
        isDeposit: true,
        depositPct: 20,
      });
      const portal = est.portalToken ? buildPortalUrl(est.portalToken) : '';
      setComposerChannel('SMS');
      setComposerText(
        brief.suggestedDraft
          ? `${brief.suggestedDraft} ${portal}`.trim()
          : `Tap here to approve & deposit $${amt}: ${portal}`
      );
      pushToast({ title: `Created $${amt} deposit link` });
      composerRef.current?.focus();
      return;
    }
    if (brief.nextBestActionType === 'offer_slot') {
      openQuickBookToggle();
    }
    if (brief.nextBestActionType === 'send_portal' && linkedPortalUrl) {
      setComposerChannel('SMS');
      setComposerText(
        `${brief.suggestedDraft || 'View your live job portal:'} ${linkedPortalUrl}`.trim()
      );
      composerRef.current?.focus();
      return;
    }
    if (brief.suggestedDraft) {
      setComposerChannel('SMS');
      setComposerText(brief.suggestedDraft);
      composerRef.current?.focus();
      pushToast({ title: 'Next best reply loaded in composer' });
    }
  }

  async function handleRewriteDraft(
    tone: 'shorter' | 'friendlier' | 'urgent' | 'grammar'
  ) {
    if (!composerText.trim()) return;
    setRewritingTone(tone);
    try {
      const next = await geminiService.rewriteDraft({
        text: composerText,
        tone,
        channel: composerChannel,
      });
      setComposerText(next);
    } finally {
      setRewritingTone(null);
    }
  }

  async function handleTranslateComposer() {
    if (!composerText.trim()) return;
    setRewritingTone('translate');
    try {
      const res = await geminiService.translateMessage({
        text: composerText,
        targetLanguage: 'Spanish',
      });
      setComposerText(res.translatedText);
      pushToast({ title: 'Draft translated' });
    } finally {
      setRewritingTone(null);
    }
  }

  function handleSaveContactName(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConv || !nameDraftInput.trim()) return;
    const clean = nameDraftInput.trim();
    dataService.updateConversation(tenant.id, activeConv.id, {
      contactName: clean,
    });
    if (activeContact) {
      dataService.updateContact(activeContact.id, { name: clean });
    }
    setEditingName(false);
    pushToast({ title: `Contact renamed to "${clean}"` });
  }

  function handleToggleBulkId(id: string) {
    setBulkSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleBulkResolve() {
    dataService.bulkUpdateConversations(tenant.id, bulkSelectedIds, {
      resolved: true,
      resolvedAt: new Date().toISOString(),
    });
    pushToast({ title: `Resolved ${bulkSelectedIds.length} threads` });
    setBulkSelectedIds([]);
  }

  function handleConfirmDeleteChats() {
    if (!pendingDeleteConvs || pendingDeleteConvs.length === 0) return;
    const ids = pendingDeleteConvs.map((c) => c.id);
    const idSet = new Set(ids);
    const removed = dataService.deleteConversations(tenant.id, ids);
    setBulkSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
    if (activeConv && idSet.has(activeConv.id)) {
      const nextThread = filteredConvs.find((c) => !idSet.has(c.id));
      setSelectedId(nextThread ? nextThread.id : '');
    }
    setPendingDeleteConvs(null);
    pushToast({
      title: `Deleted ${removed} chat${removed === 1 ? '' : 's'}`,
      description: 'Conversation history removed; contacts & appointments kept.',
    });
  }

  function handleBulkAssign(assignee: string) {
    if (!assignee) return;
    dataService.bulkUpdateConversations(tenant.id, bulkSelectedIds, {
      assignedTo: assignee === '__unassigned__' ? undefined : assignee,
    });
    pushToast({
      title: `Assigned ${bulkSelectedIds.length} threads`,
      description: assignee === '__unassigned__' ? 'Unassigned' : assignee,
    });
    setBulkAssignValue('');
    setBulkSelectedIds([]);
  }

  function handleBulkTag(e: React.FormEvent) {
    e.preventDefault();
    const tag = bulkTagInput.trim();
    if (!tag) return;
    for (const cid of bulkSelectedIds) {
      const conv = conversations.find((c) => c.id === cid);
      if (!conv) continue;
      const linked = findLinkedContact(conv);
      if (linked) {
        dataService.addTagToContact(linked.id, tag);
      } else {
        dataService.createContact(tenant.id, {
          name: conv.contactName,
          phone: conv.contactPhone,
          email: conv.contactEmail,
          tags: [tag],
          source: conv.channel === 'Web' ? 'website' : 'inbox',
          conversationId: conv.id,
        });
      }
    }
    pushToast({ title: `Tagged ${bulkSelectedIds.length} threads with #${tag}` });
    setBulkTagInput('');
    setBulkSelectedIds([]);
  }

  function handleResetExtraFilters() {
    setUnreadOnly(false);
    setStarredOnly(false);
    setPinnedOnly(false);
    setPriorityFilter('all');
    setAssigneeFilter('all');
    setContactTypeFilter('all');
    setChannelFilter('all');
    setTagFilter('all');
    setAiModeFilter('all');
  }

  function handleToggleSelectAllVisible() {
    const visibleIds = filteredConvs.map((c) => c.id);
    const allSelected =
      visibleIds.length > 0 &&
      visibleIds.every((id) => bulkSelectedIds.includes(id));
    setBulkSelectedIds(allSelected ? [] : visibleIds);
  }

  function handleBulkMarkReadState(unread: boolean) {
    dataService.bulkMarkConversationsReadState(
      tenant.id,
      bulkSelectedIds,
      unread
    );
    pushToast({
      title: `Marked ${bulkSelectedIds.length} thread${bulkSelectedIds.length === 1 ? '' : 's'} as ${unread ? 'unread' : 'read'}`,
    });
    setBulkSelectedIds([]);
  }

  function handleBulkSpam(markSpam: boolean) {
    dataService.bulkUpdateConversations(tenant.id, bulkSelectedIds, {
      isSpam: markSpam,
      ...(markSpam ? { unreadCount: 0 } : {}),
    });
    pushToast({
      title: markSpam
        ? `Moved ${bulkSelectedIds.length} thread${bulkSelectedIds.length === 1 ? '' : 's'} to Spam`
        : `Restored ${bulkSelectedIds.length} thread${bulkSelectedIds.length === 1 ? '' : 's'}`,
    });
    setBulkSelectedIds([]);
  }

  function handleBulkPriority(priority: 'normal' | 'high' | 'urgent') {
    dataService.bulkUpdateConversations(tenant.id, bulkSelectedIds, {
      priority,
    });
    pushToast({
      title: `Set ${bulkSelectedIds.length} thread${bulkSelectedIds.length === 1 ? '' : 's'} to ${priority} priority`,
    });
    setBulkSelectedIds([]);
  }

  function handleBulkReopen() {
    dataService.bulkUpdateConversations(tenant.id, bulkSelectedIds, {
      resolved: false,
      resolvedAt: undefined,
      snoozedUntil: undefined,
    });
    pushToast({ title: `Reopened ${bulkSelectedIds.length} threads` });
    setBulkSelectedIds([]);
  }

  function handleToggleSendOnEnter() {
    const next = !sendOnEnter;
    setSendOnEnter(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('pd_inbox_send_enter', next ? '1' : '0');
    }
    pushToast({
      title: next ? 'Send shortcut: Enter' : 'Send shortcut: ⌘/Ctrl + Enter',
    });
  }

  function handleSavePhoneEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConv) return;
    const nextPhone = phoneDraft.trim();
    const nextEmail = emailDraft.trim();
    dataService.updateConversation(tenant.id, activeConv.id, {
      contactPhone: nextPhone,
      contactEmail: nextEmail || undefined,
    });
    if (activeContact) {
      dataService.updateContact(activeContact.id, {
        phone: nextPhone || activeContact.phone,
        email: nextEmail || undefined,
      });
    }
    setEditingPhoneEmail(false);
    pushToast({ title: 'Contact details updated' });
  }

  function handleOpenAddToPipelineModal() {
    if (!activeConv || !isHQ) return;
    const defaultPipe =
      salesPipelines.find((p) => p.isDefault) || salesPipelines[0];
    if (!defaultPipe) {
      pushToast({
        tone: 'warning',
        title: 'Create a sales pipeline first',
        action: {
          label: 'Open Pipelines',
          onClick: () => router.push('/hq/pipelines'),
        },
      });
      return;
    }
    setPipelineModal({
      pipelineId: defaultPipe.id,
      stageId: defaultPipe.stages[0]?.id || '',
      title: `${activeConv.prospectAudit?.businessName || activeConv.contactName} — Pocket Desk Plan`,
      companyName: activeConv.prospectAudit?.businessName || activeContact?.companyOrCity || '',
      value: String(activeConv.estimatedValue || 449),
    });
  }

  function handleSavePipelineDealFromInbox(e: React.FormEvent) {
    e.preventDefault();
    if (!pipelineModal || !activeConv) return;
    const pipe = salesPipelines.find((p) => p.id === pipelineModal.pipelineId);
    const created = dataService.createPipelineDeal(tenant.id, {
      pipelineId: pipelineModal.pipelineId,
      stageId: pipelineModal.stageId,
      title: pipelineModal.title.trim() || `${activeConv.contactName} Deal`,
      companyName: pipelineModal.companyName.trim() || undefined,
      contactId: activeContact?.id,
      contactName: activeConv.contactName,
      contactPhone: activeConv.contactPhone,
      contactEmail: activeConv.contactEmail,
      conversationId: activeConv.id,
      value: Math.max(0, Number(pipelineModal.value) || 0),
      source: activeConv.channel === 'SMS' ? 'Inbound' : activeConv.channel,
      assignedTo: activeConv.assignedTo || 'Founder',
    });
    setPipelineModal(null);
    pushToast({
      title: `Added to ${pipe?.name || 'Sales Pipeline'}`,
      description: created.title,
      action: {
        label: 'View Board',
        onClick: () => router.push('/hq/pipelines'),
      },
    });
  }

  // Keyboard shortcuts: E resolve, H snooze, R focus reply, J/K navigate, U unread, S star, P pin
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (pendingDeleteConvs) setPendingDeleteConvs(null);
        else if (pipelineModal) setPipelineModal(null);
        else if (moreMenuOpen) setMoreMenuOpen(false);
        else if (shortcutsHelpOpen) setShortcutsHelpOpen(false);
        else if (editingPhoneEmail) setEditingPhoneEmail(false);
        return;
      }
      if (pendingDeleteConvs || pipelineModal) return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const target = ev.target as HTMLElement | null;
      const tag = target?.tagName || '';
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      const key = ev.key.toLowerCase();
      if (key === 'j' || key === 'k') {
        if (filteredConvs.length === 0) return;
        ev.preventDefault();
        const idx = filteredConvs.findIndex((c) => c.id === activeConv?.id);
        const nextIdx =
          key === 'j'
            ? (idx + 1) % filteredConvs.length
            : (idx - 1 + filteredConvs.length) % filteredConvs.length;
        const targetConv = filteredConvs[nextIdx];
        if (targetConv) selectConversation(targetConv);
        return;
      }
      if (!activeConv) return;
      if (key === 'e') {
        ev.preventDefault();
        handleToggleResolve(activeConv);
      } else if (key === 'h') {
        ev.preventDefault();
        setSnoozeMenuOpen((v) => !v);
      } else if (key === 'r') {
        ev.preventDefault();
        composerRef.current?.focus();
      } else if (key === 'u') {
        ev.preventDefault();
        if (activeConv.unreadCount > 0) {
          dataService.markConversationRead(tenant.id, activeConv.id);
          pushToast({ title: 'Marked as read' });
        } else {
          dataService.markConversationUnread(tenant.id, activeConv.id);
          pushToast({ title: 'Marked as unread' });
        }
      } else if (key === 's') {
        ev.preventDefault();
        dataService.updateConversation(tenant.id, activeConv.id, {
          starred: !activeConv.starred,
        });
      } else if (key === 'p') {
        ev.preventDefault();
        dataService.updateConversation(tenant.id, activeConv.id, {
          pinned: !activeConv.pinned,
        });
      } else if (key === '?') {
        ev.preventDefault();
        setShortcutsHelpOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeConv,
    tenant.id,
    pendingDeleteConvs,
    pipelineModal,
    moreMenuOpen,
    shortcutsHelpOpen,
    editingPhoneEmail,
    filteredConvs,
  ]);

  function formatCompactAge(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    if (!nowMs) {
      return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    }
    const diffMins = Math.max(0, Math.round((nowMs - d.getTime()) / 60000));
    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHrs = Math.round(diffMins / 60);
    if (diffHrs < 24) return `${diffHrs}h ago`;
    const diffDays = Math.round(diffHrs / 24);
    return `${diffDays}d ago`;
  }

  function formatMessageTimestamp(iso: string): string {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  function selectConversation(conv: Conversation) {
    setSelectedId(conv.id);
    setEditingName(false);
    setQuotedMessage(null);
    setSnoozeMenuOpen(false);
    setScheduleMenuOpen(false);
    dataService.markConversationRead(tenant.id, conv.id);
  }

  async function handleSendOwnerMessage(
    e?: React.FormEvent,
    scheduledIso?: string
  ) {
    if (e) e.preventDefault();
    if (!activeConv || !composerText.trim()) return;
    const interpolated = interpolateCustomValues(
      composerText.trim(),
      tenant.customValues
    );

    if (composerChannel === 'Internal Note') {
      dataService.sendInternalNote(
        tenant.id,
        activeConv.id,
        interpolated,
        selectedMentions
      );
      setComposerText('');
      setSelectedMentions([]);
      setShowSnippetPicker(false);
      setShowMentionPicker(false);
      setQuotedMessage(null);
      pushToast({ title: 'Internal note added' });
      return;
    }

    if (composerChannel === 'Email') {
      if (!activeConv.contactEmail) {
        pushToast({
          tone: 'warning',
          title: 'Contact Email Required',
          description: 'Add an email in the right Customer Intel panel first.',
        });
        return;
      }
      setSendingEmail(true);
      const subject =
        emailSubject.trim() ||
        `${activeConv.requestedService} — ${tenant.name}`;
      const fromEmail =
        effectiveFromOption.email ||
        integration.gmail.connectedEmail ||
        tenant.email ||
        '';
      const fromName =
        effectiveFromOption.fromName || integration.gmail.fromName || tenant.name;
      const signature = integration.gmail.signature || '';
      const fullBody = signature
        ? `${interpolated}\n\n${signature}`
        : interpolated;

      try {
        const doSend = async () => {
          const r = await fetch('/api/integrations/gmail/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tenantId: tenant.id,
              to: activeConv.contactEmail,
              fromEmail,
              fromName,
              replyTo: fromEmail || undefined,
              subject,
              bodyText: fullBody,
            }),
          });
          const j = (await r.json().catch(() => ({}))) as {
            ok?: boolean;
            error?: string;
            fromEmail?: string;
            deliveryStatus?: string;
          };
          return { r, j };
        };

        let { r: res, j: json } = await doSend();

        if (res.status === 401) {
          const auth = await connectGoogleWorkspaceWithPopup('gmail');
          if (!auth.ok) {
            pushToast({
              tone: 'warning',
              title: 'Gmail OAuth Required',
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
                sessionJson?.error || 'Please try authorizing your Google account again.',
            });
            return;
          }
          dataService.connectGoogleWorkspace(tenant.id, {
            email: sessionJson.email || auth.email,
            mode: 'oauth',
            scope: 'gmail',
          });
          ({ r: res, j: json } = await doSend());
        }

        if (!res.ok || !json.ok) {
          pushToast({
            tone: 'warning',
            title: 'Email Could Not Be Sent',
            description:
              json.error ||
              'Connect Gmail via Google OAuth in Settings to send emails.',
          });
          return;
        }
        const finalFrom = json.fromEmail || fromEmail;
        dataService.sendEmailMessage(tenant.id, activeConv.id, {
          subject,
          body: fullBody,
          fromEmail: finalFrom,
          deliveryStatus: json.deliveryStatus || `Sent from ${finalFrom}`,
        });
        setComposerText('');
        setEmailSubject('');
        setShowSnippetPicker(false);
        setQuotedMessage(null);
        pushToast({
          title: `Email Sent from ${finalFrom}`,
          description: `To ${activeConv.contactName} · "${subject}"`,
        });
      } finally {
        setSendingEmail(false);
      }
      return;
    }

    dataService.sendMessage(
      tenant.id,
      activeConv.id,
      'owner',
      interpolated,
      undefined,
      composerImage || undefined,
      {
        scheduledFor: scheduledIso,
        deliveryState: scheduledIso ? 'queued' : 'sent',
        quotedMessageId: quotedMessage?.id,
      }
    );
    if (scheduledIso) {
      pushToast({
        title: `Message scheduled`,
        description: `Queued for ${formatMessageTimestamp(scheduledIso)}.`,
      });
    }
    setComposerText('');
    setComposerImage(null);
    setVoiceSuggestion(null);
    setQuotedMessage(null);
    setScheduleMenuOpen(false);
    setCustomScheduleTime('');
    setShowSnippetPicker(false);
  }

  function handleVoiceTruckMode() {
    if (!activeConv) return;
    if (listeningVoice) {
      setListeningVoice(false);
      return;
    }
    type SpeechRecognitionLike = {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((ev: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      pushToast({
        tone: 'warning',
        title: 'Voice dictation unavailable in this browser',
        description: 'Type an instruction like "Tell them I am 15 mins out" and tap AI Draft.',
      });
      return;
    }

    const recognition = new RecognitionCtor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setListeningVoice(true);

    recognition.onresult = async (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      setListeningVoice(false);
      if (!transcript.trim()) return;
      setAiDrafting(true);
      try {
        const res = await geminiService.parseVoiceAction({
          transcript,
          tenant,
          contactName: activeConv.contactName,
        });
        setComposerChannel('SMS');
        setComposerText(res.draft);
        setVoiceSuggestion(
          res.suggestedAction && res.suggestedAction.type !== 'none'
            ? res.suggestedAction
            : null
        );
        pushToast({
          title: 'Truck Mode Draft Ready',
          description: `Heard: "${transcript.slice(0, 60)}"`,
        });
      } finally {
        setAiDrafting(false);
      }
    };
    recognition.onerror = () => {
      setListeningVoice(false);
      pushToast({
        tone: 'warning',
        title: 'Microphone permission denied or no speech detected',
      });
    };
    recognition.onend = () => setListeningVoice(false);
    try {
      recognition.start();
    } catch {
      setListeningVoice(false);
    }
  }

  async function handleTranslateMessage(msg: Message) {
    setTranslatingId(msg.id);
    try {
      const res = await geminiService.translateMessage({
        text: msg.body,
        targetLanguage: 'English',
      });
      dataService.updateMessageTranslation(
        msg.id,
        res.translatedText,
        res.originalLanguage
      );
      pushToast({ title: 'Message translated' });
    } finally {
      setTranslatingId(null);
    }
  }

  async function handlePhotoQuoteFromMessage(msg: Message) {
    if (!msg.imageUrl) return;
    setPhotoQuotingMsgId(msg.id);
    try {
      const quote = await geminiService.generatePhotoQuote({
        imageBase64: msg.imageUrl,
        notes: msg.body,
        tenant,
      });
      setPhotoQuoteBanner(quote);
      setComposerChannel('SMS');
      setComposerText(quote.draftSms);
      pushToast({
        title: `Photo-to-Quote Ready ($${quote.lowEstimate}–$${quote.highEstimate})`,
        description: 'Ballpark SMS loaded into composer.',
      });
    } finally {
      setPhotoQuotingMsgId(null);
    }
  }

  async function handleAiDraft() {
    if (!activeConv) return;
    setAiDrafting(true);
    if (composerChannel === 'Email') {
      const emailDraft = await geminiService.draftEmailReply({
        tenant,
        conversation: activeConv,
        recentMessages: messages.map((m) => ({
          sender: m.sender,
          body: m.body,
        })),
      });
      setEmailSubject(emailDraft.subject);
      setComposerText(emailDraft.body);
      setAiDrafting(false);
      return;
    }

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

  async function handleSyncGoogleVoiceInInbox() {
    if (syncingVoice) return;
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
          description:
            json.error || 'Connect Gmail via Google OAuth in Settings first.',
        });
        return;
      }
      if (json.alerts && json.alerts.length > 0) {
        const synced = dataService.syncGoogleVoiceAlerts(
          tenant.id,
          json.alerts
        );
        if (synced[0]) setSelectedId(synced[0].id);
        pushToast({
          title: `Google Voice Synced (${synced.length} alert)`,
          description: 'Missed call parsed & logged into Inbox.',
        });
      } else {
        pushToast({
          tone: 'info',
          title: 'No New Google Voice Alerts',
          description: 'Checked voice-noreply@google.com alerts in Gmail.',
        });
      }
      setLastVoiceSyncAt(new Date().toISOString());
    } finally {
      setSyncingVoice(false);
    }
  }

  async function handleSyncRoutedEmailsInInbox() {
    if (syncingEmail) return;
    const activeAddresses = dataService
      .getInboundEmailRoutes(tenant.id)
      .filter((r) => r.enabled)
      .map((r) => r.address);
    if (activeAddresses.length === 0) {
      pushToast({
        tone: 'warning',
        title: 'No active email routes',
        description:
          'Configure Support or Sales addresses under Settings → Email Routing.',
      });
      return;
    }

    setSyncingEmail(true);
    try {
      const doSync = async () => {
        const r = await fetch('/api/integrations/gmail/sync-inbox', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId: tenant.id,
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
            title: 'Email Sync Requires Gmail OAuth',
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
              sessionJson?.error || 'Please try authorizing your Google account again.',
          });
          return;
        }
        dataService.connectGoogleWorkspace(tenant.id, {
          email: sessionJson.email || auth.email,
          mode: 'oauth',
          scope: 'gmail',
        });
        ({ r: res, j: json } = await doSync());
      }

      if (!res.ok || !json.ok) {
        pushToast({
          tone: 'warning',
          title: 'Email Sync Requires Gmail OAuth',
          description:
            json.error || 'Connect Gmail in Settings → Google Workspace first.',
        });
        return;
      }
      let imported = 0;
      let latestConvId: string | null = null;
      for (const email of json.emails || []) {
        const result = dataService.ingestInboundEmail(tenant.id, email);
        if (result.ok && !result.duplicate && !result.unmatched) {
          imported += 1;
          if (!latestConvId && result.conversation) {
            latestConvId = result.conversation.id;
          }
        }
      }
      if (latestConvId) setSelectedId(latestConvId);
      if (imported > 0) {
        pushToast({
          title: `Synced ${imported} routed email${imported === 1 ? '' : 's'}`,
          description: `Matched ${activeAddresses.join(', ')}.`,
        });
      } else {
        pushToast({
          tone: 'info',
          title: 'No new routed emails',
          description: `Checked: ${activeAddresses.join(', ')}.`,
        });
      }
      setLastEmailSyncAt(new Date().toISOString());
    } catch {
      pushToast({
        tone: 'error',
        title: 'Email Sync Failed',
        description: 'Could not reach /api/integrations/gmail/sync-inbox.',
      });
    } finally {
      setSyncingEmail(false);
    }
  }

  function openQuickBookToggle() {
    if (!quickBookOpen && !quickBookDate) {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      setQuickBookDate(d.toISOString().split('T')[0]);
    }
    setQuickBookOpen((v) => !v);
  }

  function handleBookSlotQuick() {
    if (!activeConv || !quickBookDate) return;
    const slots = dataService.getAvailableSlotsForDate(
      tenant.id,
      quickBookDate
    );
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
      serviceName:
        activeConv.requestedService || tenant.services[0]?.name || 'Service',
      customerName: activeConv.contactName,
      customerPhone: activeConv.contactPhone,
      customerEmail: activeConv.contactEmail,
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
      sampleJobRequests: [],
    };
    const link = buildAppUrl(`/?config=${encodeMagicConfig(cfg)}`);
    navigator.clipboard?.writeText(link);
    setCopiedId('magic');
    pushToast({
      title: `Magic Link copied for ${audit.businessName}`,
      description: 'Paste in SMS or email to boot their pre-branded OS.',
    });
    window.setTimeout(() => setCopiedId(null), 1800);
  }

  const openSlotsPreview = useMemo(
    () =>
      quickBookDate
        ? dataService.getAvailableSlotsForDate(tenant.id, quickBookDate).slice(0, 4)
        : [],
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
            Unified Inbox View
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
    <div className="w-full flex-1 rounded-2xl bg-[#06070A] border border-white/[0.07] overflow-hidden flex flex-col lg:flex-row min-h-[580px] lg:h-[calc(100vh-5.25rem)]">
      {/* PANE 1 (Far Left ~200px): Filter Navigation Rail */}
      <aside
        className={`${
          railCollapsed ? 'hidden' : 'hidden xl:flex'
        } w-[200px] shrink-0 border-r border-white/[0.06] bg-[#090B10] flex-col`}
      >
        {/* Top Channel Selector */}
        <div className="p-3 border-b border-white/[0.06] flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <select
              aria-label="Filter by channel"
              value={channelFilter}
              onChange={(e) =>
                setChannelFilter(e.target.value as ChannelFilter)
              }
              className="w-full os-input rounded-xl px-2.5 py-2 text-[10.5px] font-semibold uppercase tracking-wider text-slate-100 cursor-pointer"
            >
              <option value="all">
                All ({conversations.length - metrics.spamCount})
              </option>
              <option value="SMS">SMS ({metrics.smsCount})</option>
              <option value="Web">Web Quote ({metrics.webCount})</option>
              <option value="DM">Direct Msg ({metrics.dmCount})</option>
              <option value="Email">Email ({metrics.emailCount})</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => setRailCollapsed(true)}
            title="Collapse filter sidebar"
            aria-label="Collapse filter sidebar"
            className="p-1.5 rounded-lg bg-[#161B22] border border-white/[0.08] text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
          {/* Group 1: Live Threads / Work States */}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() =>
                setOpenGroups((prev) => ({ ...prev, threads: !prev.threads }))
              }
              className="w-full px-2 py-1 flex items-center justify-between text-[10px] font-mono-num uppercase tracking-wider text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <span>{isHQ ? 'Outreach Chats' : 'Live Job Chats'}</span>
              {openGroups.threads ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>

            {openGroups.threads && (
              <div className="space-y-0.5">
                {isHQ
                  ? (
                      [
                        {
                          id: 'all',
                          label: 'All Open',
                          count: conversations.length,
                        },
                        {
                          id: 'needs_reply',
                          label: 'Needs Reply',
                          count: conversations.filter(
                            (c) => c.prospectAudit?.stage === 'needs_reply'
                          ).length,
                        },
                        {
                          id: 'magic_link_sent',
                          label: 'Magic Link Sent',
                          count: conversations.filter(
                            (c) => c.prospectAudit?.stage === 'magic_link_sent'
                          ).length,
                        },
                        {
                          id: 'demo_booked',
                          label: 'Demo Booked',
                          count: conversations.filter(
                            (c) => c.prospectAudit?.stage === 'demo_booked'
                          ).length,
                        },
                        {
                          id: 'closed_won',
                          label: 'Closed Won',
                          count: conversations.filter(
                            (c) => c.prospectAudit?.stage === 'closed_won'
                          ).length,
                        },
                      ] as const
                    ).map((item) => {
                      const active = hqTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setHqTab(item.id)}
                          className={`relative w-full px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            active
                              ? 'text-white font-semibold'
                              : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="inbox-rail-active-stage"
                              transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                              className="absolute inset-0 rounded-lg bg-gradient-to-r from-sky-500/18 to-blue-600/8 border border-sky-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                            />
                          )}
                          <span className="relative z-10 inline-flex items-center gap-1.5 truncate">
                            <Inbox className={`w-3 h-3 shrink-0 ${active ? 'text-sky-300' : ''}`} />
                            {item.label}
                          </span>
                          <span className="relative z-10 font-mono-num text-[10px] opacity-80 tabular-nums">
                            {item.count}
                          </span>
                        </button>
                      );
                    })
                  : (
                      [
                        {
                          id: 'all',
                          label: 'All Chats',
                          count: conversations.length,
                        },
                        {
                          id: 'needs_owner',
                          label: 'Needs Owner',
                          count: conversations.filter(
                            (c) => c.status === 'needs_owner'
                          ).length,
                        },
                        {
                          id: 'ai_handling',
                          label: 'AI Handling',
                          count: conversations.filter(
                            (c) => c.status === 'ai_handling'
                          ).length,
                        },
                        {
                          id: 'estimate_sent',
                          label: 'Sent Estimates',
                          count: conversations.filter(
                            (c) => c.status === 'estimate_sent'
                          ).length,
                        },
                        {
                          id: 'booked',
                          label: 'Booked Jobs',
                          count: conversations.filter(
                            (c) => c.status === 'booked'
                          ).length,
                        },
                      ] as const
                    ).map((item) => {
                      const active = clientTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setClientTab(item.id)}
                          className={`relative w-full px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            active
                              ? 'text-white font-semibold'
                              : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="inbox-rail-active-stage"
                              transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                              className="absolute inset-0 rounded-lg bg-gradient-to-r from-sky-500/18 to-blue-600/8 border border-sky-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                            />
                          )}
                          <span className="relative z-10 inline-flex items-center gap-1.5 truncate">
                            <Inbox className={`w-3 h-3 shrink-0 ${active ? 'text-sky-300' : ''}`} />
                            {item.label}
                          </span>
                          <span className="relative z-10 font-mono-num text-[10px] opacity-80 tabular-nums">
                            {item.count}
                          </span>
                        </button>
                      );
                    })}
              </div>
            )}
          </div>

          {/* Group 2: AI Auto-Pilot Routing */}
          <div className="space-y-1 pt-2 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={() =>
                setOpenGroups((prev) => ({ ...prev, ai: !prev.ai }))
              }
              className="w-full px-2 py-1 flex items-center justify-between text-[10px] font-mono-num uppercase tracking-wider text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <span>AI Assistant</span>
              {openGroups.ai ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>

            {openGroups.ai && (
              <div className="space-y-0.5">
                {(
                  [
                    {
                      id: 'all',
                      label: 'All Routing',
                      count: conversations.length,
                    },
                    {
                      id: 'automated',
                      label: 'Automated (AI)',
                      count: metrics.automated,
                    },
                    {
                      id: 'manual',
                      label: 'Handed Off',
                      count: metrics.manual,
                    },
                  ] as const
                ).map((mode) => {
                  const active = aiModeFilter === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setAiModeFilter(mode.id)}
                      className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-500/15 border border-emerald-500/35 text-emerald-200 font-semibold'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] border border-transparent'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Bot className="w-3 h-3 shrink-0" />
                        {mode.label}
                      </span>
                      <span className="font-mono-num text-[10px] opacity-80 tabular-nums">
                        {mode.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Group 3: Contact Tags */}
          <div className="space-y-1 pt-2 border-t border-white/[0.07]">
            <button
              type="button"
              onClick={() =>
                setOpenGroups((prev) => ({ ...prev, tags: !prev.tags }))
              }
              className="w-full px-2 py-1 flex items-center justify-between text-[10px] font-mono-num uppercase tracking-wider text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <span>Contact Tags</span>
              {openGroups.tags ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronRight className="w-3 h-3" />
              )}
            </button>

            {openGroups.tags && (
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => setTagFilter('all')}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between gap-2 cursor-pointer ${
                    tagFilter === 'all'
                      ? 'bg-white/[0.08] text-white font-semibold'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Hash className="w-3 h-3" />
                    All Tags
                  </span>
                </button>
                {contactTags.length === 0 ? (
                  <p className="px-2.5 py-1 text-[10px] text-slate-500">
                    No contact tags yet
                  </p>
                ) : (
                  contactTags.slice(0, 8).map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setTagFilter(tagFilter === tag ? 'all' : tag)
                      }
                      className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] flex items-center justify-between gap-2 cursor-pointer ${
                        tagFilter === tag
                          ? 'bg-sky-500/20 text-sky-100 font-semibold border border-sky-400/25'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <Hash className="w-3 h-3 shrink-0" />
                        {tag}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer Jump to Contacts */}
        <div className="p-2.5 border-t border-white/[0.07]">
          <button
            type="button"
            onClick={() => onNavigate('contacts')}
            className="w-full py-2 px-2.5 rounded-xl pd-btn-secondary text-[11px] font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-sky-300" />
            Manage Contacts ({contacts.length})
          </button>
        </div>
      </aside>

      {/* PANE 2 (Left-Center ~290px): Unified Inbox Queue */}
      <aside
        className={`${
          queueCollapsed ? 'hidden' : 'w-full lg:w-[290px] flex'
        } border-b lg:border-b-0 lg:border-r border-white/[0.07] flex-col shrink-0 bg-[#0B0D14]/75`}
      >
        <div className="p-3 border-b border-white/[0.07] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold tracking-tight text-slate-100">
                Unified Inbox
              </h2>
              <p className="text-[10px] text-slate-400 truncate">
                {channelFilter === 'all' ? 'Global Stream' : `${channelFilter} Stream`}
                {tagFilter !== 'all' ? ` · #${tagFilter}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {isHQ && (
                <button
                  type="button"
                  onClick={() => setHqKanbanMode(true)}
                  className="px-2 py-1 rounded-lg pd-btn-secondary text-[11px] text-slate-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Kanban className="w-3 h-3" />
                  Board
                </button>
              )}
              <button
                type="button"
                onClick={() => routeCtx?.openNewRequestDrawer()}
                title={isHQ ? 'Add Contact Thread' : 'Add New Job Request'}
                className="p-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/35 text-sky-100 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setQueueCollapsed(true)}
                title="Collapse chat list"
                aria-label="Collapse chat list"
                className="hidden lg:inline-flex p-1.5 rounded-lg bg-[#161B22] border border-white/[0.08] text-slate-400 hover:text-white cursor-pointer"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, phone, email..."
              className="os-input w-full !pl-8 !pr-3 !py-1.5 !text-xs"
            />
          </div>

          {/* Triage View Toggle: Active / Snoozed / Done / Spam / All */}
          <div className="grid grid-cols-5 gap-0.5 p-0.5 rounded-xl bg-[#07080D]/90 border border-white/[0.07]">
            {(
              [
                { id: 'active', label: 'Active' },
                {
                  id: 'snoozed',
                  label: `Snoozed${metrics.snoozedCount ? `·${metrics.snoozedCount}` : ''}`,
                },
                {
                  id: 'resolved',
                  label: `Done${metrics.resolvedCount ? `·${metrics.resolvedCount}` : ''}`,
                },
                {
                  id: 'spam',
                  label: `Spam${metrics.spamCount ? `·${metrics.spamCount}` : ''}`,
                },
                { id: 'all', label: 'All' },
              ] as const
            ).map((opt) => {
              const active = triageFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTriageFilter(opt.id)}
                  className={`relative py-1 px-0.5 rounded-lg text-[9.5px] font-medium truncate cursor-pointer transition-colors ${
                    active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="inbox-triage-pill"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded-lg bg-gradient-to-b from-sky-500/35 to-blue-600/25 border border-sky-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                    />
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>

          {/* Select All · Filters · Sort Strip */}
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={handleToggleSelectAllVisible}
              title="Select all visible chats"
              className={`px-2 py-1 rounded-lg border text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                filteredConvs.length > 0 &&
                filteredConvs.every((c) => bulkSelectedIds.includes(c.id))
                  ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                  : 'bg-[#090B10] border-white/[0.08] text-slate-400 hover:text-slate-200'
              }`}
            >
              <Check className="w-2.5 h-2.5" />
              All
            </button>

            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              className={`px-2 py-1 rounded-lg border text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                filtersOpen || extraFilterCount > 0
                  ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                  : 'bg-[#090B10] border-white/[0.08] text-slate-400 hover:text-slate-200'
              }`}
            >
              <Filter className="w-2.5 h-2.5" />
              Filters{extraFilterCount > 0 ? ` (${extraFilterCount})` : ''}
            </button>

            <div className="relative flex-1 min-w-0 flex items-center">
              <ArrowUpDown className="w-2.5 h-2.5 text-slate-500 absolute left-2 pointer-events-none" />
              <select
                aria-label="Sort chats"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as
                      | 'newest'
                      | 'oldest'
                      | 'unread'
                      | 'value_desc'
                      | 'priority'
                      | 'waiting'
                  )
                }
                className="os-input w-full !pl-6 !pr-2 !py-1 !text-[10px] cursor-pointer"
              >
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="unread">Unread First</option>
                <option value="priority">Priority</option>
                <option value="waiting">Waiting Longest</option>
                <option value="value_desc">Highest Value</option>
              </select>
            </div>
          </div>

          {/* Collapsible Advanced Filter Drawer */}
          {filtersOpen && (
            <div className="rounded-xl bg-[#090B10] border border-white/[0.08] p-2.5 space-y-2 text-[10.5px]">
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setUnreadOnly((v) => !v)}
                  className={`px-2 py-0.5 rounded-full border cursor-pointer ${
                    unreadOnly
                      ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                      : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                  }`}
                >
                  Unread ({metrics.unread})
                </button>
                <button
                  type="button"
                  onClick={() => setStarredOnly((v) => !v)}
                  className={`px-2 py-0.5 rounded-full border cursor-pointer ${
                    starredOnly
                      ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                      : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                  }`}
                >
                  Starred ({metrics.starredCount})
                </button>
                <button
                  type="button"
                  onClick={() => setPinnedOnly((v) => !v)}
                  className={`px-2 py-0.5 rounded-full border cursor-pointer ${
                    pinnedOnly
                      ? 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                      : 'bg-white/[0.03] border-white/[0.08] text-slate-400'
                  }`}
                >
                  Pinned ({metrics.pinnedCount})
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) =>
                    setPriorityFilter(
                      e.target.value as 'all' | 'urgent' | 'high' | 'normal'
                    )
                  }
                  className="os-input !py-1 !px-2 !text-[10px]"
                >
                  <option value="all">All Priorities</option>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                </select>
                <select
                  aria-label="Filter by contact type"
                  value={contactTypeFilter}
                  onChange={(e) =>
                    setContactTypeFilter(
                      e.target.value as 'all' | 'lead' | 'regular'
                    )
                  }
                  className="os-input !py-1 !px-2 !text-[10px]"
                >
                  <option value="all">All Types</option>
                  <option value="lead">{isHQ ? 'Lead' : 'New Request'}</option>
                  <option value="regular">Regular</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Filter by assignee"
                  value={assigneeFilter}
                  onChange={(e) => setAssigneeFilter(e.target.value)}
                  className="os-input flex-1 !py-1 !px-2 !text-[10px]"
                >
                  <option value="all">All Assignees</option>
                  <option value="__unassigned__">Unassigned</option>
                  <option value="Pocket Desk AI">Pocket Desk AI</option>
                  <option value={isHQ ? 'Founder' : 'Owner'}>
                    {isHQ ? 'Founder' : 'Owner'}
                  </option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleResetExtraFilters}
                  className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[10px] text-slate-300 cursor-pointer shrink-0"
                >
                  Reset
                </button>
              </div>
            </div>
          )}

          {/* Bulk Action Bar */}
          {bulkSelectedIds.length > 0 && (
            <div className="rounded-xl bg-sky-500/12 border border-sky-400/35 p-2 space-y-2">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="font-semibold text-sky-100">
                  {bulkSelectedIds.length} selected
                </span>
                <button
                  type="button"
                  onClick={() => setBulkSelectedIds([])}
                  className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-200 text-[10px] cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleBulkMarkReadState(false)}
                  className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-slate-100 text-[10px] cursor-pointer"
                >
                  Read
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkMarkReadState(true)}
                  className="px-1.5 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 text-[10px] cursor-pointer"
                >
                  Unread
                </button>
                <button
                  type="button"
                  onClick={handleBulkResolve}
                  className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-[10px] cursor-pointer"
                >
                  Resolve
                </button>
                <button
                  type="button"
                  onClick={handleBulkReopen}
                  className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/20 text-slate-200 text-[10px] cursor-pointer"
                >
                  Reopen
                </button>
                <button
                  type="button"
                  onClick={() => handleBulkSpam(triageFilter !== 'spam')}
                  className="px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[10px] inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <MailWarning className="w-2.5 h-2.5" />
                  {triageFilter === 'spam' ? 'Not Spam' : 'Spam'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targets = conversations.filter((c) =>
                      bulkSelectedIds.includes(c.id)
                    );
                    if (targets.length > 0) setPendingDeleteConvs(targets);
                  }}
                  className="px-1.5 py-0.5 rounded bg-red-500/20 hover:bg-red-500/30 border border-red-500/35 text-red-200 font-semibold text-[10px] inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                  Delete
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                <select
                  aria-label="Bulk assign"
                  value={bulkAssignValue}
                  onChange={(e) => handleBulkAssign(e.target.value)}
                  className="os-input !py-1 !px-1.5 !text-[10px]"
                >
                  <option value="">Assign...</option>
                  <option value="__unassigned__">Unassigned</option>
                  <option value="Pocket Desk AI">Pocket Desk AI</option>
                  <option value={isHQ ? 'Founder' : 'Owner'}>
                    {isHQ ? 'Founder' : 'Owner'}
                  </option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Bulk priority"
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value as 'normal' | 'high' | 'urgent' | '';
                    if (val) handleBulkPriority(val);
                    e.target.value = '';
                  }}
                  className="os-input !py-1 !px-1.5 !text-[10px]"
                >
                  <option value="">Priority...</option>
                  <option value="urgent">Urgent</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                </select>
                <form onSubmit={handleBulkTag} className="flex">
                  <input
                    type="text"
                    value={bulkTagInput}
                    onChange={(e) => setBulkTagInput(e.target.value)}
                    placeholder="#tag"
                    className="os-input !py-1 !px-1.5 !text-[10px] w-full"
                  />
                </form>
              </div>
            </div>
          )}

          {/* Mobile / Tablet Compact Filter Pills (visible when xl left rail is hidden) */}
          <div className="flex xl:hidden flex-wrap gap-1">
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
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium border cursor-pointer ${
                      hqTab === tab.id
                        ? 'bg-sky-500/25 border-sky-400/45 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-400'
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
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-medium border cursor-pointer ${
                      clientTab === tab.id
                        ? 'bg-sky-500/25 border-sky-400/45 text-white'
                        : 'bg-white/[0.03] border-white/10 text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
          </div>
        </div>

        {/* Queue Rows */}
        <div
          className={`flex-1 overflow-y-auto divide-y divide-white/[0.05] max-h-[260px] lg:max-h-none ${
            conversations.length === 0 ? 'hidden lg:block' : ''
          }`}
        >
          {filteredConvs.length === 0 ? (
            <div className="p-6 text-center space-y-2.5">
              <p className="text-xs text-zinc-400">
                {conversations.length === 0
                  ? isHQ
                    ? 'No outreach threads yet.'
                    : 'No job requests yet.'
                  : `No threads in ${triageFilter}.`}
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {triageFilter !== 'all' && conversations.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTriageFilter('all')}
                    className="pd-btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] cursor-pointer"
                  >
                    Show All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => routeCtx?.openNewRequestDrawer()}
                  className="os-btn-primary px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isHQ ? 'New Contact' : 'New Job Request'}
                </button>
              </div>
            </div>
          ) : (
            filteredConvs.map((c) => {
              const selected = activeConv?.id === c.id;
              const checked = bulkSelectedIds.includes(c.id);
              const ageMins =
                nowMs > 0
                  ? Math.max(
                      0,
                      Math.round((nowMs - new Date(c.lastMessageAt).getTime()) / 60000)
                    )
                  : 0;
              const slaTone =
                c.status === 'needs_owner' && !c.resolved
                  ? ageMins >= 60
                    ? 'red'
                    : ageMins >= 15
                    ? 'amber'
                    : 'none'
                  : 'none';
              const isVoiceThread = c.lastMessagePreview
                .toLowerCase()
                .includes('call');

              return (
                <div
                  key={c.id}
                  onClick={() => selectConversation(c)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      selectConversation(c);
                    }
                  }}
                  className={`group w-full text-left p-3 transition-colors cursor-pointer space-y-1.5 relative ${
                    selected
                      ? 'bg-gradient-to-r from-sky-500/15 to-blue-600/5 border-l-2 border-l-sky-400'
                      : 'hover:bg-white/[0.03] border-l-2 border-l-transparent'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        aria-label={`Select ${c.contactName}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleBulkId(c.id);
                        }}
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-opacity cursor-pointer ${
                          checked
                            ? 'bg-blue-600 border-sky-400 text-white opacity-100'
                            : 'border-white/20 bg-white/[0.03] text-transparent opacity-0 group-hover:opacity-100 focus:opacity-100'
                        }`}
                      >
                        <Check className="w-2.5 h-2.5" />
                      </button>

                      {slaTone !== 'none' && (
                        <span
                          title={
                            slaTone === 'red'
                              ? 'SLA overdue (>1h waiting)'
                              : 'Waiting >15m'
                          }
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            slaTone === 'red' ? 'bg-red-500' : 'bg-amber-400'
                          }`}
                        />
                      )}

                      {c.pinned && (
                        <Pin className="w-2.5 h-2.5 text-sky-400 shrink-0" />
                      )}
                      {c.starred && (
                        <Star className="w-2.5 h-2.5 text-amber-400 fill-amber-400 shrink-0" />
                      )}
                      <span
                        className={`text-xs truncate ${
                          c.unreadCount > 0
                            ? 'font-bold text-white'
                            : 'font-semibold text-slate-100'
                        }`}
                      >
                        {c.contactName}
                      </span>
                      {c.muted && (
                        <BellOff className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                      )}
                      {c.aiAutopilot && (
                        <span
                          title="AI Auto-Pilot Active"
                          className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0"
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <span className="font-mono-num text-[10px] text-zinc-500 tabular-nums group-hover:hidden">
                        {formatCompactAge(c.lastMessageAt)}
                      </span>
                      <div className="hidden group-hover:flex focus-within:flex items-center gap-0.5">
                        <button
                          type="button"
                          title={c.pinned ? 'Unpin' : 'Pin'}
                          onClick={(e) => {
                            e.stopPropagation();
                            dataService.updateConversation(tenant.id, c.id, {
                              pinned: !c.pinned,
                            });
                          }}
                          className={`p-1 rounded hover:bg-white/[0.1] cursor-pointer ${
                            c.pinned ? 'text-sky-300' : 'text-zinc-400 hover:text-sky-200'
                          }`}
                        >
                          <Pin className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title={c.starred ? 'Unstar' : 'Star'}
                          onClick={(e) => {
                            e.stopPropagation();
                            dataService.updateConversation(tenant.id, c.id, {
                              starred: !c.starred,
                            });
                          }}
                          className={`p-1 rounded hover:bg-white/[0.1] cursor-pointer ${
                            c.starred ? 'text-amber-300' : 'text-zinc-400 hover:text-amber-200'
                          }`}
                        >
                          <Star className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          title={c.unreadCount > 0 ? 'Mark read' : 'Mark unread'}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (c.unreadCount > 0) {
                              dataService.markConversationRead(tenant.id, c.id);
                            } else {
                              dataService.markConversationUnread(tenant.id, c.id);
                            }
                          }}
                          className="p-1 rounded hover:bg-white/[0.1] text-zinc-400 hover:text-sky-200 cursor-pointer"
                        >
                          <MailOpen className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete chat with ${c.contactName}`}
                          title="Delete chat"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPendingDeleteConvs([c]);
                          }}
                          className="p-1 rounded hover:bg-red-500/20 text-zinc-400 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-zinc-400 truncate pl-5">
                    {c.lastMessagePreview}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5 pl-5">
                    <span className="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-[#161B22] border border-white/[0.08] text-slate-300">
                      {isVoiceThread ? 'Voice' : c.channel}
                    </span>
                    <span
                      className={`text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded border ${
                        c.status === 'booked'
                          ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-300'
                          : c.status === 'needs_owner'
                          ? 'bg-amber-500/12 border-amber-500/25 text-amber-300'
                          : 'bg-[#161B22] border-white/[0.08] text-slate-400'
                      }`}
                    >
                      {c.status === 'booked'
                        ? 'Booked'
                        : c.status === 'needs_owner'
                        ? isHQ
                          ? 'Needs Reply'
                          : 'Needs Owner'
                        : c.status === 'estimate_sent'
                        ? isHQ
                          ? 'Magic Link'
                          : 'Sent Quote'
                        : 'AI Handling'}
                    </span>
                    {c.priority === 'urgent' && (
                      <span className="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-red-500/15 border border-red-400/30 text-red-200">
                        Urgent
                      </span>
                    )}
                    {c.priority === 'high' && (
                      <span className="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-200">
                        High
                      </span>
                    )}
                    {(c.isSpam || c.blocked) && (
                      <span className="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/30 text-rose-200">
                        {c.blocked ? 'Blocked' : 'Spam'}
                      </span>
                    )}
                    {c.resolved && (
                      <span className="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-400/25 text-emerald-300">
                        Resolved
                      </span>
                    )}
                    {c.snoozedUntil && !c.resolved && (
                      <span className="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-amber-500/12 border border-amber-400/25 text-amber-300">
                        Snoozed
                      </span>
                    )}
                    {c.unreadCount > 0 && (
                      <span className="ml-auto w-2 h-2 rounded-full bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.85)]" />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Queue Footer */}
        <div className="px-3.5 py-2.5 border-t border-white/[0.06] bg-[#090B10] flex items-center justify-between text-[10px] font-mono-num uppercase text-slate-500">
          <span>
            {filteredConvs.length} OF {conversations.length} SHOWN
          </span>
          <span>{conversations.length} THREADS TOTAL</span>
        </div>
      </aside>

      {/* PANE 3 (Center): Live Conversation Stream & Composer */}
      <section className="flex-1 flex flex-col min-w-0 bg-[#07080D]/60">
        {activeConv ? (
          <>
            {/* Top Session Header (Inline Rename + Snooze + Resolve + Consolidated Sync) */}
            <div className="px-4 py-3 border-b border-white/[0.07] bg-[#0B0E17]/85 backdrop-blur-xl flex flex-wrap items-center justify-between gap-2 relative z-20">
              <div className="min-w-0 flex items-start gap-2">
                {(queueCollapsed || railCollapsed) && (
                  <button
                    type="button"
                    onClick={() => {
                      setQueueCollapsed(false);
                      setRailCollapsed(false);
                    }}
                    title="Show inbox sidebar & chat list"
                    className="mt-0.5 p-1.5 rounded-lg bg-[#161B22] border border-white/[0.08] text-slate-300 hover:text-sky-300 hover:border-sky-400/35 cursor-pointer shrink-0"
                  >
                    <PanelLeftOpen className="w-3.5 h-3.5" />
                  </button>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {editingName ? (
                      <form
                        onSubmit={handleSaveContactName}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={nameDraftInput}
                          onChange={(e) => setNameDraftInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') setEditingName(false);
                          }}
                          placeholder="Enter contact name..."
                          className="os-input !py-1 !px-2 !text-xs w-44"
                        />
                        <button
                          type="submit"
                          className="os-btn-primary px-2 py-1 rounded-lg text-[10.5px] cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingName(false)}
                          className="p-1 text-zinc-400 hover:text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    ) : (
                      <>
                        <h3 className="font-display text-sm font-bold tracking-tight text-slate-50 truncate">
                          {activeConv.contactName}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setNameDraftInput(
                              isRawPhoneName(activeConv.contactName)
                                ? ''
                                : activeConv.contactName
                            );
                            setEditingName(true);
                          }}
                          title="Edit contact name"
                          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] cursor-pointer transition-colors ${
                            isRawPhoneName(activeConv.contactName)
                              ? 'bg-sky-500/20 border border-sky-400/35 text-sky-200 hover:bg-sky-500/30'
                              : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06]'
                          }`}
                        >
                          <Pencil className="w-2.5 h-2.5" />
                          {isRawPhoneName(activeConv.contactName) && 'Add Name'}
                        </button>
                      </>
                    )}
                    {activeContact && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextType =
                            (activeContact.contactType || 'lead') === 'lead'
                              ? 'regular'
                              : 'lead';
                          dataService.updateContact(activeContact.id, {
                            contactType: nextType,
                          });
                          pushToast({
                            title: `Marked as ${
                              nextType === 'lead'
                                ? isHQ
                                  ? 'Lead'
                                  : 'New Request'
                                : 'Regular'
                            }`,
                          });
                        }}
                        title="Toggle contact type"
                        className={`text-[9.5px] font-mono-num uppercase px-2 py-0.5 rounded-full border cursor-pointer transition-colors ${
                          (activeContact.contactType || 'lead') === 'lead'
                            ? 'bg-sky-500/15 border-sky-400/35 text-sky-200 hover:bg-sky-500/25'
                            : 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/25'
                        }`}
                      >
                        {(activeContact.contactType || 'lead') === 'lead'
                          ? isHQ
                            ? 'Lead'
                            : 'New Request'
                          : 'Regular'}
                      </button>
                    )}
                    {activeConv.pinned && (
                      <Pin className="w-3 h-3 text-sky-400 shrink-0" />
                    )}
                    {activeConv.starred && (
                      <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                    )}
                    {activeConv.muted && (
                      <BellOff className="w-3 h-3 text-slate-500 shrink-0" />
                    )}
                  </div>

                  {editingPhoneEmail ? (
                    <form
                      onSubmit={handleSavePhoneEmail}
                      className="mt-1 flex flex-wrap items-center gap-1.5"
                    >
                      <input
                        type="tel"
                        placeholder="Phone"
                        value={phoneDraft}
                        onChange={(e) => setPhoneDraft(e.target.value)}
                        className="os-input !py-0.5 !px-2 !text-[11px] font-mono-num w-32"
                      />
                      <input
                        type="email"
                        placeholder="Email"
                        value={emailDraft}
                        onChange={(e) => setEmailDraft(e.target.value)}
                        className="os-input !py-0.5 !px-2 !text-[11px] font-mono-num w-44"
                      />
                      <button
                        type="submit"
                        className="px-2 py-0.5 rounded bg-sky-500 text-slate-950 font-bold text-[10px] cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPhoneEmail(false)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400 font-mono-num tabular-nums">
                      <span>{activeConv.channel}</span>
                      {activeConv.contactPhone && <span>· {activeConv.contactPhone}</span>}
                      {activeConv.contactEmail && (
                        <span className="truncate max-w-[180px]">
                          · {activeConv.contactEmail}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setPhoneDraft(activeConv.contactPhone || '');
                          setEmailDraft(activeConv.contactEmail || '');
                          setEditingPhoneEmail(true);
                        }}
                        title="Edit phone & email"
                        className="text-[10px] font-sans text-sky-400/80 hover:text-sky-300 cursor-pointer"
                      >
                        Edit Info
                      </button>
                      <span>·</span>
                      <span className="text-emerald-400">
                        ${activeConv.estimatedValue.toLocaleString()}
                      </span>
                      {activeConv.snoozedUntil && (
                        <span className="text-amber-300">
                          · Snoozed until {formatMessageTimestamp(activeConv.snoozedUntil)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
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
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono-num font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    activeConv.aiAutopilot
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/[0.04] border-white/[0.08] text-zinc-400'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      activeConv.aiAutopilot
                        ? 'bg-emerald-400 animate-pulse'
                        : 'bg-zinc-500'
                    }`}
                  />
                  {activeConv.aiAutopilot ? 'AI LIVE' : 'MANUAL'}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    routeCtx?.openDialer({
                      phone: activeConv.contactPhone,
                      contactName: activeConv.contactName,
                      conversationId: activeConv.id,
                    })
                  }
                  className="pd-btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                >
                  <Phone className="w-3 h-3 text-emerald-400" />
                  Call
                </button>

                {/* Consolidated Sync ▾ Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setSyncMenuOpen((v) => !v);
                      setSnoozeMenuOpen(false);
                    }}
                    className="pd-btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3 h-3 text-sky-300 ${
                        syncingVoice || syncingEmail ? 'animate-spin' : ''
                      }`}
                    />
                    Sync
                    <ChevronDown className="w-3 h-3 text-zinc-400" />
                  </button>
                  {syncMenuOpen && (
                    <div className="absolute right-0 top-full mt-1.5 w-60 rounded-2xl bg-[#131624]/95 backdrop-blur-2xl border border-white/[0.12] p-2 shadow-2xl z-30 space-y-1">
                      <button
                        type="button"
                        disabled={syncingVoice}
                        onClick={() => {
                          setSyncMenuOpen(false);
                          void handleSyncGoogleVoiceInInbox();
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/[0.06] flex items-center justify-between gap-2 text-xs text-zinc-100 cursor-pointer disabled:opacity-50"
                      >
                        <div>
                          <p className="font-medium inline-flex items-center gap-1.5">
                            <Phone className="w-3 h-3 text-emerald-400" />
                            Sync Voice Alerts
                          </p>
                          <p className="text-[10px] text-zinc-500 font-mono-num">
                            {lastVoiceSyncAt
                              ? `Last: ${formatCompactAge(lastVoiceSyncAt)}`
                              : 'Not synced this session'}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        disabled={syncingEmail}
                        onClick={() => {
                          setSyncMenuOpen(false);
                          void handleSyncRoutedEmailsInInbox();
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl hover:bg-white/[0.06] flex items-center justify-between gap-2 text-xs text-zinc-100 cursor-pointer disabled:opacity-50"
                      >
                        <div>
                          <p className="font-medium inline-flex items-center gap-1.5">
                            <Mail className="w-3 h-3 text-sky-300" />
                            Sync Routed Emails
                          </p>
                          <p className="text-[10px] text-zinc-500 font-mono-num">
                            {lastEmailSyncAt
                              ? `Last: ${formatCompactAge(lastEmailSyncAt)}`
                              : 'Not synced this session'}
                          </p>
                        </div>
                      </button>
                    </div>
                  )}
                </div>

                {/* Snooze Dropdown (Shortcut: H) */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setSnoozeMenuOpen((v) => !v);
                      setSyncMenuOpen(false);
                    }}
                    title="Snooze thread (H)"
                    className={`px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                      activeConv.snoozedUntil
                        ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                        : 'pd-btn-secondary'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    <span className="hidden sm:inline">Snooze</span>
                  </button>
                  {snoozeMenuOpen && (
                    <div className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl bg-[#131624]/95 backdrop-blur-2xl border border-white/[0.12] p-2 shadow-2xl z-30 space-y-1 text-xs">
                      <p className="pd-eyebrow !text-[10px] px-2 pb-1 border-b border-white/[0.07]">
                        Snooze Until (H)
                      </p>
                      {[
                        { label: 'In 1 hour', hrs: 1 },
                        { label: 'In 3 hours', hrs: 3 },
                        { label: 'Tomorrow 9 AM', hrs: 24 },
                        { label: 'Next Week', hrs: 168 },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() =>
                            handleSnooze(activeConv, opt.label, opt.hrs)
                          }
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-zinc-200 cursor-pointer"
                        >
                          {opt.label}
                        </button>
                      ))}
                      {activeConv.snoozedUntil && (
                        <button
                          type="button"
                          onClick={() => {
                            dataService.updateConversation(
                              tenant.id,
                              activeConv.id,
                              { snoozedUntil: undefined }
                            );
                            setSnoozeMenuOpen(false);
                            pushToast({ title: 'Snooze cleared' });
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg border-t border-white/[0.07] text-amber-300 hover:bg-amber-500/10 cursor-pointer"
                        >
                          Clear Snooze
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Mark Resolved Button (Shortcut: E) */}
                <button
                  type="button"
                  onClick={() => handleToggleResolve(activeConv)}
                  title={activeConv.resolved ? 'Reopen thread (E)' : 'Mark resolved (E)'}
                  className={`px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer ${
                    activeConv.resolved
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                      : 'pd-btn-secondary hover:!border-emerald-400/40'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">
                    {activeConv.resolved ? 'Reopen' : 'Resolve'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={openQuickBookToggle}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                >
                  <CalendarPlus className="w-3 h-3" />
                  Book Slot
                </button>

                <select
                  value={activeConv.status}
                  onChange={(e) =>
                    dataService.updateConversation(tenant.id, activeConv.id, {
                      status: e.target.value as ClientConversationStatus,
                    })
                  }
                  aria-label="Conversation status"
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-mono-num font-semibold uppercase border focus:outline-none cursor-pointer ${
                    activeConv.status === 'booked'
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : activeConv.status === 'estimate_sent'
                      ? 'bg-blue-500/15 border-blue-400/35 text-blue-200'
                      : activeConv.status === 'ai_handling'
                      ? 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                      : 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                  }`}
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

                {isHQ && (
                  <button
                    type="button"
                    onClick={handleOpenAddToPipelineModal}
                    title="Add chat to Sales Pipeline"
                    className="px-2 py-1 rounded-lg bg-sky-500/12 hover:bg-sky-500/20 border border-sky-400/30 text-[11px] font-medium text-sky-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Kanban className="w-3 h-3" />
                    <span className="hidden xl:inline">Pipeline</span>
                  </button>
                )}

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen((v) => !v);
                      setSnoozeMenuOpen(false);
                      setSyncMenuOpen(false);
                    }}
                    aria-label="More chat actions"
                    title="More chat actions"
                    className="p-1.5 rounded-lg border border-white/[0.08] bg-[#161B22] text-slate-300 hover:text-white hover:border-sky-400/35 cursor-pointer"
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                  </button>
                  {moreMenuOpen && (
                    <div className="absolute right-0 top-full mt-1.5 w-56 rounded-2xl bg-[#131624]/95 backdrop-blur-2xl border border-white/[0.12] p-1.5 shadow-2xl z-30 text-xs space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          dataService.updateConversation(tenant.id, activeConv.id, {
                            pinned: !activeConv.pinned,
                          });
                          setMoreMenuOpen(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-slate-200 flex items-center gap-2 cursor-pointer"
                      >
                        <Pin className="w-3.5 h-3.5 text-sky-400" />
                        {activeConv.pinned ? 'Unpin Chat (P)' : 'Pin Chat (P)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dataService.updateConversation(tenant.id, activeConv.id, {
                            starred: !activeConv.starred,
                          });
                          setMoreMenuOpen(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-slate-200 flex items-center gap-2 cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5 text-amber-400" />
                        {activeConv.starred ? 'Unstar Chat (S)' : 'Star Chat (S)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeConv.unreadCount > 0) {
                            dataService.markConversationRead(tenant.id, activeConv.id);
                          } else {
                            dataService.markConversationUnread(tenant.id, activeConv.id);
                          }
                          setMoreMenuOpen(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-slate-200 flex items-center gap-2 cursor-pointer"
                      >
                        <MailOpen className="w-3.5 h-3.5 text-sky-300" />
                        {activeConv.unreadCount > 0 ? 'Mark as Read (U)' : 'Mark as Unread (U)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dataService.updateConversation(tenant.id, activeConv.id, {
                            muted: !activeConv.muted,
                          });
                          pushToast({
                            title: !activeConv.muted ? 'Chat muted' : 'Chat unmuted',
                          });
                          setMoreMenuOpen(false);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-slate-200 flex items-center gap-2 cursor-pointer"
                      >
                        {activeConv.muted ? (
                          <BellRing className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <BellOff className="w-3.5 h-3.5 text-slate-400" />
                        )}
                        {activeConv.muted ? 'Unmute Notifications' : 'Mute Notifications'}
                      </button>

                      <div className="my-1 border-t border-white/[0.07] px-2 pt-1.5 pb-1">
                        <p className="text-[10px] font-mono-num uppercase text-slate-500 mb-1">
                          Priority
                        </p>
                        <div className="grid grid-cols-3 gap-1">
                          {(['normal', 'high', 'urgent'] as const).map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() => {
                                dataService.updateConversation(tenant.id, activeConv.id, {
                                  priority: p,
                                });
                                setMoreMenuOpen(false);
                              }}
                              className={`py-1 rounded text-[10px] capitalize cursor-pointer border ${
                                (activeConv.priority || 'normal') === p
                                  ? p === 'urgent'
                                    ? 'bg-red-500/20 border-red-400/40 text-red-200'
                                    : p === 'high'
                                    ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                                    : 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                                  : 'bg-white/[0.03] border-white/[0.07] text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {p}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="border-t border-white/[0.07] pt-1 space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            const next = !activeConv.isSpam;
                            dataService.updateConversation(tenant.id, activeConv.id, {
                              isSpam: next,
                              ...(next ? { unreadCount: 0 } : {}),
                            });
                            pushToast({
                              title: next ? 'Marked as spam' : 'Removed from spam',
                            });
                            setMoreMenuOpen(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-amber-500/12 text-amber-200 flex items-center gap-2 cursor-pointer"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" />
                          {activeConv.isSpam ? 'Not Spam (Restore)' : 'Mark as Spam'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !activeConv.blocked;
                            dataService.updateConversation(tenant.id, activeConv.id, {
                              blocked: next,
                              ...(next ? { unreadCount: 0, aiAutopilot: false } : {}),
                            });
                            pushToast({
                              title: next ? 'Sender blocked' : 'Sender unblocked',
                            });
                            setMoreMenuOpen(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-rose-500/12 text-rose-200 flex items-center gap-2 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {activeConv.blocked ? 'Unblock Sender' : 'Block Sender'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            setPendingDeleteConvs([activeConv]);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-red-500/15 text-red-300 flex items-center gap-2 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete Chat
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setPendingDeleteConvs([activeConv])}
                  aria-label="Delete chat"
                  title="Delete chat"
                  className="p-1.5 rounded-lg border border-white/[0.08] bg-[#161B22] text-slate-400 hover:text-red-300 hover:border-red-500/40 hover:bg-red-500/12 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setInspectorOpen((v) => !v)}
                  aria-label="Toggle customer intel rail"
                  className="pd-btn-secondary p-1.5 rounded-lg cursor-pointer"
                >
                  {inspectorOpen ? (
                    <PanelRightClose className="w-3.5 h-3.5" />
                  ) : (
                    <PanelRightOpen className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Sticky AI Thread Brief & Next Best Action Banner */}
            {activeBrief && (
              <AiThreadBriefBanner
                conversation={activeConv}
                brief={activeBrief}
                loading={refreshingBrief}
                nowMs={nowMs}
                isHQ={isHQ}
                onRefresh={() => void handleRefreshBrief()}
                onRunNextBestAction={handleRunNextBestAction}
              />
            )}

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
                    className="os-input rounded-lg px-2 py-1 text-xs"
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
                          customerEmail: activeConv.contactEmail,
                          startsAt: slot.startsAt,
                          endsAt: slot.endsAt,
                          price: activeConv.estimatedValue || 290,
                          conversationId: activeConv.id,
                        });
                        if (res.ok) {
                          setQuickBookOpen(false);
                          pushToast({
                            title: `Booked ${slot.label}`,
                            description: res.appointment.meetLink
                              ? 'Confirmed with Google Meet attached.'
                              : 'Confirmed on calendar & chat.',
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

            {(activeConv.isSpam || activeConv.blocked) && (
              <div className="px-4 py-2 bg-rose-500/12 border-b border-rose-500/30 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-rose-200 inline-flex items-center gap-1.5 font-medium">
                  {activeConv.blocked ? (
                    <Ban className="w-3.5 h-3.5 text-rose-400" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                  )}
                  {activeConv.blocked
                    ? 'Sender blocked — hidden from Active inbox'
                    : 'Marked as spam — hidden from Active inbox'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    dataService.updateConversation(tenant.id, activeConv.id, {
                      isSpam: false,
                      blocked: false,
                    });
                    pushToast({ title: 'Restored to Active inbox' });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer"
                >
                  Restore to Inbox
                </button>
              </div>
            )}

            {pinnedMessages.length > 0 && (
              <div className="px-4 py-2 bg-sky-500/[0.08] border-b border-sky-400/20 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    const target = pinnedMessages[pinnedMessages.length - 1];
                    document
                      .getElementById(`msg-${target.id}`)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  className="flex items-center gap-2 text-sky-100 hover:text-white min-w-0 cursor-pointer text-left"
                >
                  <Pin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="font-mono-num text-[10px] uppercase text-sky-300 shrink-0">
                    {pinnedMessages.length} Pinned
                  </span>
                  <span className="truncate text-slate-300">
                    {pinnedMessages[pinnedMessages.length - 1].body}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = pinnedMessages[pinnedMessages.length - 1];
                    dataService.toggleMessagePinned(
                      tenant.id,
                      activeConv.id,
                      target.id
                    );
                    pushToast({ title: 'Unpinned message' });
                  }}
                  className="text-[10px] text-slate-400 hover:text-sky-200 cursor-pointer shrink-0"
                >
                  Unpin latest
                </button>
              </div>
            )}

            {/* Message Stream (Rich Interactive Timeline Cards + Co-Pilot Hover Bar) */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {messages.map((m) =>
                m.sender === 'system' ? (
                  <RichSystemEventCard
                    key={m.id}
                    message={m}
                    conversation={activeConv}
                    estimates={allEstimates}
                    formatTimestamp={formatMessageTimestamp}
                    onCopy={handleCopyText}
                    onAddCallNote={(msg) => {
                      setComposerChannel('Internal Note');
                      setComposerText(`Call note (${msg.body.slice(0, 50)}): `);
                      composerRef.current?.focus();
                    }}
                    onFollowUpSms={() => {
                      const greet = isRawPhoneName(activeConv.contactName)
                        ? 'there'
                        : activeConv.contactName.split(' ')[0];
                      setComposerChannel('SMS');
                      setComposerText(
                        `Hey ${greet}! Following up on our quick call — let me know if you have any questions about ${activeConv.requestedService} from ${tenant.name}!`
                      );
                      composerRef.current?.focus();
                    }}
                    onOpenJobPrep={() => onNavigate('booking_hub')}
                    onResendPortal={(est: EstimateInvoice) => {
                      const url = est.portalToken
                        ? buildPortalUrl(est.portalToken)
                        : linkedPortalUrl;
                      setComposerChannel('SMS');
                      setComposerText(
                        `Hey ${
                          isRawPhoneName(activeConv.contactName)
                            ? 'there'
                            : activeConv.contactName.split(' ')[0]
                        }! Here is your estimate & approval link ($${est.amount.toLocaleString()}): ${url}`
                      );
                      pushToast({ title: 'Portal resend link loaded in composer' });
                      composerRef.current?.focus();
                    }}
                  />
                ) : (
                  <RichMessageBubble
                    key={m.id}
                    message={m}
                    quotedMessage={
                      m.quotedMessageId ? messageById.get(m.quotedMessageId) : undefined
                    }
                    conversation={activeConv}
                    isHQ={isHQ}
                    translating={translatingId === m.id}
                    photoQuoting={photoQuotingMsgId === m.id}
                    formatTimestamp={formatMessageTimestamp}
                    onReplyQuote={(msg) => {
                      setQuotedMessage(msg);
                      composerRef.current?.focus();
                    }}
                    onTranslate={(msg) => void handleTranslateMessage(msg)}
                    onCreateTaskFromMsg={(msg) => {
                      const created = dataService.addTask(tenant.id, {
                        title: `Follow up: ${msg.body.slice(0, 55)}${
                          msg.body.length > 55 ? '…' : ''
                        }`,
                        priority: 'high',
                        dueTime: 'Today',
                        contactName: activeConv.contactName,
                        conversationId: activeConv.id,
                      });
                      pushToast({
                        title: 'Task created from message',
                        description: created.title,
                        action: {
                          label: 'View Tasks',
                          onClick: () => onNavigate('command_center'),
                        },
                      });
                    }}
                    onCopy={handleCopyText}
                    onPhotoQuote={(msg) => void handlePhotoQuoteFromMessage(msg)}
                    onTogglePin={(msg) => {
                      const next = dataService.toggleMessagePinned(
                        tenant.id,
                        activeConv.id,
                        msg.id
                      );
                      pushToast({
                        title: next ? 'Message pinned' : 'Message unpinned',
                      });
                    }}
                    onEditMessage={(msg, nextBody) => {
                      dataService.editMessage(
                        tenant.id,
                        activeConv.id,
                        msg.id,
                        nextBody
                      );
                      pushToast({ title: 'Message updated' });
                    }}
                    onDeleteMessage={(msg) => {
                      dataService.deleteMessage(
                        tenant.id,
                        activeConv.id,
                        msg.id
                      );
                      pushToast({ title: 'Message deleted' });
                    }}
                    onCancelScheduled={(msg) => {
                      dataService.deleteMessage(
                        tenant.id,
                        activeConv.id,
                        msg.id
                      );
                      pushToast({ title: 'Scheduled send cancelled' });
                    }}
                  />
                )
              )}
            </div>

            {/* Booked Status Banner (Reference Bottom Bar Feel + Reopen Control) */}
            {activeConv.status === 'booked' && (
              <div className="px-4 py-2 bg-emerald-500/10 border-t border-emerald-500/25 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-emerald-200 font-medium inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Conversation Booked · Logged in Calendar &amp; Gained Revenue
                </span>
                <button
                  type="button"
                  onClick={() =>
                    dataService.updateConversation(tenant.id, activeConv.id, {
                      status: 'needs_owner',
                    })
                  }
                  className="text-emerald-300 hover:text-white inline-flex items-center gap-1 font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reopen to Active
                </button>
              </div>
            )}

            {/* Smart Composer Unified Floating Dock */}
            <div className="p-2.5 pt-1 bg-[#06070A]">
              <div
                className={`rounded-2xl border border-white/[0.08] bg-[#0E1117] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] relative ${
                  aiDrafting || listeningVoice || Boolean(rewritingTone)
                    ? 'hq-ai-breathing'
                    : ''
                }`}
              >
                <div className="p-3 relative space-y-2.5 rounded-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex p-0.5 rounded-xl bg-[#090B10] border border-white/[0.07]">
                      {(['SMS', 'Email', 'Internal Note'] as const).map((ch) => {
                        const active = composerChannel === ch;
                        return (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => {
                              setComposerChannel(ch);
                              setShowMentionPicker(false);
                              setScheduleMenuOpen(false);
                            }}
                            className={`relative px-3 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              active
                                ? ch === 'Internal Note'
                                  ? 'text-slate-950'
                                  : 'text-white'
                                : 'text-slate-400 hover:text-slate-100'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="inbox-composer-channel"
                                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                className={`absolute inset-0 rounded-lg ${
                                  ch === 'Internal Note'
                                    ? 'bg-amber-400'
                                    : 'bg-[#161B22] border border-sky-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                                }`}
                              />
                            )}
                            <span className="relative z-10 inline-flex items-center gap-1">
                              {ch === 'Email' ? (
                                <Mail className="w-3 h-3" />
                              ) : ch === 'Internal Note' ? (
                                <Lock className="w-3 h-3" />
                              ) : (
                                <MessageSquare className="w-3 h-3" />
                              )}
                              {ch}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                  <div className="flex items-center gap-2 text-[10.5px] text-zinc-400">
                    {aiDrafting || rewritingTone ? (
                      <span className="inline-flex items-center gap-1.5 text-sky-300 font-mono-num text-[10.5px]">
                        <span className="mkt-fluid-core w-2.5 h-2.5 rounded-full" />
                        AI Co-Pilot active...
                      </span>
                    ) : listeningVoice ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-300 font-mono-num text-[10.5px]">
                        <span className="mkt-fluid-core w-2.5 h-2.5 rounded-full" />
                        Truck Mode listening...
                      </span>
                    ) : composerChannel === 'Email' ? (
                      <span className="truncate">
                        From:{' '}
                        <span className="text-sky-300 font-medium">
                          {integration.gmail.connectedEmail ||
                            tenant.email ||
                            'Connect Gmail in Settings'}
                        </span>
                      </span>
                    ) : (
                      <span className="hidden sm:inline font-mono-num text-zinc-500">
                        <kbd className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.08]">
                          /
                        </kbd>{' '}
                        commands ·{' '}
                        <kbd className="px-1.5 py-0.5 rounded bg-white/[0.05] border border-white/[0.08]">
                          ⌘↵
                        </kbd>{' '}
                        send
                      </span>
                    )}
                  </div>
                </div>

                {/* Raycast-style Slash Command Menu */}
                {showSnippetPicker && (
                  <div className="absolute bottom-full left-3.5 right-3.5 mb-2 rounded-2xl bg-[#131624]/95 backdrop-blur-2xl border border-white/[0.12] p-2.5 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.85)] z-30 space-y-1.5 max-h-72 overflow-y-auto">
                    <div className="flex items-center justify-between px-1.5 pb-1 border-b border-white/[0.07] text-[11px] text-zinc-400">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
                        <Slash className="w-3 h-3 text-sky-300" />
                        Slash Commands &amp; Snippets
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setShowSnippetPicker(false);
                          onOpenSnippetsDrawer();
                        }}
                        className="text-sky-300 hover:underline cursor-pointer"
                      >
                        Manage Snippets →
                      </button>
                    </div>
                    {slashCommands.length === 0 ? (
                      <p className="text-xs text-zinc-500 px-2 py-2">
                        No matching commands or snippets.
                      </p>
                    ) : (
                      slashCommands.map((item, idx) => (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setSlashIndex(idx)}
                          onClick={item.run}
                          className={`w-full text-left rounded-xl px-3 py-2 border flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            idx === slashIndex
                              ? 'bg-sky-500/18 border-sky-400/40 text-white'
                              : 'bg-white/[0.02] hover:bg-white/[0.06] border-transparent text-zinc-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <span className="font-mono-num text-[11px] text-sky-300 mr-2 font-semibold">
                              {item.cmd}
                            </span>
                            <span className="text-xs font-medium">{item.title}</span>
                            <p className="text-[10.5px] text-zinc-400 truncate">
                              {item.subtitle}
                            </p>
                          </div>
                          {idx === slashIndex && (
                            <span className="text-[10px] font-mono-num text-sky-200 shrink-0">
                              ↵
                            </span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                )}

                {/* Internal Note @Mentions Picker */}
                {showMentionPicker && composerChannel === 'Internal Note' && (
                  <div className="absolute bottom-full left-3.5 right-3.5 mb-2 rounded-2xl bg-[#181611]/95 backdrop-blur-2xl border border-amber-400/30 p-2.5 shadow-2xl z-30 space-y-1 max-h-56 overflow-y-auto">
                    <p className="px-1.5 pb-1 text-[10px] font-mono-num uppercase text-amber-300">
                      Mention Team Member or AI Agent
                    </p>
                    {mentionCandidates.map((cand) => (
                      <button
                        key={cand.id}
                        type="button"
                        onClick={() => {
                          const updated = composerText.replace(
                            /@[^@\s]*$/,
                            `@${cand.name} `
                          );
                          setComposerText(updated);
                          setSelectedMentions((prev) =>
                            prev.includes(cand.name) ? prev : [...prev, cand.name]
                          );
                          setShowMentionPicker(false);
                          setMentionQuery('');
                          composerRef.current?.focus();
                        }}
                        className="w-full text-left px-3 py-1.5 rounded-xl hover:bg-amber-500/15 flex items-center justify-between text-xs text-zinc-100 cursor-pointer"
                      >
                        <span className="font-semibold">@{cand.name}</span>
                        <span className="text-[10px] text-amber-300/80 font-mono-num">
                          {cand.role}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Quoted Reply Preview */}
                {quotedMessage && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-sky-500/10 border border-sky-400/25 px-3 py-1.5 text-[11px]">
                    <span className="truncate text-sky-100">
                      <strong className="text-sky-300 mr-1.5">Replying to:</strong>
                      {quotedMessage.body}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuotedMessage(null)}
                      className="text-zinc-400 hover:text-white cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => void handleSendOwnerMessage(e)}
                  className="space-y-2.5"
                >
                  {composerChannel === 'Email' && (
                    <div className="space-y-2">
                      {emailSenderOptions.length > 0 && (
                        <div className="flex items-center gap-2 rounded-xl bg-[#090B10] border border-white/[0.08] px-3 py-1.5 text-xs">
                          <span className="text-[11px] font-medium text-zinc-400 shrink-0">
                            From:
                          </span>
                          <select
                            aria-label="Send email from address"
                            value={effectiveFromOption.email}
                            onChange={(e) => setSelectedFromEmail(e.target.value)}
                            className="flex-1 bg-transparent text-xs text-sky-200 font-mono-num focus:outline-none cursor-pointer"
                          >
                            {emailSenderOptions.map((opt) => (
                              <option
                                key={opt.email}
                                value={opt.email}
                                className="bg-[#090B10] text-slate-100"
                              >
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                      <input
                        type="text"
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        placeholder={`Email Subject (e.g. ${activeConv.requestedService} — ${tenant.name})`}
                        className="os-input !py-2 !text-xs w-full border-sky-400/30 focus:border-sky-400"
                      />
                    </div>
                  )}

                  <textarea
                    ref={composerRef}
                    rows={
                      composerText.length > 95
                        ? 4
                        : composerChannel === 'Email' ||
                          composerText.includes('\n')
                        ? 3
                        : 2
                    }
                    value={composerText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setComposerText(val);
                      if (val.startsWith('/')) {
                        setShowSnippetPicker(true);
                        setSlashIndex(0);
                      } else if (showSnippetPicker && !val.startsWith('/')) {
                        setShowSnippetPicker(false);
                      }
                      if (composerChannel === 'Internal Note') {
                        const mMatch = val.match(/@([A-Za-z0-9._-]*)$/);
                        if (mMatch) {
                          setMentionQuery(mMatch[1] || '');
                          setShowMentionPicker(true);
                        } else {
                          setShowMentionPicker(false);
                        }
                      }
                    }}
                    onKeyDown={(e) => {
                      if (showSnippetPicker && slashCommands.length > 0) {
                        if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          setSlashIndex((i) => (i + 1) % slashCommands.length);
                          return;
                        }
                        if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          setSlashIndex(
                            (i) => (i - 1 + slashCommands.length) % slashCommands.length
                          );
                          return;
                        }
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          slashCommands[slashIndex]?.run();
                          return;
                        }
                        if (e.key === 'Escape') {
                          e.preventDefault();
                          setShowSnippetPicker(false);
                          return;
                        }
                      }
                      if (e.key === 'Escape' && showMentionPicker) {
                        e.preventDefault();
                        setShowMentionPicker(false);
                        return;
                      }
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        void handleSendOwnerMessage();
                        return;
                      }
                      if (
                        sendOnEnter &&
                        e.key === 'Enter' &&
                        !e.shiftKey &&
                        composerChannel !== 'Email'
                      ) {
                        e.preventDefault();
                        void handleSendOwnerMessage();
                      }
                    }}
                    placeholder={
                      composerChannel === 'Email'
                        ? 'Write your email reply... (signature auto-appended on send)'
                        : composerChannel === 'Internal Note'
                        ? 'Add internal team note... (type "@" to mention team or AI agent)'
                        : 'Reply to customer... (type "/" for commands & snippets)'
                    }
                    className={`os-input w-full !py-2.5 !px-3.5 text-xs sm:text-sm resize-none ${
                      composerChannel === 'Internal Note'
                        ? '!border-amber-500/35 focus:!border-amber-400'
                        : composerChannel === 'Email'
                        ? '!border-sky-400/30 focus:!border-sky-400'
                        : ''
                    }`}
                  />

                  {/* AI Co-Pilot Tone & Rewrite Bar */}
                  {composerText.trim().length > 4 &&
                    !composerText.startsWith('/') &&
                    composerChannel !== 'Internal Note' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono-num uppercase text-[#38BDF8] inline-flex items-center gap-1 mr-1">
                          <Wand2 className="w-3 h-3" />
                          Rewrite:
                        </span>
                        {(
                          [
                            { id: 'shorter', label: 'Shorter' },
                            { id: 'friendlier', label: 'Friendlier' },
                            { id: 'urgent', label: 'More Urgent' },
                            { id: 'grammar', label: 'Fix Grammar' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={Boolean(rewritingTone)}
                            onClick={() => void handleRewriteDraft(opt.id)}
                            className="px-2 py-0.5 rounded-full bg-[#161B22] hover:bg-sky-500/15 border border-white/[0.08] hover:border-sky-400/35 text-[10.5px] font-medium text-slate-200 cursor-pointer transition-colors disabled:opacity-50"
                          >
                            {rewritingTone === opt.id ? '...' : opt.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={Boolean(rewritingTone)}
                          onClick={() => void handleTranslateComposer()}
                          className="px-2 py-0.5 rounded-full bg-[#161B22] hover:bg-white/[0.08] border border-white/[0.08] text-[10.5px] font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Languages className="w-2.5 h-2.5" />
                          {rewritingTone === 'translate' ? '...' : 'Translate'}
                        </button>
                      </div>
                    )}

                  {photoQuoteBanner && (
                    <div className="rounded-xl bg-sky-500/10 border border-sky-400/30 px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sky-100">
                        <strong>Photo Ballpark:</strong> ${photoQuoteBanner.lowEstimate}–${photoQuoteBanner.highEstimate} · {photoQuoteBanner.detectedScope}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPhotoQuoteBanner(null)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {composerImage && (
                    <div className="flex items-center gap-2 rounded-xl bg-white/[0.04] border border-white/10 px-3 py-1.5 text-[11px] text-zinc-300">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={composerImage}
                        alt="Attached preview"
                        className="w-8 h-8 rounded object-cover border border-white/15"
                      />
                      <span className="flex-1 truncate">Photo attached</span>
                      <button
                        type="button"
                        onClick={() => setComposerImage(null)}
                        className="text-zinc-400 hover:text-red-300 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {voiceSuggestion && voiceSuggestion.type !== 'none' && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-3 py-2 text-[11px]">
                      <span className="text-emerald-200 inline-flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        Truck Mode Action Ready
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (voiceSuggestion.type === 'attach_estimate') {
                              const amt = Math.max(10, Number(voiceSuggestion.value) || activeConv.estimatedValue || 250);
                              dataService.createAndSendEstimate(tenant.id, {
                                conversationId: activeConv.id,
                                customerName: activeConv.contactName,
                                serviceName: activeConv.requestedService || 'Service Estimate',
                                amount: amt,
                              });
                              pushToast({ title: `Attached $${amt} estimate to thread` });
                            } else if (voiceSuggestion.type === 'set_eta') {
                              const mins = Math.max(5, Number(voiceSuggestion.value) || 15);
                              const linkedApt = allAppointments.find(
                                (a) => a.conversationId === activeConv.id
                              );
                              if (linkedApt) {
                                dataService.setJobOnMyWay(tenant.id, linkedApt.id, mins);
                                pushToast({ title: `Live ETA updated to ${mins} mins` });
                              } else {
                                pushToast({
                                  title: `ETA ${mins}m noted in SMS`,
                                  description: 'Send the draft below to alert the customer.',
                                });
                              }
                            }
                            setVoiceSuggestion(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold cursor-pointer"
                        >
                          {voiceSuggestion.label || 'Apply Action'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setVoiceSuggestion(null)}
                          className="text-zinc-400 hover:text-white cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowSnippetPicker((v) => !v);
                          setSlashIndex(0);
                        }}
                        className="pd-btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Slash className="w-3 h-3" />
                        Commands
                      </button>
                      {composerChannel !== 'Internal Note' && (
                        <>
                          <button
                            type="button"
                            onClick={handleVoiceTruckMode}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                              listeningVoice
                                ? 'bg-red-500/20 border-red-400/50 text-red-200'
                                : 'pd-btn-secondary'
                            }`}
                            title="Hands-free Truck Mode voice dictation"
                          >
                            {listeningVoice && (
                              <span className="mkt-fluid-core w-2 h-2 rounded-full" />
                            )}
                            {listeningVoice ? (
                              <MicOff className="w-3 h-3" />
                            ) : (
                              <Mic className="w-3 h-3 text-emerald-400" />
                            )}
                            {listeningVoice ? 'Listening...' : 'Truck Mode'}
                          </button>
                          <button
                            type="button"
                            onClick={handleAiDraft}
                            disabled={aiDrafting}
                            className="px-2.5 py-1.5 rounded-lg bg-sky-500/12 hover:bg-sky-500/20 border border-sky-400/30 text-[11px] font-medium text-sky-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                          >
                            <Sparkles className="w-3 h-3 text-[#38BDF8]" />
                            {aiDrafting
                              ? 'Drafting...'
                              : composerChannel === 'Email'
                              ? 'AI Email Draft'
                              : 'AI Draft'}
                          </button>
                        </>
                      )}
                      {composerChannel === 'SMS' && (
                        <label className="pd-btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer">
                          <ImagePlus className="w-3 h-3" />
                          Photo
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const f = e.target.files?.[0];
                              if (!f) return;
                              try {
                                const { dataUrl } = await compressImageFile(f, {
                                  maxWidth: 800,
                                  maxBytes: 120_000,
                                });
                                setComposerImage(dataUrl);
                              } catch {
                                pushToast({
                                  tone: 'error',
                                  title: 'Could not attach image',
                                });
                              }
                            }}
                          />
                        </label>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setComposerText((prev) =>
                            `${prev ? prev + ' ' : ''}Grab an open time here: ${
                              tenant.customValues.booking_url
                            }`
                          )
                        }
                        className="pd-btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CalendarPlus className="w-3 h-3" />
                        Insert Booking Link
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 relative">
                      {(composerText.trim() || composerImage || quotedMessage) && (
                        <button
                          type="button"
                          onClick={() => {
                            setComposerText('');
                            setComposerImage(null);
                            setQuotedMessage(null);
                          }}
                          title="Clear current draft"
                          className="pd-btn-secondary px-2 py-1.5 rounded-lg text-[11px] text-slate-300 hover:text-red-200 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                          Clear
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleToggleSendOnEnter}
                        title="Toggle Enter vs Cmd/Ctrl+Enter send behavior"
                        className="px-2 py-1.5 rounded-lg bg-[#161B22] border border-white/[0.08] text-[10px] font-mono-num text-slate-400 hover:text-sky-200 hover:border-sky-400/35 cursor-pointer"
                      >
                        {sendOnEnter ? '↵ Send' : '⌘↵ Send'}
                      </button>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setShortcutsHelpOpen((v) => !v)}
                          title="Keyboard shortcuts (?)"
                          aria-label="Keyboard shortcuts"
                          className="p-1.5 rounded-lg bg-[#161B22] border border-white/[0.08] text-slate-400 hover:text-white cursor-pointer"
                        >
                          <HelpCircle className="w-3.5 h-3.5" />
                        </button>
                        {shortcutsHelpOpen && (
                          <div className="absolute bottom-full right-0 mb-2 w-56 rounded-2xl bg-[#131624]/95 backdrop-blur-2xl border border-white/[0.12] p-3 shadow-2xl z-30 text-[11px] space-y-1.5">
                            <p className="font-mono-num text-[10px] uppercase text-sky-300 pb-1 border-b border-white/[0.07]">
                              Inbox Shortcuts
                            </p>
                            {[
                              ['J / K', 'Next / Previous chat'],
                              ['R', 'Focus reply box'],
                              ['E', 'Resolve / Reopen'],
                              ['U', 'Toggle Unread / Read'],
                              ['S', 'Star / Unstar chat'],
                              ['P', 'Pin / Unpin chat'],
                              ['H', 'Snooze menu'],
                              ['Esc', 'Close menus & modals'],
                            ].map(([k, desc]) => (
                              <div
                                key={k}
                                className="flex items-center justify-between gap-2 text-slate-300"
                              >
                                <span>{desc}</span>
                                <kbd className="px-1.5 py-0.5 rounded bg-white/[0.07] font-mono-num text-[10px] text-slate-100">
                                  {k}
                                </kbd>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {composerText.trim() && composerChannel === 'SMS' && (
                        <>
                          <a
                            href={`sms:${activeConv.contactPhone.replace(
                              /[^+\d]/g,
                              ''
                            )}?&body=${encodeURIComponent(composerText)}`}
                            className="pd-btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] inline-flex items-center gap-1"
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
                            className="pd-btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] inline-flex items-center gap-1 cursor-pointer"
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

                      {/* Split Send + Schedule Send Dropdown */}
                      <div className="inline-flex rounded-lg overflow-hidden shadow-[0_4px_14px_-2px_rgba(37,99,235,0.45)]">
                        <button
                          type="submit"
                          disabled={!composerText.trim() || sendingEmail}
                          className={`px-3.5 py-1.5 disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                            composerChannel === 'Email'
                              ? 'os-btn-primary'
                              : composerChannel === 'Internal Note'
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                              : 'os-btn-primary'
                          }`}
                        >
                          {composerChannel === 'Email'
                            ? sendingEmail
                              ? 'Sending...'
                              : 'Send via Gmail'
                            : composerChannel === 'Internal Note'
                            ? 'Save Note'
                            : 'Send'}
                          <Send className="w-3.5 h-3.5" />
                        </button>
                        {composerChannel === 'SMS' && (
                          <button
                            type="button"
                            disabled={!composerText.trim()}
                            onClick={() => setScheduleMenuOpen((v) => !v)}
                            aria-label="Schedule send"
                            title="Schedule send"
                            className="px-1.5 py-1.5 bg-[#1D4ED8] hover:bg-[#2563EB] border-l border-sky-300/25 text-white disabled:opacity-40 cursor-pointer"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {scheduleMenuOpen && composerChannel === 'SMS' && (
                        <div className="absolute bottom-full right-0 mb-2 w-60 rounded-2xl bg-[#131624]/95 backdrop-blur-2xl border border-white/[0.12] p-2.5 shadow-2xl z-30 space-y-1.5">
                          <p className="pd-eyebrow !text-[10px] px-1.5 pb-1 border-b border-white/[0.07]">
                            Schedule Send
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              void handleSendOwnerMessage(
                                undefined,
                                new Date(Date.now() + 3600_000).toISOString()
                              )
                            }
                            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-xs text-zinc-100 inline-flex items-center gap-2 cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5 text-sky-300" />
                            In 1 hour
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const d = new Date();
                              d.setDate(d.getDate() + 1);
                              d.setHours(8, 0, 0, 0);
                              void handleSendOwnerMessage(undefined, d.toISOString());
                            }}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-white/[0.06] text-xs text-zinc-100 inline-flex items-center gap-2 cursor-pointer"
                          >
                            <Clock className="w-3.5 h-3.5 text-emerald-300" />
                            Tomorrow 8:00 AM
                          </button>
                          <div className="pt-1.5 border-t border-white/[0.07] space-y-1.5 px-1">
                            <input
                              type="datetime-local"
                              value={customScheduleTime}
                              onChange={(e) => setCustomScheduleTime(e.target.value)}
                              className="os-input !py-1 !px-2 !text-[11px] w-full"
                            />
                            <button
                              type="button"
                              disabled={!customScheduleTime}
                              onClick={() => {
                                const parsed = new Date(customScheduleTime);
                                if (!Number.isNaN(parsed.getTime())) {
                                  void handleSendOwnerMessage(
                                    undefined,
                                    parsed.toISOString()
                                  );
                                }
                              }}
                              className="os-btn-primary w-full py-1.5 rounded-lg text-[11px] disabled:opacity-40 cursor-pointer"
                            >
                              Schedule Message
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </form>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-center">
            <div className="space-y-3">
              <p className="text-sm text-slate-400">
                {conversations.length === 0
                  ? isHQ
                    ? 'No outreach threads yet. Log your first contact to begin.'
                    : 'No job requests yet. Log a request or share your booking link.'
                  : 'Select a conversation from the queue.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {(queueCollapsed || railCollapsed) && (
                  <button
                    type="button"
                    onClick={() => {
                      setQueueCollapsed(false);
                      setRailCollapsed(false);
                    }}
                    className="pd-btn-secondary px-4 py-2 rounded-xl text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <PanelLeftOpen className="w-3.5 h-3.5" />
                    Show Chat List
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => routeCtx?.openNewRequestDrawer()}
                  className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isHQ ? 'New Contact' : 'New Job Request'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSyncRoutedEmailsInInbox()}
                  disabled={syncingEmail}
                  className="pd-btn-secondary px-4 py-2 rounded-xl text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Mail
                    className={`w-3.5 h-3.5 text-sky-300 ${
                      syncingEmail ? 'animate-pulse' : ''
                    }`}
                  />
                  {syncingEmail ? 'Syncing Email...' : 'Sync Routed Emails'}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* PANE 4 (Far Right ~320px, collapsible): Tabbed Customer Intelligence Panel */}
      {inspectorOpen && activeConv && (
        <RightIntelligenceRail
          tenant={tenant}
          conversation={activeConv}
          contact={activeContact}
          messages={messages}
          tasks={allTasks}
          appointments={allAppointments}
          estimates={allEstimates}
          teamMembers={teamMembers}
          agents={agents}
          workflows={workflows}
          isHQ={isHQ}
          quoteToCashEnabled={quoteToCashEnabled}
          unreadTotal={metrics.unread}
          revenueInput={revenueInput}
          setRevenueInput={setRevenueInput}
          copiedId={copiedId}
          formatCompactAge={formatCompactAge}
          onNavigate={onNavigate}
          onCopyMagicLink={handleCopyMagicLinkForProspect}
          onPromoteProspect={() => {
            const created = dataService.promoteProspectToSubAccount(
              activeConv.id
            );
            if (created) {
              pushToast({
                title: `${created.name} promoted to Active Sub-Account!`,
                action: {
                  label: 'Open Account',
                  onClick: () => router.push(`/app/${created.slug}`),
                },
              });
            }
          }}
          onOpenSubAccount={(slug) => router.push(`/app/${slug}`)}
          onCopyText={handleCopyText}
          pushToast={pushToast}
        />
      )}

      {pendingDeleteConvs && pendingDeleteConvs.length > 0 && (
        <div
          className="fixed inset-0 z-[105] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPendingDeleteConvs(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-chat-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl hq-glass-popover border-red-500/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3
                id="delete-chat-title"
                className="font-display text-base font-bold text-slate-50 flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4 text-red-400" />
                {pendingDeleteConvs.length === 1
                  ? 'Delete Chat?'
                  : `Delete ${pendingDeleteConvs.length} Chats?`}
              </h3>
              <button
                type="button"
                onClick={() => setPendingDeleteConvs(null)}
                aria-label="Close confirmation modal"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {pendingDeleteConvs.length === 1 ? (
                <>
                  This permanently deletes the chat thread and message history with{' '}
                  <strong className="text-slate-100">
                    {pendingDeleteConvs[0].contactName}
                  </strong>
                  . Their contact record, appointments, and estimates are kept.
                </>
              ) : (
                <>
                  This permanently deletes{' '}
                  <strong className="text-slate-100">
                    {pendingDeleteConvs.length} selected chat threads
                  </strong>{' '}
                  and their message histories. Contact records, appointments, and estimates are kept.
                </>
              )}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingDeleteConvs(null)}
                className="pd-btn-secondary px-4 py-2 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteChats}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
              >
                {pendingDeleteConvs.length === 1
                  ? 'Yes, Delete Chat'
                  : `Yes, Delete ${pendingDeleteConvs.length} Chats`}
              </button>
            </div>
          </div>
        </div>
      )}

      {isHQ && pipelineModal && (
        <div
          className="fixed inset-0 z-[105] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPipelineModal(null)}
        >
          <form
            onSubmit={handleSavePipelineDealFromInbox}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl hq-glass-popover p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
                <Kanban className="w-4 h-4 text-sky-400" />
                Add Chat to Sales Pipeline
              </h3>
              <button
                type="button"
                onClick={() => setPipelineModal(null)}
                aria-label="Close pipeline modal"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Deal Title *
                </label>
                <input
                  type="text"
                  required
                  value={pipelineModal.title}
                  onChange={(e) =>
                    setPipelineModal({ ...pipelineModal, title: e.target.value })
                  }
                  className="os-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Pipeline
                  </label>
                  <select
                    value={pipelineModal.pipelineId}
                    onChange={(e) => {
                      const nextPipe = salesPipelines.find(
                        (p) => p.id === e.target.value
                      );
                      setPipelineModal({
                        ...pipelineModal,
                        pipelineId: e.target.value,
                        stageId: nextPipe?.stages[0]?.id || '',
                      });
                    }}
                    className="os-input w-full px-2.5 py-2 text-xs"
                  >
                    {salesPipelines.map((p) => (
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
                    value={pipelineModal.stageId}
                    onChange={(e) =>
                      setPipelineModal({
                        ...pipelineModal,
                        stageId: e.target.value,
                      })
                    }
                    className="os-input w-full px-2.5 py-2 text-xs"
                  >
                    {(
                      salesPipelines.find(
                        (p) => p.id === pipelineModal.pipelineId
                      )?.stages || []
                    ).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.probability}%)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Company
                  </label>
                  <input
                    type="text"
                    value={pipelineModal.companyName}
                    onChange={(e) =>
                      setPipelineModal({
                        ...pipelineModal,
                        companyName: e.target.value,
                      })
                    }
                    className="os-input w-full px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Deal Value (CAD)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={pipelineModal.value}
                    onChange={(e) =>
                      setPipelineModal({
                        ...pipelineModal,
                        value: e.target.value,
                      })
                    }
                    className="os-input w-full px-3 py-2 font-mono-num text-xs"
                  />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-white/[0.07]">
              <button
                type="button"
                onClick={() => setPipelineModal(null)}
                className="pd-btn-secondary px-4 py-2 rounded-xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Add to Pipeline
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
