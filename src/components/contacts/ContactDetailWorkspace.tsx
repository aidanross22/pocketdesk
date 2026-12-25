'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowUpDown,
  CalendarCheck2,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  CreditCard,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe,
  Link2,
  Mail,
  MapPin,
  MessageSquare,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Phone,
  PhoneCall,
  Plus,
  Send,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { useOptionalWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';
import { dataService } from '@/services/dataService';
import { connectGoogleWorkspaceWithPopup } from '@/lib/firebase';
import { DeleteContactConfirmModal } from './DeleteContactConfirmModal';
import {
  ContactDocument,
  ContactKind,
  ContactRecord,
  ContactSource,
  Tenant,
  WorkspaceView,
} from '@/types/pocketdesk';

interface ContactDetailWorkspaceProps {
  tenant: Tenant;
  contact: ContactRecord;
  allContacts: ContactRecord[];
  onSelectContact: (contactId: string) => void;
  onBackToDirectory: () => void;
  onNavigate: (view: WorkspaceView, convId?: string) => void;
  suggestedTags: string[];
  tagBadgeStyle: (tag: string) => string;
}

type DetailTab = 'activity' | 'tasks' | 'emails' | 'communications' | 'documents';
type ActivityFilter = 'all' | 'notes' | 'messages' | 'bookings' | 'billing';

const SOURCE_DISPLAY: Record<ContactSource, string> = {
  manual: 'Manual Entry',
  csv_import: 'CSV Import',
  inbox: 'Inbox Thread',
  booking: 'Online Booking',
  website: 'Service Website',
  google_voice: 'Google Voice',
};

function formatLongDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateTimeShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function statusPillClasses(status: string): string {
  const s = status.toLowerCase();
  if (s.includes('booked') || s.includes('closed') || s.includes('completed')) {
    return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300';
  }
  if (s.includes('estimate') || s.includes('magic') || s.includes('demo')) {
    return 'bg-amber-500/15 border-amber-500/35 text-amber-200';
  }
  if (s.includes('ai')) {
    return 'bg-sky-500/12 border-sky-400/30 text-sky-300';
  }
  return 'bg-sky-500/12 border-sky-400/30 text-sky-200';
}

export function ContactDetailWorkspace({
  tenant,
  contact,
  allContacts,
  onSelectContact,
  onBackToDirectory,
  onNavigate,
  suggestedTags,
  tagBadgeStyle,
}: ContactDetailWorkspaceProps) {
  const { db, pushToast } = usePocketDesk();
  const routeCtx = useOptionalWorkspaceRoute();
  const isHQ = tenant.id === 'hq';

  const statusOptions = useMemo(
    () =>
      isHQ
        ? ['New Prospect', 'Magic Link Sent', 'Demo Booked', 'Closed Won']
        : [
            'New Job Request',
            'AI Handling',
            'Estimate Sent',
            'Booked Job',
            'Completed',
          ],
    [isHQ]
  );

  const currentStatus =
    contact.statusLabel || (isHQ ? 'New Prospect' : 'New Job Request');

  // Assignee options (HQ Team + Agents or Client Staff + Crew)
  const assigneeOptions = useMemo(() => {
    const team = db.teamMembers
      .filter((m) => m.tenantId === tenant.id || m.tenantId === 'hq')
      .map((m) => m.name);
    const crew = db.crewMembers
      .filter((c) => c.tenantId === tenant.id)
      .map((c) => c.name);
    const agents = db.antigravityAgents
      .filter((a) => a.tenantId === tenant.id || a.tenantId === 'hq')
      .map((a) => `${a.name} (AI)`);
    return Array.from(new Set([...team, ...crew, ...agents]));
  }, [db.antigravityAgents, db.crewMembers, db.teamMembers, tenant.id]);

  // Matched conversations, messages, tasks, appointments, calls, estimates, submissions
  const contactDigits = useMemo(
    () => (contact.phone || '').replace(/\D+/g, '').slice(-10),
    [contact.phone]
  );

  const matchingConversations = useMemo(() => {
    return db.conversations.filter((c) => {
      if (c.tenantId !== tenant.id) return false;
      if (contact.conversationId && c.id === contact.conversationId) return true;
      const cDigits = (c.contactPhone || '').replace(/\D+/g, '').slice(-10);
      if (contactDigits.length >= 7 && cDigits === contactDigits) return true;
      if (
        contact.email &&
        c.contactEmail &&
        c.contactEmail.toLowerCase() === contact.email.toLowerCase()
      ) {
        return true;
      }
      return c.contactName.toLowerCase() === contact.name.toLowerCase();
    });
  }, [
    contact.conversationId,
    contact.email,
    contact.name,
    contactDigits,
    db.conversations,
    tenant.id,
  ]);

  const matchingConvIds = useMemo(
    () => new Set(matchingConversations.map((c) => c.id)),
    [matchingConversations]
  );

  const contactMessages = useMemo(() => {
    return db.messages
      .filter(
        (m) => m.tenantId === tenant.id && matchingConvIds.has(m.conversationId)
      )
      .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  }, [db.messages, matchingConvIds, tenant.id]);

  const emailMessages = useMemo(
    () =>
      contactMessages.filter(
        (m) => m.channel === 'Email' || Boolean(m.subject)
      ),
    [contactMessages]
  );

  const smsMessages = useMemo(
    () =>
      contactMessages.filter(
        (m) => m.channel !== 'Email' && !m.subject && m.channel !== 'Internal Note'
      ),
    [contactMessages]
  );

  const contactTasks = useMemo(() => {
    return db.tasks.filter((t) => {
      if (t.tenantId !== tenant.id) return false;
      if (t.conversationId && matchingConvIds.has(t.conversationId)) return true;
      return (
        (t.contactName || '').toLowerCase() === contact.name.toLowerCase()
      );
    });
  }, [contact.name, db.tasks, matchingConvIds, tenant.id]);

  const contactAppointments = useMemo(() => {
    return db.appointments
      .filter((a) => {
        if (a.tenantId !== tenant.id) return false;
        if (a.conversationId && matchingConvIds.has(a.conversationId)) return true;
        const aDigits = (a.customerPhone || '').replace(/\D+/g, '').slice(-10);
        if (contactDigits.length >= 7 && aDigits === contactDigits) return true;
        return a.customerName.toLowerCase() === contact.name.toLowerCase();
      })
      .sort((a, b) => (a.startsAt < b.startsAt ? 1 : -1));
  }, [
    contact.name,
    contactDigits,
    db.appointments,
    matchingConvIds,
    tenant.id,
  ]);

  const contactCallLogs = useMemo(() => {
    return db.callLogs
      .filter((cl) => {
        if (cl.tenantId !== tenant.id) return false;
        if (cl.conversationId && matchingConvIds.has(cl.conversationId)) return true;
        const toD = cl.toNumber.replace(/\D+/g, '').slice(-10);
        const fromD = cl.fromNumber.replace(/\D+/g, '').slice(-10);
        if (
          contactDigits.length >= 7 &&
          (toD === contactDigits || fromD === contactDigits)
        ) {
          return true;
        }
        return cl.contactName.toLowerCase() === contact.name.toLowerCase();
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [contact.name, contactDigits, db.callLogs, matchingConvIds, tenant.id]);

  const contactEstimates = useMemo(() => {
    return db.estimates
      .filter((est) => {
        if (est.tenantId !== tenant.id) return false;
        if (est.conversationId && matchingConvIds.has(est.conversationId))
          return true;
        return est.customerName.toLowerCase() === contact.name.toLowerCase();
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  }, [contact.name, db.estimates, matchingConvIds, tenant.id]);

  const contactSubmissions = useMemo(() => {
    return db.formSurveySubmissions.filter((sub) => {
      if (sub.tenantId !== tenant.id) return false;
      if (sub.conversationId && matchingConvIds.has(sub.conversationId))
        return true;
      if (
        contact.email &&
        sub.respondentContact?.toLowerCase() === contact.email.toLowerCase()
      ) {
        return true;
      }
      if (
        contactDigits.length >= 7 &&
        (sub.respondentContact || '').replace(/\D+/g, '').slice(-10) ===
          contactDigits
      ) {
        return true;
      }
      return (
        (sub.respondentName || '').toLowerCase() === contact.name.toLowerCase()
      );
    });
  }, [
    contact.email,
    contact.name,
    contactDigits,
    db.formSurveySubmissions,
    matchingConvIds,
    tenant.id,
  ]);

  const totalDocumentsCount =
    (contact.documents?.length || 0) +
    contactEstimates.length +
    contactSubmissions.length;

  const totalCommunicationsCount =
    smsMessages.length + contactCallLogs.length + contactAppointments.length;

  // UI states
  const [showListRail, setShowListRail] = useState(true);
  const [railSearch, setRailSearch] = useState('');
  const [activeTab, setActiveTab] = useState<DetailTab>('activity');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Inline property builder
  const [addingProperty, setAddingProperty] = useState(false);
  const [propLabel, setPropLabel] = useState('');
  const [propValue, setPropValue] = useState('');

  // Inline tag adder
  const [tagDraft, setTagDraft] = useState('');

  // Activity tab state
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [noteInput, setNoteInput] = useState('');

  // Tasks tab state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<'high' | 'medium' | 'low'>(
    'medium'
  );
  const [taskDue, setTaskDue] = useState('Today · 4:00 PM');

  // Emails tab state
  const [emailSort, setEmailSort] = useState<'newest' | 'oldest'>('newest');
  const [composeEmailOpen, setComposeEmailOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState('');
  const [selectedFromEmail, setSelectedFromEmail] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [expandedEmailId, setExpandedEmailId] = useState<string | null>(null);

  // Communications tab state
  const [quickSms, setQuickSms] = useState('');
  const [callNotes, setCallNotes] = useState('');
  const [callOutcome, setCallOutcome] = useState<
    'connected' | 'missed' | 'voicemail'
  >('connected');

  // Documents tab state
  const [addDocOpen, setAddDocOpen] = useState(false);
  const [docName, setDocName] = useState('');
  const [docKind, setDocKind] = useState<ContactDocument['kind']>('contract');
  const [docUrl, setDocUrl] = useState('');
  const [docContent, setDocContent] = useState('');
  const docFileRef = useRef<HTMLInputElement | null>(null);

  const integration = useMemo(
    () => dataService.getWorkspaceIntegration(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.workspaceIntegrations, tenant.id]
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

    const fallbackEmail = (
      db.agencySettings.supportEmail ||
      tenant.email ||
      ''
    )
      .trim()
      .toLowerCase();
    if (fallbackEmail && !seen.has(fallbackEmail)) {
      seen.add(fallbackEmail);
      list.push({
        email: fallbackEmail,
        label: `${tenant.name} (${fallbackEmail})`,
        fromName: integration.gmail.fromName || tenant.name,
      });
    }

    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    db.inboundEmailRoutes,
    db.agencySettings.supportEmail,
    tenant.id,
    tenant.name,
    tenant.email,
    integration.gmail.connectedEmail,
    integration.gmail.fromName,
  ]);

  const effectiveFromOption = useMemo(() => {
    const chosen = selectedFromEmail
      ? emailSenderOptions.find((o) => o.email === selectedFromEmail)
      : undefined;
    return (
      chosen ||
      emailSenderOptions[0] || {
        email:
          integration.gmail.connectedEmail ||
          db.agencySettings.supportEmail ||
          tenant.email ||
          'support@getpocketdesk.ca',
        label:
          integration.gmail.connectedEmail ||
          db.agencySettings.supportEmail ||
          tenant.email ||
          'support@getpocketdesk.ca',
        fromName: integration.gmail.fromName || tenant.name,
      }
    );
  }, [
    selectedFromEmail,
    emailSenderOptions,
    integration.gmail.connectedEmail,
    integration.gmail.fromName,
    db.agencySettings.supportEmail,
    tenant.email,
    tenant.name,
  ]);

  // Unified chronological activity stream
  const unifiedActivities = useMemo(() => {
    interface TimelineEvent {
      id: string;
      kind: 'notes' | 'messages' | 'bookings' | 'billing';
      title: string;
      detail: string;
      timestamp: string;
      badge: string;
      badgeClass: string;
    }

    const items: TimelineEvent[] = [];

    (contact.activityNotes || []).forEach((n) => {
      items.push({
        id: n.id,
        kind: 'notes',
        title: `Internal Note by ${n.author}`,
        detail: n.body,
        timestamp: n.createdAt,
        badge: 'Note',
        badgeClass: 'bg-amber-500/15 border-amber-500/30 text-amber-200',
      });
    });

    contactMessages.forEach((m) => {
      items.push({
        id: m.id,
        kind: 'messages',
        title:
          m.channel === 'Email'
            ? `Email: ${m.subject || '(No Subject)'}`
            : m.sender === 'ai'
            ? 'Pocket Desk AI Reply'
            : m.sender === 'inbound'
            ? `${contact.name} Replied`
            : m.sender === 'system'
            ? 'System Event'
            : 'Outbound SMS',
        detail: m.body,
        timestamp: m.timestamp,
        badge: m.channel || 'SMS',
        badgeClass:
          m.channel === 'Email'
            ? 'bg-sky-500/12 border-sky-400/30 text-sky-200'
            : m.sender === 'ai'
            ? 'bg-sky-500/15 border-sky-400/35 text-sky-300'
            : 'bg-white/[0.06] border-white/10 text-slate-200',
      });
    });

    contactCallLogs.forEach((cl) => {
      items.push({
        id: cl.id,
        kind: 'messages',
        title: `${
          cl.direction === 'inbound' ? 'Inbound' : 'Outbound'
        } Call (${cl.outcome})`,
        detail: cl.notes || `${cl.fromNumber} → ${cl.toNumber}`,
        timestamp: cl.createdAt,
        badge: 'Call',
        badgeClass: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
      });
    });

    contactAppointments.forEach((apt) => {
      items.push({
        id: apt.id,
        kind: 'bookings',
        title: `Appointment ${apt.status}: ${apt.serviceName}`,
        detail: `Scheduled for ${formatDateTimeShort(apt.startsAt)}${
          apt.meetLink ? ' · Google Meet attached' : ''
        }`,
        timestamp: apt.startsAt,
        badge: 'Booking',
        badgeClass: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
      });
    });

    contactEstimates.forEach((est) => {
      items.push({
        id: est.id,
        kind: 'billing',
        title: `${est.status === 'paid' ? 'Invoice' : 'Estimate'} ($${
          est.amount
        }) — ${est.status}`,
        detail: est.serviceName,
        timestamp: est.createdAt,
        badge: est.status === 'paid' ? 'Invoice' : 'Estimate',
        badgeClass:
          est.status === 'paid'
            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
            : 'bg-sky-500/12 border-sky-400/30 text-sky-200',
      });
    });

    contactSubmissions.forEach((sub) => {
      items.push({
        id: sub.id,
        kind: 'notes',
        title: `Submitted ${sub.kind}: ${sub.itemName}`,
        detail:
          sub.scoreSummary ||
          Object.entries(sub.answers)
            .map(([k, v]) => `${k}: ${v}`)
            .join(' · '),
        timestamp: sub.submittedAt,
        badge: sub.kind === 'survey' ? 'Survey' : 'Form',
        badgeClass: 'bg-pink-500/15 border-pink-400/30 text-pink-200',
      });
    });

    return items
      .filter((it) => activityFilter === 'all' || it.kind === activityFilter)
      .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
  }, [
    activityFilter,
    contact.activityNotes,
    contact.name,
    contactAppointments,
    contactCallLogs,
    contactEstimates,
    contactMessages,
    contactSubmissions,
  ]);

  const sortedEmails = useMemo(() => {
    return [...emailMessages].sort((a, b) =>
      emailSort === 'newest'
        ? a.timestamp < b.timestamp
          ? 1
          : -1
        : a.timestamp > b.timestamp
        ? 1
        : -1
    );
  }, [emailMessages, emailSort]);

  const railContacts = useMemo(() => {
    const q = railSearch.trim().toLowerCase();
    if (!q) return allContacts;
    return allContacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q)
    );
  }, [allContacts, railSearch]);

  const currentIdx = allContacts.findIndex((c) => c.id === contact.id);
  const prevContact = currentIdx > 0 ? allContacts[currentIdx - 1] : null;
  const nextContact =
    currentIdx >= 0 && currentIdx < allContacts.length - 1
      ? allContacts[currentIdx + 1]
      : null;

  function copyWithFeedback(key: string, value?: string, label = 'Copied') {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    setCopiedField(key);
    pushToast({ title: `${label}: ${value}` });
    window.setTimeout(() => setCopiedField(null), 1500);
  }

  function ensureConversationId(): string | null {
    if (matchingConversations[0]) return matchingConversations[0].id;
    const conv = dataService.openOrCreateConversationForContact(
      tenant.id,
      contact.id
    );
    return conv?.id || null;
  }

  function handleAddProperty(e: React.FormEvent) {
    e.preventDefault();
    if (!propLabel.trim() || !propValue.trim()) return;
    dataService.addContactCustomProperty(contact.id, {
      label: propLabel,
      value: propValue,
    });
    setPropLabel('');
    setPropValue('');
    setAddingProperty(false);
    pushToast({ title: 'Custom property added' });
  }

  function handleLogActivityNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteInput.trim()) return;
    dataService.addContactActivityNote(contact.id, {
      author: isHQ ? 'Founder HQ' : tenant.ownerFirstName || tenant.name,
      body: noteInput,
    });
    setNoteInput('');
    pushToast({ title: 'Note logged to contact timeline' });
  }

  function handleAddContactTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    dataService.addTask(tenant.id, {
      title: taskTitle.trim(),
      priority: taskPriority,
      dueTime: taskDue.trim() || 'Today',
      contactName: contact.name,
      conversationId: matchingConversations[0]?.id,
    });
    setTaskTitle('');
    pushToast({ title: `Task created for ${contact.name}` });
  }

  async function handleSendEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!emailSubject.trim() || !emailBody.trim()) return;
    if (!contact.email) {
      pushToast({
        tone: 'warning',
        title: 'Add an Email Address First',
        description: 'Enter this contact’s email in the left Contact Info panel.',
      });
      return;
    }

    const convId = ensureConversationId();
    if (!convId) return;

    setSendingEmail(true);
    const fromAddress =
      effectiveFromOption.email ||
      integration.gmail.connectedEmail ||
      db.agencySettings.supportEmail ||
      tenant.email ||
      'support@getpocketdesk.ca';
    const fromName =
      effectiveFromOption.fromName || integration.gmail.fromName || tenant.name;
    const signature = integration.gmail.signature || '';
    const fullBody = signature
      ? `${emailBody.trim()}\n\n${signature}`
      : emailBody.trim();

    try {
      const doSend = async () => {
        const r = await fetch('/api/integrations/gmail/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId: tenant.id,
            to: contact.email,
            fromEmail: fromAddress,
            fromName,
            replyTo: fromAddress,
            subject: emailSubject.trim(),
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

      const finalFrom = json.fromEmail || fromAddress;
      const deliveryStatus = json.deliveryStatus || `Sent from ${finalFrom}`;

      dataService.sendEmailMessage(tenant.id, convId, {
        subject: emailSubject.trim(),
        body: fullBody,
        fromEmail: finalFrom,
        deliveryStatus,
      });

      setEmailSubject('');
      setEmailBody('');
      setComposeEmailOpen(false);
      pushToast({
        title: `Email Sent from ${finalFrom}`,
        description: `To ${contact.email}`,
      });
    } finally {
      setSendingEmail(false);
    }
  }

  function handleSendQuickSms(e: React.FormEvent) {
    e.preventDefault();
    if (!quickSms.trim()) return;
    const convId = ensureConversationId();
    if (!convId) return;
    dataService.sendMessage(tenant.id, convId, 'owner', quickSms.trim());
    setQuickSms('');
    pushToast({ title: `SMS logged for ${contact.name}` });
  }

  function handleLogCallManual(e: React.FormEvent) {
    e.preventDefault();
    const convId = ensureConversationId();
    dataService.logCall(tenant.id, {
      conversationId: convId || undefined,
      contactName: contact.name,
      direction: 'outbound',
      fromNumber: tenant.phone || 'Workspace Line',
      toNumber: contact.phone || 'N/A',
      durationSecs: callOutcome === 'connected' ? 180 : 0,
      outcome: callOutcome,
      notes: callNotes.trim() || `Logged ${callOutcome} call from Contact profile.`,
      provider: 'google_voice',
    });
    setCallNotes('');
    pushToast({ title: 'Call logged to Communications' });
  }

  function handleDocFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_500_000) {
      pushToast({
        tone: 'error',
        title: 'File too large',
        description: 'Please upload files under 2.5 MB or attach an external URL.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        dataService.addContactDocument(contact.id, {
          name: docName.trim() || file.name,
          kind: file.type.startsWith('image/') ? 'photo' : docKind,
          url: reader.result,
        });
        setDocName('');
        setAddDocOpen(false);
        pushToast({ title: `Attached ${file.name}` });
      }
    };
    reader.readAsDataURL(file);
  }

  function handleAddDocument(e: React.FormEvent) {
    e.preventDefault();
    if (!docName.trim()) return;
    dataService.addContactDocument(contact.id, {
      name: docName,
      kind: docKind,
      url: docUrl,
      content: docContent,
    });
    setDocName('');
    setDocUrl('');
    setDocContent('');
    setAddDocOpen(false);
    pushToast({ title: 'Document saved to contact record' });
  }

  return (
    <div className="space-y-3">
      {/* TOP BREADCRUMB BAR */}
      <div className="os-panel px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onBackToDirectory}
            className="px-2.5 py-1.5 rounded-xl pd-btn-secondary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All Contacts
          </button>
          <span className="text-zinc-700">/</span>
          <button
            type="button"
            onClick={() => setShowListRail((v) => !v)}
            title={showListRail ? 'Hide contacts rail' : 'Show contacts rail'}
            className="p-1.5 rounded-lg bg-[#090B12]/90 border border-white/[0.08] text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            {showListRail ? (
              <PanelLeftClose className="w-3.5 h-3.5" />
            ) : (
              <PanelLeftOpen className="w-3.5 h-3.5" />
            )}
          </button>
          <span className="text-zinc-400">Contacts</span>
          <span className="text-zinc-700">›</span>
          <span className="font-semibold tracking-tight text-slate-100 truncate max-w-[200px]">
            {contact.name}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-mono-num tabular-nums text-zinc-500 mr-1">
            {currentIdx + 1} of {allContacts.length}
          </span>
          <button
            type="button"
            disabled={!prevContact}
            onClick={() => prevContact && onSelectContact(prevContact.id)}
            aria-label="Previous contact"
            className="p-1.5 rounded-lg bg-[#090B12]/90 border border-white/[0.08] text-zinc-300 hover:text-white hover:border-white/[0.16] disabled:opacity-30 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!nextContact}
            onClick={() => nextContact && onSelectContact(nextContact.id)}
            aria-label="Next contact"
            className="p-1.5 rounded-lg bg-[#090B12]/90 border border-white/[0.08] text-slate-300 hover:text-white disabled:opacity-30 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="ml-1.5 px-2.5 py-1.5 rounded-lg bg-red-500/12 hover:bg-red-500/22 border border-red-500/30 text-[11px] font-medium text-red-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            Delete
          </button>
        </div>
      </div>

      {/* MAIN DEEP PROFILE WORKBENCH */}
      <div className="rounded-3xl bg-[#0D0F18]/90 backdrop-blur-xl border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_16px_48px_-16px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col lg:flex-row min-h-[700px]">
        {/* Optional Collapsible Quick Contacts Rail */}
        {showListRail && (
          <aside className="w-full lg:w-[240px] border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#080A10]/90 flex flex-col shrink-0 max-h-[300px] lg:max-h-[780px]">
            <div className="p-3 border-b border-white/[0.08]">
              <input
                type="text"
                value={railSearch}
                onChange={(e) => setRailSearch(e.target.value)}
                placeholder="Jump to contact..."
                className="w-full os-input rounded-xl px-3 py-1.5 text-xs"
              />
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
              {railContacts.map((c) => {
                const active = c.id === contact.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectContact(c.id)}
                    className={`w-full text-left px-3 py-2.5 flex items-center gap-2.5 transition cursor-pointer ${
                      active
                        ? 'bg-sky-500/15 border-l-2 border-sky-400'
                        : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-sky-500/80 to-blue-600/85 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                      {c.name
                        .split(/\s+/)
                        .map((p) => p[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-100 truncate">
                        {c.name}
                      </p>
                      <p className="text-[10px] font-mono-num text-slate-400 truncate">
                        {c.phone || c.email || c.companyOrCity || 'No contact info'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* LEFT CONTACT PROFILE & METADATA COLUMN (~340px) */}
        <section className="w-full lg:w-[340px] border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#11131D]/70 shrink-0 overflow-y-auto max-h-[780px]">
          {/* Sky Blue -> Emerald Gradient Mesh Banner */}
          <div className="h-14 bg-gradient-to-r from-sky-500/22 via-blue-600/15 to-emerald-500/18 border-b border-white/[0.07]" />

          <div className="px-5 pb-5 space-y-5">
            {/* Avatar overlapping banner + Name + Company + Status */}
            <div className="-mt-7 space-y-3">
              <div className="flex items-end justify-between gap-2">
                <div className="w-14 h-14 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 border border-sky-300/40 ring-4 ring-[#11131D] flex items-center justify-center text-base font-bold text-white shrink-0 shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)]">
                  {contact.name
                    .split(/\s+/)
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${statusPillClasses(
                    currentStatus
                  )}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                  {currentStatus}
                </span>
              </div>
              <div className="min-w-0 space-y-1">
                <input
                  type="text"
                  value={contact.name}
                  onChange={(e) =>
                    dataService.updateContact(contact.id, { name: e.target.value })
                  }
                  aria-label="Contact full name"
                  className="w-full font-display text-lg font-bold tracking-tight text-white bg-transparent border-b border-transparent focus:border-sky-400 focus:outline-none truncate"
                />
                <input
                  type="text"
                  value={contact.companyOrCity || ''}
                  onChange={(e) =>
                    dataService.updateContact(contact.id, {
                      companyOrCity: e.target.value || undefined,
                    })
                  }
                  placeholder={isHQ ? 'Add business / city...' : 'Add city / company...'}
                  className="w-full text-xs text-slate-400 bg-transparent border-b border-transparent focus:border-sky-400 focus:outline-none"
                />
                <div className="pt-1.5 flex items-center gap-1.5">
                  {(
                    [
                      { id: 'lead' as ContactKind, label: isHQ ? 'Lead' : 'New Request', activeCls: 'bg-amber-500/20 border-amber-400/50 text-amber-200' },
                      { id: 'regular' as ContactKind, label: 'Regular', activeCls: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' },
                    ]
                  ).map((opt) => {
                    const active = (contact.contactType || 'lead') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          dataService.updateContact(contact.id, {
                            contactType: opt.id,
                          });
                          pushToast({
                            title: `${contact.name} marked as ${opt.label}`,
                          });
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                          active
                            ? opt.activeCls
                            : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/[0.07]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 5 Circular Quick Action Buttons */}
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/[0.08] relative">
              <button
                type="button"
                title="Call Contact"
                onClick={() => {
                  if (routeCtx && contact.phone) {
                    routeCtx.openDialer({
                      phone: contact.phone,
                      contactName: contact.name,
                      conversationId: matchingConversations[0]?.id,
                    });
                  } else {
                    setActiveTab('communications');
                  }
                }}
                className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-emerald-500/20 border border-white/10 hover:border-emerald-400/40 flex items-center justify-center text-slate-200 hover:text-emerald-300 transition cursor-pointer"
              >
                <Phone className="w-4 h-4" />
              </button>

              <button
                type="button"
                title="Open SMS / Chat"
                onClick={() => {
                  const convId = ensureConversationId();
                  if (convId) onNavigate('inbox', convId);
                }}
                className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-sky-500/20 border border-white/10 hover:border-[#00E5FF]/45 flex items-center justify-center text-slate-200 hover:text-sky-300 transition cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
              </button>

            <button
              type="button"
              title="Send Email"
              onClick={() => {
                setActiveTab('emails');
                setComposeEmailOpen(true);
              }}
              className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-sky-500/20 border border-white/10 hover:border-[#00E5FF]/45 flex items-center justify-center text-slate-200 hover:text-sky-300 transition cursor-pointer"
            >
              <Mail className="w-4 h-4" />
            </button>

            <button
              type="button"
              title="Book Appointment / Add Task"
              onClick={() => setActiveTab('tasks')}
              className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-amber-500/20 border border-white/10 hover:border-amber-400/40 flex items-center justify-center text-slate-200 hover:text-amber-300 transition cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
            </button>

            <button
              type="button"
              title="More Options"
              onClick={() => setMoreMenuOpen((v) => !v)}
              className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 flex items-center justify-center text-slate-200 transition cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {moreMenuOpen && (
              <div className="absolute right-0 top-12 z-20 w-48 rounded-xl bg-[#07080C] border border-white/15 shadow-2xl p-1.5 space-y-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    ensureConversationId();
                    setMoreMenuOpen(false);
                    pushToast({ title: 'Synced with Inbox thread' });
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/[0.06] text-slate-200 cursor-pointer"
                >
                  Open / Sync Inbox Thread
                </button>
                <button
                  type="button"
                  onClick={() => {
                    copyWithFeedback(
                      'json',
                      JSON.stringify(contact, null, 2),
                      'Contact JSON copied'
                    );
                    setMoreMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/[0.06] text-slate-200 cursor-pointer"
                >
                  Copy Contact JSON
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(true);
                    setMoreMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-red-500/15 text-red-300 cursor-pointer"
                >
                  Delete Contact
                </button>
              </div>
            )}
          </div>

          {/* Contact Info Section (Copyable Inline Fields + "+ Add a property") */}
          <div className="space-y-3 pb-4 border-b border-white/10">
            <p className="text-xs font-display font-bold text-slate-100">
              Contact Info
            </p>

            {/* Email with Copy tooltip */}
            <div className="group flex items-center gap-2 text-xs">
              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="email"
                value={contact.email || ''}
                onChange={(e) =>
                  dataService.updateContact(contact.id, {
                    email: e.target.value || undefined,
                  })
                }
                placeholder="Add email address..."
                className="flex-1 min-w-0 bg-transparent text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-b focus:border-sky-400"
              />
              {contact.email && (
                <button
                  type="button"
                  title="Copy email"
                  onClick={() =>
                    copyWithFeedback('email', contact.email, 'Copy email')
                  }
                  className="px-1.5 py-1 rounded-md bg-white/[0.04] hover:bg-sky-500/20 text-slate-400 hover:text-sky-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedField === 'email' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              )}
            </div>

            {/* Phone (Primary) with Copy */}
            <div className="group flex items-center gap-2 text-xs">
              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="tel"
                value={contact.phone}
                onChange={(e) =>
                  dataService.updateContact(contact.id, {
                    phone: e.target.value,
                  })
                }
                placeholder="Add phone number..."
                className="flex-1 min-w-0 font-mono-num bg-transparent text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-b focus:border-sky-400"
              />
              <span className="text-[10px] text-slate-500 shrink-0">
                (Primary)
              </span>
              {contact.phone && (
                <button
                  type="button"
                  title="Copy phone"
                  onClick={() =>
                    copyWithFeedback('phone', contact.phone, 'Copy phone')
                  }
                  className="px-1.5 py-1 rounded-md bg-white/[0.04] hover:bg-sky-500/20 text-slate-400 hover:text-sky-200 cursor-pointer"
                >
                  {copiedField === 'phone' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              )}
            </div>

            {/* Street Address with Copy */}
            <div className="group flex items-start gap-2 text-xs">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
              <textarea
                rows={2}
                value={contact.address || ''}
                onChange={(e) =>
                  dataService.updateContact(contact.id, {
                    address: e.target.value || undefined,
                  })
                }
                placeholder="Add street address, city, postal/zip..."
                className="flex-1 min-w-0 bg-transparent text-slate-300 placeholder:text-slate-600 focus:outline-none resize-none leading-snug"
              />
              {contact.address && (
                <button
                  type="button"
                  title="Copy address"
                  onClick={() =>
                    copyWithFeedback('address', contact.address, 'Copy address')
                  }
                  className="px-1.5 py-1 rounded-md bg-white/[0.04] hover:bg-sky-500/20 text-slate-400 hover:text-sky-200 cursor-pointer"
                >
                  {copiedField === 'address' ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                </button>
              )}
            </div>

            {/* Custom Properties */}
            {(contact.customProperties || []).map((prop) => (
              <div
                key={prop.id}
                className="rounded-xl bg-[#07080C]/80 border border-white/10 px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400">{prop.label}</p>
                  <p className="text-slate-100 font-medium truncate">
                    {prop.value}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    dataService.removeContactCustomProperty(contact.id, prop.id)
                  }
                  aria-label={`Remove ${prop.label}`}
                  className="text-slate-500 hover:text-red-400 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            {addingProperty ? (
              <form
                onSubmit={handleAddProperty}
                className="rounded-xl bg-[#07080C] border border-sky-400/35 p-2.5 space-y-2"
              >
                <input
                  type="text"
                  required
                  value={propLabel}
                  onChange={(e) => setPropLabel(e.target.value)}
                  placeholder="Property (e.g. Vehicle, Gate Code)"
                  className="os-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  required
                  value={propValue}
                  onChange={(e) => setPropValue(e.target.value)}
                  placeholder="Value (e.g. 2024 Ford F-150)"
                  className="os-input w-full rounded-lg px-2.5 py-1.5 text-xs"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAddingProperty(false)}
                    className="pd-btn-secondary px-2.5 py-1 rounded-lg text-[11px] text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="os-btn-primary px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingProperty(true)}
                className="text-xs font-medium text-sky-300 hover:text-sky-200 inline-flex items-center gap-1.5 pt-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add a property
              </button>
            )}
          </div>

          {/* Assigned Tags Section */}
          <div className="space-y-2.5 pb-4 border-b border-white/10">
            <p className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <Tag className="w-3 h-3 text-sky-400" />
              Assigned Tags
            </p>
            <div className="flex flex-wrap gap-1.5">
              {contact.tags.map((tag) => (
                <span
                  key={tag}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] ${tagBadgeStyle(
                    tag
                  )}`}
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() =>
                      dataService.removeTagFromContact(contact.id, tag)
                    }
                    className="hover:text-white cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!tagDraft.trim()) return;
                dataService.addTagToContact(contact.id, tagDraft.trim());
                setTagDraft('');
              }}
              className="flex gap-1.5"
            >
              <input
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                placeholder="Assign tag..."
                className="os-input flex-1 rounded-lg px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.08] hover:bg-blue-600 text-[11px] font-medium text-slate-200 hover:text-white transition cursor-pointer"
              >
                Add
              </button>
            </form>
            <div className="flex flex-wrap gap-1">
              {suggestedTags
                .filter((t) => !contact.tags.includes(t))
                .slice(0, 4)
                .map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      dataService.addTagToContact(contact.id, tag)
                    }
                    className="px-2 py-0.5 rounded-full bg-white/[0.03] hover:bg-white/[0.09] border border-white/10 text-[10px] text-slate-400 cursor-pointer"
                  >
                    + {tag}
                  </button>
                ))}
            </div>
          </div>

          {/* Metadata Footer Fields (Exact Match to Screenshot Lower Left) */}
          <div className="space-y-3.5 text-xs">
            <div>
              <p className="text-[11px] text-slate-500">Date created</p>
              <p className="font-medium text-slate-100 mt-0.5">
                {formatLongDate(contact.createdAt)}
              </p>
              <input
                type="datetime-local"
                value={toDatetimeLocalValue(contact.createdAt)}
                onChange={(e) => {
                  if (!e.target.value) return;
                  dataService.updateContact(contact.id, {
                    createdAt: new Date(e.target.value).toISOString(),
                  });
                }}
                aria-label="Edit created date"
                className="os-input mt-1 w-full rounded-lg px-2.5 py-1 font-mono-num text-[11px] text-slate-300"
              />
            </div>

            <div>
              <p className="text-[11px] text-slate-500">Date imported</p>
              {contact.importedAt ? (
                <p className="font-medium text-sky-200 mt-0.5">
                  {formatLongDate(contact.importedAt)}
                </p>
              ) : (
                <p className="text-slate-500 mt-0.5">Not imported via CSV</p>
              )}
              <input
                type="datetime-local"
                value={
                  contact.importedAt
                    ? toDatetimeLocalValue(contact.importedAt)
                    : ''
                }
                onChange={(e) => {
                  dataService.updateContact(contact.id, {
                    importedAt: e.target.value
                      ? new Date(e.target.value).toISOString()
                      : undefined,
                  });
                }}
                aria-label="Edit import date"
                className="os-input mt-1 w-full rounded-lg px-2.5 py-1 font-mono-num text-[11px] text-slate-300"
              />
            </div>

            <div>
              <p className="text-[11px] text-slate-500">
                {isHQ ? 'Lead source' : 'Request source'}
              </p>
              <p className="font-medium text-slate-100 mt-1 inline-flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-emerald-400" />
                {SOURCE_DISPLAY[contact.source] || contact.source}
              </p>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                Assigned to
              </label>
              <div className="relative">
                <select
                  value={contact.assignedTo || ''}
                  onChange={(e) =>
                    dataService.updateContact(contact.id, {
                      assignedTo: e.target.value || undefined,
                    })
                  }
                  className="os-input w-full rounded-xl px-3 py-2 text-xs text-slate-100"
                >
                  <option value="">Unassigned</option>
                  {assigneeOptions.map((op) => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-1">
                {isHQ ? 'Outreach Stage' : 'Job Status'}
              </label>
              <select
                value={currentStatus}
                onChange={(e) =>
                  dataService.updateContact(contact.id, {
                    statusLabel: e.target.value,
                  })
                }
                className="os-input w-full rounded-xl px-3 py-2 text-xs text-slate-100"
              >
                {statusOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>
          </div>
        </section>

        {/* RIGHT DEEP WORKSPACE PANE (Activity | Tasks | Emails | Communications | Documents) */}
        <section className="flex-1 flex flex-col min-w-0 bg-[#07080C]/60">
          {/* 5-Tab Bar (Exact Match to Reference Tabs) */}
          <div className="border-b border-white/[0.07] px-3 sm:px-4 flex items-center gap-0.5 sm:gap-1 overflow-x-auto bg-[#11131D]/50">
            {(
              [
                {
                  id: 'activity' as DetailTab,
                  label: 'Activity',
                  icon: Activity,
                },
                {
                  id: 'tasks' as DetailTab,
                  label: `Tasks (${contactTasks.length})`,
                  icon: CheckCircle2,
                },
                {
                  id: 'emails' as DetailTab,
                  label: `Emails (${emailMessages.length})`,
                  icon: Mail,
                },
                {
                  id: 'communications' as DetailTab,
                  label: `Communications (${totalCommunicationsCount})`,
                  compactLabel: `Comms (${totalCommunicationsCount})`,
                  icon: PhoneCall,
                },
                {
                  id: 'documents' as DetailTab,
                  label: `Documents (${totalDocumentsCount})`,
                  icon: FolderOpen,
                },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-3 px-2 xl:px-2.5 text-[11.5px] font-semibold border-b-2 inline-flex items-center gap-1 whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'border-sky-400 text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {'compactLabel' in tab && tab.compactLabel ? (
                    <>
                      <span className="2xl:hidden">{tab.compactLabel}</span>
                      <span className="hidden 2xl:inline">{tab.label}</span>
                    </>
                  ) : (
                    <span>{tab.label}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB BODY */}
          <div className="flex-1 p-5 sm:p-6 overflow-y-auto max-h-[720px] space-y-5">
            {/* TAB 1: ACTIVITY */}
            {activeTab === 'activity' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleLogActivityNote}
                  className="os-panel p-3.5 space-y-2.5"
                >
                  <textarea
                    rows={2}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder={`Log a note, job detail, or follow-up update for ${contact.name}...`}
                    className="os-input w-full rounded-xl p-2.5 text-xs resize-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(
                        [
                          { id: 'all', label: 'All Activity' },
                          { id: 'notes', label: 'Notes & Forms' },
                          { id: 'messages', label: 'Messages & Calls' },
                          { id: 'bookings', label: 'Bookings' },
                          { id: 'billing', label: 'Estimates' },
                        ] as const
                      ).map((flt) => (
                        <button
                          key={flt.id}
                          type="button"
                          onClick={() => setActivityFilter(flt.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer ${
                            activityFilter === flt.id
                              ? 'bg-sky-500/20 border-sky-400/45 text-sky-100'
                              : 'bg-[#07080C] border-white/10 text-slate-400'
                          }`}
                        >
                          {flt.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      className="os-btn-primary px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Log Note
                    </button>
                  </div>
                </form>

                {unifiedActivities.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-[#11131D]/40 p-10 text-center space-y-2">
                    <Activity className="w-7 h-7 text-slate-500 mx-auto" />
                    <p className="text-sm font-semibold text-slate-200">
                      No Activity Logged Yet
                    </p>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      Log an internal note above, send an email or SMS, or schedule a booking — every interaction appears automatically on this contact’s timeline.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {unifiedActivities.map((ev) => (
                      <div
                        key={ev.id}
                        className="os-panel p-4 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-mono-num ${ev.badgeClass}`}
                            >
                              {ev.badge}
                            </span>
                            <p className="text-xs font-bold text-slate-100">
                              {ev.title}
                            </p>
                          </div>
                          <span className="font-mono-num text-[11px] text-slate-400">
                            {formatDateTimeShort(ev.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                          {ev.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: TASKS */}
            {activeTab === 'tasks' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddContactTask}
                  className="os-panel p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <input
                    type="text"
                    required
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder={`New task for ${contact.name}...`}
                    className="os-input sm:col-span-6 rounded-xl px-3 py-2 text-xs"
                  />
                  <select
                    value={taskPriority}
                    onChange={(e) =>
                      setTaskPriority(
                        e.target.value as 'high' | 'medium' | 'low'
                      )
                    }
                    className="os-input sm:col-span-2 rounded-xl px-2.5 py-2 text-xs"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  <input
                    type="text"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    placeholder="Due time"
                    className="os-input sm:col-span-2 rounded-xl px-2.5 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="os-btn-primary sm:col-span-2 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    + Add Task
                  </button>
                </form>

                {contactTasks.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-[#11131D]/40 p-10 text-center space-y-2">
                    <CheckCircle2 className="w-7 h-7 text-slate-500 mx-auto" />
                    <p className="text-sm font-semibold text-slate-200">
                      No Tasks Linked to {contact.name}
                    </p>
                    <p className="text-xs text-slate-400">
                      Add a follow-up task above and it will also sync directly to your Command Center.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.07] rounded-2xl border border-white/[0.07] bg-[#11131D]/80">
                    {contactTasks.map((tsk) => (
                      <div
                        key={tsk.id}
                        className="px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <button
                          type="button"
                          onClick={() => dataService.toggleTaskCompleted(tsk.id)}
                          className="flex items-center gap-3 text-left flex-1 cursor-pointer"
                        >
                          {tsk.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                          <div>
                            <p
                              className={`text-xs font-semibold ${
                                tsk.completed
                                  ? 'line-through text-slate-500'
                                  : 'text-slate-100'
                              }`}
                            >
                              {tsk.title}
                            </p>
                            <p className="text-[11px] font-mono-num text-slate-400">
                              Due: {tsk.dueTime}
                            </p>
                          </div>
                        </button>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-mono-num border ${
                            tsk.priority === 'high'
                              ? 'bg-red-500/15 border-red-500/30 text-red-300'
                              : tsk.priority === 'medium'
                              ? 'bg-amber-500/15 border-amber-500/30 text-amber-200'
                              : 'bg-white/10 border-white/15 text-slate-300'
                          }`}
                        >
                          {tsk.priority}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: EMAILS (Matches Screenshot's Emails List + Gmail Composer) */}
            {activeTab === 'emails' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-base font-bold text-slate-100">
                    Emails ({sortedEmails.length})
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEmailSort((s) =>
                          s === 'newest' ? 'oldest' : 'newest'
                        )
                      }
                      className="pd-btn-secondary px-3 py-1.5 rounded-xl text-xs text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowUpDown className="w-3.5 h-3.5" />
                      Sort: {emailSort === 'newest' ? 'Newest' : 'Oldest'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposeEmailOpen((v) => !v)}
                      className="os-btn-primary px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {composeEmailOpen ? 'Close Composer' : 'Compose Email'}
                    </button>
                  </div>
                </div>

                {composeEmailOpen && (
                  <form
                    onSubmit={handleSendEmail}
                    className="os-panel border-sky-400/30 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>
                        To:{' '}
                        <strong className="text-slate-100">
                          {contact.email || 'No email set'}
                        </strong>
                      </span>
                      <span className="font-mono-num">
                        {integration.gmail.connected
                          ? `Gmail Connected (${integration.gmail.connectedEmail})`
                          : 'Logs directly to Contact Email Thread'}
                      </span>
                    </div>
                    {emailSenderOptions.length > 0 && (
                      <div className="flex items-center gap-2 rounded-xl bg-[#07080C] border border-white/[0.08] px-3 py-1.5 text-xs">
                        <span className="text-[11px] font-medium text-slate-400 shrink-0">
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
                              className="bg-[#07080C] text-slate-100"
                            >
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <input
                      type="text"
                      required
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      placeholder="Email subject..."
                      className="os-input w-full rounded-xl px-3 py-2 text-xs"
                    />
                    <textarea
                      rows={4}
                      required
                      value={emailBody}
                      onChange={(e) => setEmailBody(e.target.value)}
                      placeholder={`Write your email to ${contact.name}...`}
                      className="os-input w-full rounded-xl p-3 text-xs resize-y"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setComposeEmailOpen(false)}
                        className="pd-btn-secondary px-3 py-1.5 rounded-xl text-xs text-slate-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={sendingEmail}
                        className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sendingEmail ? 'Sending...' : 'Send Email'}
                      </button>
                    </div>
                  </form>
                )}

                {sortedEmails.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-[#11131D]/40 p-10 text-center space-y-2.5">
                    <Mail className="w-7 h-7 text-slate-500 mx-auto" />
                    <p className="text-sm font-semibold text-slate-200">
                      No Emails Exchanged Yet
                    </p>
                    <p className="text-xs text-slate-400">
                      Send an email above via your connected Gmail or log email outreach directly in this contact’s record.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-white/[0.07] rounded-2xl border border-white/[0.07] bg-[#11131D]/80 overflow-hidden">
                    {sortedEmails.map((em) => {
                      const expanded = expandedEmailId === em.id;
                      const senderName =
                        em.sender === 'inbound'
                          ? contact.name
                          : integration.gmail.fromName || tenant.name;
                      const handleStr =
                        em.emailFrom ||
                        contact.email ||
                        `@${contact.name.toLowerCase().replace(/\s+/g, '')}`;
                      return (
                        <button
                          key={em.id}
                          type="button"
                          onClick={() =>
                            setExpandedEmailId(expanded ? null : em.id)
                          }
                          className="w-full text-left px-5 py-3.5 hover:bg-white/[0.03] transition cursor-pointer flex items-start gap-3.5"
                        >
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-sky-500/80 to-blue-600/85 flex items-center justify-center text-xs font-bold text-white shrink-0 mt-0.5">
                            {senderName.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-xs font-bold text-slate-100">
                                  {senderName}
                                </p>
                                <p className="text-[11px] font-mono-num text-slate-400">
                                  {handleStr}
                                  {em.deliveryStatus
                                    ? ` · ${em.deliveryStatus}`
                                    : ''}
                                </p>
                              </div>
                              <span className="text-[11px] font-mono-num text-slate-500">
                                {formatDateTimeShort(em.timestamp)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-200">
                              <strong className="text-white">
                                {em.subject || 'Message'}
                              </strong>{' '}
                              <span className="text-slate-400">
                                — {expanded ? '' : em.body.slice(0, 95)}
                              </span>
                            </p>
                            {expanded && (
                              <p className="text-xs text-slate-300 pt-2 border-t border-white/10 whitespace-pre-wrap leading-relaxed">
                                {em.body}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: COMMUNICATIONS (SMS, Calls & Appointments) */}
            {activeTab === 'communications' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Quick SMS */}
                  <form
                    onSubmit={handleSendQuickSms}
                    className="os-panel p-4 space-y-2.5"
                  >
                    <p className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                      Quick SMS / Chat Message
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={quickSms}
                        onChange={(e) => setQuickSms(e.target.value)}
                        placeholder={`Text ${contact.name}...`}
                        className="os-input flex-1 rounded-xl px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        className="os-btn-primary px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        Send
                      </button>
                    </div>
                  </form>

                  {/* Quick Call Log */}
                  <form
                    onSubmit={handleLogCallManual}
                    className="os-panel p-4 space-y-2.5"
                  >
                    <p className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
                      Log Phone Call
                    </p>
                    <div className="flex gap-2">
                      <select
                        value={callOutcome}
                        onChange={(e) =>
                          setCallOutcome(
                            e.target.value as 'connected' | 'missed' | 'voicemail'
                          )
                        }
                        className="os-input rounded-xl px-2.5 py-2 text-xs"
                      >
                        <option value="connected">Connected</option>
                        <option value="missed">Missed Call</option>
                        <option value="voicemail">Voicemail</option>
                      </select>
                      <input
                        type="text"
                        value={callNotes}
                        onChange={(e) => setCallNotes(e.target.value)}
                        placeholder="Call summary notes..."
                        className="os-input flex-1 rounded-xl px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        Log
                      </button>
                    </div>
                  </form>
                </div>

                {/* Appointments + Call Logs + SMS List */}
                {totalCommunicationsCount === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-[#11131D]/40 p-10 text-center space-y-2">
                    <PhoneCall className="w-7 h-7 text-slate-500 mx-auto" />
                    <p className="text-sm font-semibold text-slate-200">
                      No SMS, Calls, or Bookings Yet
                    </p>
                    <p className="text-xs text-slate-400">
                      Send a message above, place a call via the dialer, or book an appointment slot.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {contactAppointments.map((apt) => (
                      <div
                        key={apt.id}
                        className="rounded-2xl bg-[#11131D]/90 border border-emerald-500/25 p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <CalendarCheck2 className="w-4 h-4 text-emerald-400" />
                            <span className="text-xs font-bold text-slate-100">
                              {apt.serviceName}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[10px] font-mono-num uppercase">
                              {apt.status}
                            </span>
                          </div>
                          <p className="text-xs font-mono-num text-slate-400">
                            {formatDateTimeShort(apt.startsAt)} · ${apt.price}
                          </p>
                        </div>
                        {apt.meetLink && (
                          <a
                            href={apt.meetLink}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/35 text-xs text-emerald-200 inline-flex items-center gap-1"
                          >
                            Join Meet
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ))}

                    {contactCallLogs.map((cl) => (
                      <div
                        key={cl.id}
                        className="os-panel p-4 flex flex-wrap items-start justify-between gap-2"
                      >
                        <div className="space-y-1">
                          <p className="text-xs font-bold text-slate-100 inline-flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-emerald-400" />
                            {cl.direction === 'inbound' ? 'Inbound' : 'Outbound'}{' '}
                            Call — {cl.outcome}
                          </p>
                          <p className="text-xs text-slate-300">{cl.notes}</p>
                        </div>
                        <span className="text-[11px] font-mono-num text-slate-400">
                          {formatDateTimeShort(cl.createdAt)}
                        </span>
                      </div>
                    ))}

                    {smsMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className="os-panel p-4 space-y-1"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className={`font-semibold flex items-center gap-1.5 ${
                              msg.sender === 'ai'
                                ? 'text-sky-400'
                                : 'text-sky-300'
                            }`}
                          >
                            {msg.sender === 'ai' ? (
                              <Sparkles className="w-3.5 h-3.5" />
                            ) : (
                              <MessageSquare className="w-3.5 h-3.5" />
                            )}
                            {msg.sender === 'ai'
                              ? 'Pocket Desk AI'
                              : msg.sender === 'inbound'
                              ? contact.name
                              : 'Outbound SMS'}
                          </span>
                          <span className="font-mono-num text-[11px] text-slate-400">
                            {formatDateTimeShort(msg.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-200">{msg.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: DOCUMENTS (Estimates, Form/Survey Submissions & Attached Files) */}
            {activeTab === 'documents' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-400">
                    Estimates, invoices, form &amp; survey submissions, photos, and contract links for {contact.name}.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAddDocOpen((v) => !v)}
                    className="os-btn-primary px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {addDocOpen ? 'Close' : 'Add Document / Photo'}
                  </button>
                </div>

                {addDocOpen && (
                  <form
                    onSubmit={handleAddDocument}
                    className="os-panel border-sky-400/30 p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        value={docName}
                        onChange={(e) => setDocName(e.target.value)}
                        placeholder="Document title (e.g. Site Photo / Scope)"
                        className="os-input sm:col-span-2 rounded-xl px-3 py-2 text-xs"
                      />
                      <select
                        value={docKind}
                        onChange={(e) =>
                          setDocKind(e.target.value as ContactDocument['kind'])
                        }
                        className="os-input rounded-xl px-2.5 py-2 text-xs"
                      >
                        <option value="contract">Contract / Agreement</option>
                        <option value="estimate">Estimate / Scope</option>
                        <option value="photo">Before / After Photo</option>
                        <option value="link">External Link</option>
                        <option value="note_doc">Inspection Note</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="url"
                        value={docUrl}
                        onChange={(e) => setDocUrl(e.target.value)}
                        placeholder="Paste Google Drive / PDF / image URL (optional)"
                        className="os-input flex-1 min-w-[220px] rounded-xl px-3 py-2 text-xs"
                      />
                      <input
                        ref={docFileRef}
                        type="file"
                        accept="image/*,.pdf,.txt,.csv"
                        onChange={handleDocFileUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => docFileRef.current?.click()}
                        className="pd-btn-secondary px-3 py-2 rounded-xl text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload File
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={docContent}
                      onChange={(e) => setDocContent(e.target.value)}
                      placeholder="Optional inspection notes or text..."
                      className="os-input w-full rounded-xl p-2.5 text-xs resize-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                      >
                        Save Document
                      </button>
                    </div>
                  </form>
                )}

                {totalDocumentsCount === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 bg-[#11131D]/40 p-10 text-center space-y-2">
                    <FolderOpen className="w-7 h-7 text-slate-500 mx-auto" />
                    <p className="text-sm font-semibold text-slate-200">
                      No Documents Attached Yet
                    </p>
                    <p className="text-xs text-slate-400">
                      Estimates, invoices, form/survey submissions, photos, and contract links appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {(contact.documents || []).map((doc) => (
                      <div
                        key={doc.id}
                        className="os-panel p-4 flex flex-wrap items-start justify-between gap-3"
                      >
                        <div className="space-y-1.5 flex-1 min-w-[200px]">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-sky-400" />
                            <p className="text-xs font-bold text-slate-100">
                              {doc.name}
                            </p>
                            <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono-num uppercase text-slate-300">
                              {doc.kind}
                            </span>
                          </div>
                          {doc.content && (
                            <p className="text-xs text-slate-300">
                              {doc.content}
                            </p>
                          )}
                          {doc.url && doc.url.startsWith('data:image/') && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={doc.url}
                              alt={doc.name}
                              className="max-h-40 rounded-xl border border-white/10 mt-1"
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {doc.url && !doc.url.startsWith('data:image/') && (
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noreferrer"
                              className="pd-btn-secondary px-2.5 py-1 rounded-lg text-xs text-sky-200 inline-flex items-center gap-1"
                            >
                              <Link2 className="w-3 h-3" />
                              Open
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              dataService.removeContactDocument(
                                contact.id,
                                doc.id
                              )
                            }
                            aria-label={`Remove ${doc.name}`}
                            className="p-1.5 text-slate-500 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}

                    {contactEstimates.map((est) => (
                      <div
                        key={est.id}
                        className="os-panel p-4 flex items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <CreditCard className="w-4 h-4 text-emerald-400" />
                            <p className="text-xs font-bold text-slate-100">
                              {est.serviceName}
                            </p>
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-mono-num uppercase">
                              {est.status}
                            </span>
                          </div>
                          <p className="text-[11px] font-mono-num text-slate-400">
                            ${est.amount.toLocaleString()} ·{' '}
                            {formatDateTimeShort(est.createdAt)}
                          </p>
                        </div>
                      </div>
                    ))}

                    {contactSubmissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="os-panel p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-100 inline-flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-sky-400" />
                            {sub.itemName} ({sub.kind})
                          </span>
                          <span className="text-[11px] font-mono-num text-slate-400">
                            {formatDateTimeShort(sub.submittedAt)}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {Object.entries(sub.answers).map(([k, v]) => (
                            <div
                              key={k}
                              className="rounded-lg bg-[#07080C] border border-white/5 px-2.5 py-1.5 text-[11px]"
                            >
                              <span className="text-slate-500">{k}: </span>
                              <span className="text-slate-200">{v || '—'}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      <DeleteContactConfirmModal
        open={confirmDelete}
        contactName={contact.name}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          const name = contact.name;
          dataService.deleteContact(contact.id, tenant.id);
          setConfirmDelete(false);
          onBackToDirectory();
          pushToast({ title: `Deleted ${name}` });
        }}
      />
    </div>
  );
}
