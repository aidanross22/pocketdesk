'use client';

import React, { useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  FileText,
  Link2,
  ListTodo,
  Mail,
  MapPin,
  MessageSquare,
  Paperclip,
  Phone,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { ToggleSwitch } from '@/components/ui';
import { dataService } from '@/services/dataService';
import {
  ContactActivityNote,
  ContactCustomProperty,
  ContactDocument,
  ContactSource,
  Tenant,
} from '@/types/pocketdesk';

function statusDotColor(label: string): string {
  const l = label.toLowerCase();
  if (l.includes('active client') || l.includes('booked') || l.includes('completed') || l.includes('repeat')) {
    return 'bg-emerald-400';
  }
  if (l.includes('magic') || l.includes('estimate') || l.includes('demo')) {
    return 'bg-amber-400';
  }
  if (l.includes('outreach')) {
    return 'bg-sky-400';
  }
  return 'bg-sky-400';
}

interface CreateContactPageProps {
  tenant: Tenant;
}

function toDatetimeLocalValue(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'NC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const HQ_STATUS_OPTIONS = [
  'New Prospect',
  'Outreach Active',
  'Magic Link Sent',
  'Demo Booked',
  'Active Client',
];

const CLIENT_STATUS_OPTIONS = [
  'New Job Request',
  'Estimate Sent',
  'Booked Job',
  'Completed',
  'Repeat Customer',
];

const HQ_PROPERTY_PRESETS = [
  'Website URL',
  'Monthly Ad Budget',
  'Google Review Count',
  'Business Vertical',
  'Referral Partner',
];

const CLIENT_PROPERTY_PRESETS = [
  'Gate / Access Code',
  'Vehicle / Equipment',
  'Property Sq Ft',
  'Preferred Time Window',
  'Parking Instructions',
];

export function CreateContactPage({ tenant }: CreateContactPageProps) {
  const router = useRouter();
  const { db, pushToast } = usePocketDesk();
  const isHQ = tenant.id === 'hq';
  const tokenParam =
    !isHQ && tenant.accessToken
      ? `token=${encodeURIComponent(tenant.accessToken)}`
      : '';
  const contactsBasePath = isHQ
    ? '/hq/contacts'
    : `/app/${tenant.slug}/contacts`;
  const contactsListHref = tokenParam
    ? `${contactsBasePath}?${tokenParam}`
    : contactsBasePath;

  const existingTags = useMemo(
    () => dataService.getContactTags(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.contacts, tenant.id]
  );

  const assignees = useMemo(() => {
    const team = db.teamMembers
      .filter((m) => m.tenantId === tenant.id)
      .map((m) => m.name);
    const crew = db.crewMembers
      .filter((c) => c.tenantId === tenant.id)
      .map((c) => c.name);
    const agents = isHQ
      ? db.antigravityAgents
          .filter((a) => a.status === 'active')
          .map((a) => `${a.name} (AI)`)
      : [];
    return Array.from(new Set([...team, ...crew, ...agents]));
  }, [db.teamMembers, db.crewMembers, db.antigravityAgents, isHQ, tenant.id]);

  const statusOptions = isHQ ? HQ_STATUS_OPTIONS : CLIENT_STATUS_OPTIONS;
  const propertyPresets = isHQ ? HQ_PROPERTY_PRESETS : CLIENT_PROPERTY_PRESETS;

  // Core Identity
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [companyOrCity, setCompanyOrCity] = useState('');
  const [address, setAddress] = useState('');
  const [contactType, setContactType] = useState<'lead' | 'regular'>('lead');
  const [statusLabel, setStatusLabel] = useState(statusOptions[0]);

  // Assignment, Source & Dates
  const [source, setSource] = useState<ContactSource>('manual');
  const [assignedTo, setAssignedTo] = useState('');
  const [createdDateValue, setCreatedDateValue] = useState(() =>
    toDatetimeLocalValue()
  );
  const [importedDateValue, setImportedDateValue] = useState('');

  // Tags
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');

  // Custom Properties
  const [customProperties, setCustomProperties] = useState<
    ContactCustomProperty[]
  >([]);
  const [propLabel, setPropLabel] = useState('');
  const [propValue, setPropValue] = useState('');

  // Notes & Activity Log
  const [notes, setNotes] = useState('');
  const [initialActivityNote, setInitialActivityNote] = useState('');
  const [noteAuthor, setNoteAuthor] = useState(isHQ ? 'Founder' : tenant.ownerFirstName || 'Owner');

  // Documents / Links
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<ContactDocument[]>([]);
  const [docName, setDocName] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [docKind, setDocKind] = useState<ContactDocument['kind']>('link');

  // Optional Onboarding Actions
  const [createInboxThread, setCreateInboxThread] = useState(false);
  const [threadChannel, setThreadChannel] = useState<'SMS' | 'Email' | 'Web'>('SMS');
  const [threadService, setThreadService] = useState(
    tenant.services[0]?.name || (isHQ ? 'System Walkthrough Demo' : 'Service Estimate')
  );
  const [threadEstValue, setThreadEstValue] = useState(
    String(tenant.services[0]?.defaultPrice || (isHQ ? 449 : 250))
  );
  const [threadInitialMessage, setThreadInitialMessage] = useState('');

  const [createFollowUpTask, setCreateFollowUpTask] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<'high' | 'medium' | 'low'>('high');
  const [taskDueTime, setTaskDueTime] = useState('Today, 4:00 PM');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Live Completeness Score
  const completenessPct = useMemo(() => {
    const checks = [
      Boolean(name.trim()),
      Boolean(phone.trim()),
      Boolean(email.trim()),
      Boolean(companyOrCity.trim()),
      Boolean(address.trim()),
      tags.length > 0,
      Boolean(assignedTo),
      customProperties.length > 0,
      Boolean(notes.trim() || initialActivityNote.trim()),
      documents.length > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [
    name,
    phone,
    email,
    companyOrCity,
    address,
    tags.length,
    assignedTo,
    customProperties.length,
    notes,
    initialActivityNote,
    documents.length,
  ]);

  function addTag(raw: string) {
    const clean = raw.trim();
    if (!clean) return;
    if (!tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTags((prev) => [...prev, clean]);
    }
    setTagInput('');
  }

  function removeTag(tag: string) {
    setTags((prev) => prev.filter((t) => t !== tag));
  }

  function handleAddCustomProperty() {
    const label = propLabel.trim();
    const value = propValue.trim();
    if (!label || !value) return;
    setCustomProperties((prev) => [
      ...prev,
      {
        id: `cp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        value,
      },
    ]);
    setPropLabel('');
    setPropValue('');
  }

  function handleAddLinkDocument() {
    const nameClean = docName.trim();
    if (!nameClean) return;
    setDocuments((prev) => [
      ...prev,
      {
        id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: nameClean,
        kind: docKind,
        url: docUrl.trim() || undefined,
        uploadedAt: new Date().toISOString(),
      },
    ]);
    setDocName('');
    setDocUrl('');
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400_000) {
      pushToast({
        tone: 'warning',
        title: 'File too large for inline attachment',
        description: 'Keep uploads under 400 KB or attach a link URL instead.',
      });
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const isImage = file.type.startsWith('image/');
        setDocuments((prev) => [
          ...prev,
          {
            id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            kind: isImage ? 'photo' : 'estimate',
            url: reader.result as string,
            uploadedAt: new Date().toISOString(),
          },
        ]);
        pushToast({ title: `Attached ${file.name}` });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function resetForm() {
    setName('');
    setPhone('');
    setEmail('');
    setCompanyOrCity('');
    setAddress('');
    setStatusLabel(statusOptions[0]);
    setSource('manual');
    setAssignedTo('');
    setCreatedDateValue(toDatetimeLocalValue());
    setImportedDateValue('');
    setTags([]);
    setTagInput('');
    setCustomProperties([]);
    setPropLabel('');
    setPropValue('');
    setNotes('');
    setInitialActivityNote('');
    setDocuments([]);
    setDocName('');
    setDocUrl('');
    setCreateInboxThread(false);
    setThreadInitialMessage('');
    setCreateFollowUpTask(false);
    setTaskTitle('');
    setErrorMsg('');
  }

  function handleSave(mode: 'open_profile' | 'add_another') {
    setErrorMsg('');
    if (!name.trim()) {
      setErrorMsg('Please enter a full name or business name.');
      return;
    }
    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const createdAtIso = createdDateValue
        ? new Date(createdDateValue).toISOString()
        : nowIso;
      const importedAtIso = importedDateValue
        ? new Date(importedDateValue).toISOString()
        : source === 'csv_import'
        ? createdAtIso
        : undefined;

      let conversationId: string | undefined;
      if (createInboxThread) {
        const conv = dataService.createConversationRequest(tenant.id, {
          contactName: name.trim(),
          contactPhone: phone.trim(),
          contactEmail: email.trim() || undefined,
          channel: threadChannel,
          requestedService:
            threadService.trim() ||
            (isHQ ? 'System Walkthrough Demo' : 'Service Estimate'),
          estimatedValue: Number(threadEstValue) || 0,
          initialMessage: threadInitialMessage.trim() || undefined,
        });
        conversationId = conv.id;
      }

      const activityNotes: ContactActivityNote[] = initialActivityNote.trim()
        ? [
            {
              id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              author: noteAuthor.trim() || (isHQ ? 'Founder' : 'Owner'),
              body: initialActivityNote.trim(),
              createdAt: nowIso,
            },
          ]
        : [];

      const created = dataService.createContact(tenant.id, {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
        contactType,
        companyOrCity: companyOrCity.trim() || undefined,
        address: address.trim() || undefined,
        assignedTo: assignedTo || undefined,
        statusLabel: statusLabel.trim() || undefined,
        customProperties,
        documents,
        activityNotes,
        tags,
        notes: notes.trim() || undefined,
        source,
        createdAt: createdAtIso,
        importedAt: importedAtIso,
        conversationId,
      });

      if (createFollowUpTask && taskTitle.trim()) {
        dataService.addTask(tenant.id, {
          title: taskTitle.trim(),
          priority: taskPriority,
          dueTime: taskDueTime.trim() || 'Today',
          group: 'due_today',
          contactName: created.name,
          conversationId,
        });
      }

      pushToast({
        title: `Created ${created.name}`,
        description: `${tags.length} tag(s) · ${customProperties.length} custom field(s)${
          createFollowUpTask && taskTitle.trim() ? ' · Follow-up task scheduled' : ''
        }`,
      });

      if (mode === 'add_another') {
        resetForm();
      } else {
        const selectedParams = new URLSearchParams();
        if (tokenParam) selectedParams.set('token', tenant.accessToken || '');
        selectedParams.set('selected', created.id);
        router.push(`${contactsBasePath}?${selectedParams.toString()}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5 pb-10">
      {/* Top Sticky Action Header — Single Clean Primary Submit Anchor */}
      <div className="os-panel p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <button
              type="button"
              onClick={() => router.push(contactsListHref)}
              className="inline-flex items-center gap-1 hover:text-sky-300 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Contacts
            </button>
            <span className="text-zinc-600">/</span>
            <span className="text-zinc-200 font-medium">New Contact</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-50 flex items-center gap-2.5">
              <span className="pd-icon-badge bg-sky-500/10 border border-sky-400/20 text-sky-400">
                <UserPlus className="w-4 h-4" />
              </span>
              Create New Contact
            </h1>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-num tabular-nums px-2.5 py-0.5 rounded-full bg-sky-500/12 border border-sky-400/25 text-sky-200">
              {completenessPct}% Complete
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => router.push(contactsListHref)}
            className="px-3.5 py-2 rounded-xl pd-btn-secondary text-xs font-medium cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSave('add_another')}
            className="px-3.5 py-2 rounded-xl pd-btn-secondary text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            Save &amp; Add Another
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSave('open_profile')}
            className="px-4 py-2 rounded-xl os-btn-primary text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" />
            {submitting ? 'Saving...' : 'Create Contact & Open Profile'}
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/35 px-4 py-3 text-xs text-red-200 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]">
          {errorMsg}
        </div>
      )}

      {/* Main 12-Col Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 8 Columns: Full Structured Form */}
        <div className="xl:col-span-8 space-y-5">
          {/* 1. Identity & Primary Contact Info */}
          <section className="os-panel p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
                <span className="pd-icon-badge bg-sky-500/10 border border-sky-400/20 text-sky-400">
                  <Building2 className="w-4 h-4" />
                </span>
                Identity &amp; Contact Information
              </h2>
              <span className="pd-eyebrow">* Required</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block pd-eyebrow mb-2">
                  {isHQ ? 'Full Name or Business Name *' : 'Customer Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder={isHQ ? 'e.g. Summit Detailing' : 'e.g. Jordan Miller'}
                  className="w-full os-input"
                />
              </div>

              <div>
                <label className="block pd-eyebrow mb-2">
                  Primary Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (403) 555-0192"
                    className="w-full os-input pl-9 font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block pd-eyebrow mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full os-input pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="block pd-eyebrow mb-2">
                  {isHQ ? 'Company / City' : 'Neighborhood / City'}
                </label>
                <input
                  type="text"
                  value={companyOrCity}
                  onChange={(e) => setCompanyOrCity(e.target.value)}
                  placeholder={isHQ ? 'Calgary, AB' : 'Beltline, Calgary'}
                  className="w-full os-input"
                />
              </div>

              <div>
                <label className="block pd-eyebrow mb-2">
                  Street Address
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="123 Main St SW, Calgary, AB"
                    className="w-full os-input pl-9"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block pd-eyebrow mb-2">
                  Contact Type
                </label>
                <div className="flex flex-wrap gap-2 mb-4">
                  {(
                    [
                      { id: 'lead' as const, label: isHQ ? 'Lead' : 'New Request', activeCls: 'bg-amber-500/20 border-amber-400/50 text-amber-200' },
                      { id: 'regular' as const, label: 'Regular', activeCls: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' },
                    ]
                  ).map((opt) => {
                    const active = contactType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setContactType(opt.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                          active
                            ? opt.activeCls
                            : 'bg-[#090B12]/90 border-white/[0.08] text-zinc-400 hover:border-white/[0.16] hover:text-zinc-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <label className="block pd-eyebrow mb-2">
                  {isHQ ? 'Outreach Status' : 'Job Status'}
                </label>
                <div className="flex flex-wrap gap-2">
                  {statusOptions.map((opt) => {
                    const active = statusLabel === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setStatusLabel(opt)}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                          active
                            ? 'bg-sky-500/15 border-sky-400/45 text-sky-100 shadow-[0_0_16px_-4px_rgba(56,189,248,0.45)]'
                            : 'bg-[#090B12]/90 border-white/[0.08] text-zinc-400 hover:border-white/[0.16] hover:text-zinc-200'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${statusDotColor(opt)} ${
                            active ? 'opacity-100' : 'opacity-65'
                          }`}
                        />
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* 2. Tags, Assignment, Source & Dates */}
          <section className="os-panel p-5 space-y-4">
            <h2 className="font-display text-sm font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
              <span className="pd-icon-badge bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                <Tag className="w-4 h-4" />
              </span>
              Tags, Ownership &amp; Dates
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block pd-eyebrow mb-2">Source</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as ContactSource)}
                  className="w-full os-input cursor-pointer"
                >
                  <option value="manual">Manual Entry</option>
                  <option value="csv_import">CSV Import</option>
                  <option value="inbox">{isHQ ? 'Outreach Inbox' : 'Job Inbox'}</option>
                  <option value="booking">Booking Calendar</option>
                  <option value="website">Website / Quote Form</option>
                  <option value="google_voice">Google Voice</option>
                </select>
              </div>

              <div>
                <label className="block pd-eyebrow mb-2">Assigned To</label>
                <div className="relative">
                  <UserCheck className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full os-input pl-9 cursor-pointer"
                  >
                    <option value="">Unassigned</option>
                    {assignees.map((member) => (
                      <option key={member} value={member}>
                        {member}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block pd-eyebrow mb-2">Date Created</label>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="datetime-local"
                    value={createdDateValue}
                    onChange={(e) => setCreatedDateValue(e.target.value)}
                    className="w-full os-input pl-9 font-mono-num"
                  />
                </div>
              </div>

              <div>
                <label className="block pd-eyebrow mb-2">
                  Date Imported (optional)
                </label>
                <input
                  type="datetime-local"
                  value={importedDateValue}
                  onChange={(e) => setImportedDateValue(e.target.value)}
                  className="w-full os-input font-mono-num"
                />
              </div>
            </div>

            {/* Assigned Tags Builder */}
            <div className="space-y-2.5 pt-1">
              <label className="block pd-eyebrow">Assigned Tags</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ',') {
                      e.preventDefault();
                      addTag(tagInput);
                    }
                  }}
                  placeholder="Type a tag and press Enter (e.g. VIP, Calgary, Priority)"
                  className="flex-1 os-input"
                />
                <button
                  type="button"
                  onClick={() => addTag(tagInput)}
                  className="px-4 py-2 rounded-xl pd-btn-secondary text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>

              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/35 text-xs text-sky-100"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        aria-label={`Remove tag ${tag}`}
                        className="text-sky-300 hover:text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {existingTags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="pd-eyebrow mr-1">Quick add:</span>
                  {existingTags.slice(0, 10).map((tag) => {
                    const active = tags.some(
                      (t) => t.toLowerCase() === tag.toLowerCase()
                    );
                    if (active) return null;
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => addTag(tag)}
                        className="px-2.5 py-0.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11px] text-zinc-300 transition-colors cursor-pointer"
                      >
                        + {tag}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* 3. Custom Properties */}
          <section className="os-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
                <span className="pd-icon-badge bg-sky-500/10 border border-sky-400/20 text-sky-400">
                  <Sparkles className="w-4 h-4" />
                </span>
                Custom Properties
              </h2>
              <span className="text-[11px] font-mono-num tabular-nums text-zinc-500">
                {customProperties.length} added
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {propertyPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPropLabel(preset)}
                  className="px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-sky-500/15 border border-white/[0.08] hover:border-sky-400/30 text-[11px] text-zinc-300 transition-colors cursor-pointer"
                >
                  + {preset}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={propLabel}
                onChange={(e) => setPropLabel(e.target.value)}
                placeholder="Property name (e.g. Gate Code)"
                className="sm:col-span-5 os-input"
              />
              <input
                type="text"
                value={propValue}
                onChange={(e) => setPropValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomProperty();
                  }
                }}
                placeholder="Value"
                className="sm:col-span-5 os-input"
              />
              <button
                type="button"
                onClick={handleAddCustomProperty}
                className="sm:col-span-2 px-3 py-2.5 rounded-xl pd-btn-secondary text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>

            {customProperties.length > 0 && (
              <div className="divide-y divide-white/[0.06] rounded-xl bg-[#0B0D14]/80 border border-white/[0.08]">
                {customProperties.map((cp) => (
                  <div
                    key={cp.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="text-zinc-400">{cp.label}: </span>
                      <span className="text-zinc-100 font-medium break-all">
                        {cp.value}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomProperties((prev) =>
                          prev.filter((item) => item.id !== cp.id)
                        )
                      }
                      aria-label={`Remove ${cp.label}`}
                      className="text-zinc-500 hover:text-red-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Notes & First Activity Log */}
          <section className="os-panel p-5 space-y-4">
            <h2 className="font-display text-sm font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
              <span className="pd-icon-badge bg-amber-500/10 border border-amber-500/20 text-amber-400">
                <FileText className="w-4 h-4" />
              </span>
              Background Notes &amp; Initial Activity
            </h2>

            <div className="space-y-3">
              <div>
                <label className="block pd-eyebrow mb-2">
                  Profile Summary / Key Notes
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Key preferences, pain points, service details, or account context..."
                  className="w-full os-input resize-y"
                />
              </div>

              <div className="rounded-xl bg-[#0B0D14]/70 border border-white/[0.07] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-zinc-300">
                    Log First Activity Note (optional)
                  </label>
                  <input
                    type="text"
                    value={noteAuthor}
                    onChange={(e) => setNoteAuthor(e.target.value)}
                    placeholder="Author"
                    className="w-36 os-input py-1.5 text-xs"
                  />
                </div>
                <textarea
                  rows={2}
                  value={initialActivityNote}
                  onChange={(e) => setInitialActivityNote(e.target.value)}
                  placeholder="e.g. Spoke briefly by phone — requested a walkthrough next Tuesday morning."
                  className="w-full os-input resize-none"
                />
              </div>
            </div>
          </section>

          {/* 5. Documents & Attachments */}
          <section className="os-panel p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold tracking-tight text-slate-100 flex items-center gap-2.5">
                <span className="pd-icon-badge bg-sky-500/10 border border-sky-400/20 text-sky-400">
                  <Paperclip className="w-4 h-4" />
                </span>
                Documents, Photos &amp; Links
              </h2>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl pd-btn-secondary text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-sky-300" />
                  Upload File
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <select
                value={docKind}
                onChange={(e) =>
                  setDocKind(e.target.value as ContactDocument['kind'])
                }
                className="sm:col-span-3 os-input cursor-pointer"
              >
                <option value="link">Link</option>
                <option value="estimate">Estimate</option>
                <option value="contract">Contract</option>
                <option value="photo">Photo</option>
                <option value="note_doc">Note Doc</option>
              </select>
              <input
                type="text"
                value={docName}
                onChange={(e) => setDocName(e.target.value)}
                placeholder="Document title"
                className="sm:col-span-4 os-input"
              />
              <div className="sm:col-span-3 relative">
                <Link2 className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="url"
                  value={docUrl}
                  onChange={(e) => setDocUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full os-input pl-8"
                />
              </div>
              <button
                type="button"
                onClick={handleAddLinkDocument}
                className="sm:col-span-2 px-3 py-2.5 rounded-xl pd-btn-secondary text-xs font-semibold cursor-pointer"
              >
                + Attach
              </button>
            </div>

            {documents.length > 0 && (
              <div className="divide-y divide-white/[0.06] rounded-xl bg-[#0B0D14]/80 border border-white/[0.08]">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-zinc-300">
                        {doc.kind}
                      </span>
                      <span className="text-zinc-100 truncate font-medium">
                        {doc.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDocuments((prev) =>
                          prev.filter((d) => d.id !== doc.id)
                        )
                      }
                      aria-label={`Remove ${doc.name}`}
                      className="text-zinc-500 hover:text-red-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 4 Columns: Pure Live Preview & Automation Options Rail */}
        <aside className="xl:col-span-4 space-y-4 xl:sticky xl:top-20">
          {/* Elevated Live Profile Preview Card with Sky Blue -> Emerald Gradient Mesh Banner */}
          <div className="os-panel overflow-hidden">
            <div className="h-14 bg-gradient-to-r from-sky-500/20 via-blue-600/15 to-emerald-500/18 border-b border-white/[0.07]" />
            <div className="px-5 pb-5 space-y-4">
              <div className="-mt-6 flex items-end justify-between gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-b from-sky-400/50 to-blue-600/60 border border-sky-300/40 ring-4 ring-[#11131D] flex items-center justify-center font-display text-sm font-bold text-white shadow-[0_8px_20px_-6px_rgba(37,99,235,0.65)] shrink-0">
                  {getInitials(name)}
                </div>
                <span className="font-mono-num tabular-nums text-[11px] font-semibold text-emerald-300">
                  {completenessPct}% ready
                </span>
              </div>

              <div className="space-y-1.5">
                <p className="font-display text-base font-bold tracking-tight text-slate-50 truncate">
                  {name.trim() || (isHQ ? 'New Prospect' : 'New Customer')}
                </p>
                <p className="text-xs text-zinc-400 truncate">
                  {companyOrCity.trim() || 'No company / city yet'}
                </p>
                <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden mt-2">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${completenessPct}%` }}
                    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 shadow-[0_0_10px_rgba(56,189,248,0.5)]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono-num uppercase bg-sky-500/15 border border-sky-400/30 text-sky-200">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${statusDotColor(statusLabel)}`}
                  />
                  {statusLabel}
                </span>
                {assignedTo && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                    {assignedTo}
                  </span>
                )}
              </div>

              <div className="space-y-2 text-xs text-zinc-300 border-t border-white/[0.07] pt-3">
                <p className="flex items-center gap-2 font-mono-num text-[11px]">
                  <Phone className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span className="truncate">{phone.trim() || '—'}</span>
                </p>
                <p className="flex items-center gap-2 text-[11px]">
                  <Mail className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span className="truncate">{email.trim() || '—'}</span>
                </p>
                <p className="flex items-center gap-2 text-[11px]">
                  <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  <span className="truncate">{address.trim() || '—'}</span>
                </p>
              </div>

              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-2 border-t border-white/[0.07]">
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.08] text-[10px] text-zinc-200"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Automation Options */}
          <p className="pd-eyebrow px-1 pt-1">Automation Options</p>

          {/* Optional: Start Inbox Thread */}
          <div className="os-panel p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-100">
                <span className="pd-icon-badge bg-sky-500/10 border border-sky-400/20 text-sky-400">
                  <MessageSquare className="w-3.5 h-3.5" />
                </span>
                Start {isHQ ? 'Outreach' : 'Inbox'} Thread
              </span>
              <ToggleSwitch
                checked={createInboxThread}
                onChange={setCreateInboxThread}
                label={`Start ${isHQ ? 'Outreach' : 'Inbox'} Thread`}
                accent="sky"
              />
            </div>
            {createInboxThread && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-2.5 pt-3 border-t border-white/[0.07]"
              >
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={threadChannel}
                    onChange={(e) =>
                      setThreadChannel(
                        e.target.value as 'SMS' | 'Email' | 'Web'
                      )
                    }
                    className="os-input py-2 text-xs cursor-pointer"
                  >
                    <option value="SMS">SMS</option>
                    <option value="Email">Email</option>
                    <option value="Web">Web</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={threadEstValue}
                    onChange={(e) => setThreadEstValue(e.target.value)}
                    placeholder="Est. $"
                    className="os-input py-2 text-xs font-mono-num"
                  />
                </div>
                <input
                  type="text"
                  value={threadService}
                  onChange={(e) => setThreadService(e.target.value)}
                  placeholder="Requested service"
                  className="w-full os-input py-2 text-xs"
                />
                <input
                  type="text"
                  value={threadInitialMessage}
                  onChange={(e) => setThreadInitialMessage(e.target.value)}
                  placeholder="Opening note / preview"
                  className="w-full os-input py-2 text-xs"
                />
              </motion.div>
            )}
          </div>

          {/* Optional: Schedule Follow-Up Task */}
          <div className="os-panel p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-100">
                <span className="pd-icon-badge bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  <ListTodo className="w-3.5 h-3.5" />
                </span>
                Create First Follow-Up Task
              </span>
              <ToggleSwitch
                checked={createFollowUpTask}
                onChange={(checked) => {
                  setCreateFollowUpTask(checked);
                  if (checked && !taskTitle.trim()) {
                    setTaskTitle(
                      `Follow up with ${name.trim() || 'new contact'}`
                    );
                  }
                }}
                label="Create First Follow-Up Task"
                accent="emerald"
              />
            </div>
            {createFollowUpTask && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-2.5 pt-3 border-t border-white/[0.07]"
              >
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Task description"
                  className="w-full os-input py-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={taskPriority}
                    onChange={(e) =>
                      setTaskPriority(
                        e.target.value as 'high' | 'medium' | 'low'
                      )
                    }
                    className="os-input py-2 text-xs cursor-pointer"
                  >
                    <option value="high">High Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="low">Low Priority</option>
                  </select>
                  <input
                    type="text"
                    value={taskDueTime}
                    onChange={(e) => setTaskDueTime(e.target.value)}
                    placeholder="Today, 4:00 PM"
                    className="os-input py-2 text-xs"
                  />
                </div>
              </motion.div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
