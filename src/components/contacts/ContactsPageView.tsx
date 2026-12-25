'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Calendar,
  Check,
  Download,
  FileSpreadsheet,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { SlideOverDrawer, StatusBadge } from '@/components/ui';
import { useOptionalWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';
import { dataService } from '@/services/dataService';
import { ContactDetailWorkspace } from './ContactDetailWorkspace';
import { DeleteContactConfirmModal } from './DeleteContactConfirmModal';
import {
  ContactKind,
  ContactRecord,
  ContactSource,
  Tenant,
  WorkspaceView,
} from '@/types/pocketdesk';

interface ContactsPageViewProps {
  tenant: Tenant;
  onNavigate?: (view: WorkspaceView, convId?: string) => void;
}

type SortMode = 'newest' | 'oldest' | 'imported_first' | 'name_asc';

const SOURCE_LABELS: Record<ContactSource, { label: string; style: string }> = {
  manual: {
    label: 'Created Manually',
    style: 'bg-[#161B22] border-white/[0.08] text-slate-300',
  },
  csv_import: {
    label: 'CSV Imported',
    style: 'bg-[#161B22] border-white/[0.08] text-slate-300',
  },
  inbox: {
    label: 'Inbox Thread',
    style: 'bg-sky-500/10 border-sky-400/25 text-sky-300',
  },
  booking: {
    label: 'Booked Online',
    style: 'bg-emerald-500/12 border-emerald-500/25 text-emerald-300',
  },
  website: {
    label: 'Service Website',
    style: 'bg-[#161B22] border-white/[0.08] text-slate-300',
  },
  google_voice: {
    label: 'Google Voice',
    style: 'bg-[#161B22] border-white/[0.08] text-slate-300',
  },
};

const TAG_PALETTE = [
  'bg-[#161B22] border-white/[0.09] text-slate-300',
  'bg-[#161B22] border-white/[0.09] text-slate-200',
  'bg-[#161B22] border-sky-400/20 text-sky-200',
];

function tagBadgeStyle(tag: string): string {
  const lower = tag.toLowerCase();
  if (lower.includes('booked') || lower.includes('active') || lower.includes('vip')) {
    return 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300';
  }
  if (lower.includes('hot') || lower.includes('urgent') || lower.includes('pending')) {
    return 'bg-amber-500/10 border-amber-500/25 text-amber-300';
  }
  let hash = 0;
  for (let i = 0; i < tag.length; i++) {
    hash = (hash * 31 + tag.charCodeAt(i)) | 0;
  }
  return TAG_PALETTE[Math.abs(hash) % TAG_PALETTE.length];
}

function formatDateTime(iso?: string): string {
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
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

interface ParsedCsvContactRow {
  name: string;
  phone: string;
  email?: string;
  companyOrCity?: string;
  tags: string[];
  notes?: string;
  importedAt?: string;
}

function parseCsvText(
  rawText: string,
  defaultTags: string[],
  defaultImportIso: string
): ParsedCsvContactRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const firstCells = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const looksLikeHeader = firstCells.some(
    (c) =>
      c.includes('name') ||
      c.includes('phone') ||
      c.includes('email') ||
      c.includes('tag')
  );

  const headerMap: Record<string, number> = {};
  const startIndex = looksLikeHeader ? 1 : 0;

  if (looksLikeHeader) {
    firstCells.forEach((col, idx) => {
      if (col.includes('name') || col.includes('contact') || col.includes('business')) {
        if (headerMap.name === undefined) headerMap.name = idx;
      } else if (col.includes('phone') || col.includes('mobile') || col.includes('cell')) {
        if (headerMap.phone === undefined) headerMap.phone = idx;
      } else if (col.includes('email')) {
        if (headerMap.email === undefined) headerMap.email = idx;
      } else if (col.includes('city') || col.includes('company') || col.includes('area')) {
        if (headerMap.companyOrCity === undefined) headerMap.companyOrCity = idx;
      } else if (col.includes('tag')) {
        if (headerMap.tags === undefined) headerMap.tags = idx;
      } else if (col.includes('note')) {
        if (headerMap.notes === undefined) headerMap.notes = idx;
      } else if (col.includes('import') || col.includes('date') || col.includes('created')) {
        if (headerMap.date === undefined) headerMap.date = idx;
      }
    });
  }

  const rows: ParsedCsvContactRow[] = [];
  for (let i = startIndex; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    if (cells.length === 0) continue;

    const name = looksLikeHeader
      ? cells[headerMap.name ?? 0] || ''
      : cells[0] || '';
    const phone = looksLikeHeader
      ? cells[headerMap.phone ?? 1] || ''
      : cells[1] || '';
    const email = looksLikeHeader
      ? headerMap.email !== undefined
        ? cells[headerMap.email] || ''
        : ''
      : cells[2] || '';
    const companyOrCity = looksLikeHeader
      ? headerMap.companyOrCity !== undefined
        ? cells[headerMap.companyOrCity] || ''
        : ''
      : cells[3] || '';
    const rowTagStr = looksLikeHeader
      ? headerMap.tags !== undefined
        ? cells[headerMap.tags] || ''
        : ''
      : cells[4] || '';
    const notes = looksLikeHeader
      ? headerMap.notes !== undefined
        ? cells[headerMap.notes] || ''
        : ''
      : '';
    const dateStr = looksLikeHeader
      ? headerMap.date !== undefined
        ? cells[headerMap.date] || ''
        : ''
      : '';

    const rowTags = rowTagStr
      .split(/[;|]+/)
      .map((t) => t.trim())
      .filter(Boolean);

    let importedAt = defaultImportIso;
    if (dateStr) {
      const parsedDate = new Date(dateStr);
      if (!Number.isNaN(parsedDate.getTime())) {
        importedAt = parsedDate.toISOString();
      }
    }

    if (!name && !phone && !email) continue;
    rows.push({
      name: name || phone || email,
      phone,
      email: email || undefined,
      companyOrCity: companyOrCity || undefined,
      tags: Array.from(new Set([...defaultTags, ...rowTags])),
      notes: notes || undefined,
      importedAt,
    });
  }

  return rows;
}

export function ContactsPageView({ tenant, onNavigate }: ContactsPageViewProps) {
  const router = useRouter();
  const { db, pushToast } = usePocketDesk();
  const routeCtx = useOptionalWorkspaceRoute();
  const isHQ = tenant.id === 'hq';
  const tokenSuffix =
    !isHQ && tenant.accessToken
      ? `?token=${encodeURIComponent(tenant.accessToken)}`
      : '';
  const newContactPath = isHQ
    ? '/hq/contacts/new'
    : `/app/${tenant.slug}/contacts/new${tokenSuffix}`;

  const navigate = (view: WorkspaceView, convId?: string) => {
    if (onNavigate) onNavigate(view, convId);
    else if (routeCtx) routeCtx.navigateView(view, convId);
  };

  const contacts = useMemo(
    () => dataService.getContacts(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.contacts, tenant.id]
  );

  const allTags = useMemo(
    () => dataService.getContactTags(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.contacts, tenant.id]
  );

  const suggestedTags = useMemo(() => {
    if (isHQ) {
      return [
        'Hot Prospect',
        'Magic Link Sent',
        'Demo Booked',
        'Needs Website',
        'Active Client',
        'Detailing',
        'Cleaning',
        'Plumbing',
      ];
    }
    return [
      'VIP Customer',
      'Repeat Customer',
      'Estimate Sent',
      'Booked Job',
      '5-Star Reviewer',
      'Maintenance Club',
    ];
  }, [isHQ]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | ContactSource>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ContactKind>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTagInput, setBulkTagInput] = useState('');
  const [contactPendingDelete, setContactPendingDelete] =
    useState<ContactRecord | null>(null);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const leadLabel = isHQ ? 'Lead' : 'New Request';
  const getKind = (c: ContactRecord): ContactKind => c.contactType || 'lead';
  const leadCount = useMemo(
    () => contacts.filter((c) => getKind(c) === 'lead').length,
    [contacts]
  );
  const regularCount = useMemo(
    () => contacts.filter((c) => getKind(c) === 'regular').length,
    [contacts]
  );

  // Quick row inline tag adder
  const [inlineTagContactId, setInlineTagContactId] = useState<string | null>(
    null
  );
  const [inlineTagText, setInlineTagText] = useState('');

  // Drawers & Workspace
  const [importOpen, setImportOpen] = useState(false);
  const [activeContactId, setActiveContactId] = useState<string | null>(null);
  const [inspectorContactId, setInspectorContactId] = useState<string | null>(null);

  const inspectorContact = useMemo(
    () => contacts.find((c) => c.id === inspectorContactId) ?? null,
    [contacts, inspectorContactId]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const sel = params.get('selected');
    const inspect = params.get('contact');
    if (sel) {
      Promise.resolve().then(() => setActiveContactId(sel));
    } else if (inspect) {
      Promise.resolve().then(() => setInspectorContactId(inspect));
    }
  }, []);

  // CSV Import state
  const [csvRaw, setCsvRaw] = useState('');
  const [csvDefaultTags, setCsvDefaultTags] = useState('Imported');
  const [csvImportDate, setCsvImportDate] = useState('');

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = contacts.filter((c) => {
      if (typeFilter !== 'all' && getKind(c) !== typeFilter) {
        return false;
      }
      if (
        selectedTagFilter !== 'all' &&
        !c.tags.some(
          (t) => t.toLowerCase() === selectedTagFilter.toLowerCase()
        )
      ) {
        return false;
      }
      if (sourceFilter !== 'all' && c.source !== sourceFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.companyOrCity || '').toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'name_asc') {
        return a.name.localeCompare(b.name);
      }
      if (sortMode === 'oldest') {
        return a.createdAt > b.createdAt ? 1 : -1;
      }
      if (sortMode === 'imported_first') {
        const aImp = a.importedAt || '';
        const bImp = b.importedAt || '';
        if (aImp && !bImp) return -1;
        if (!aImp && bImp) return 1;
        return (bImp || b.createdAt).localeCompare(aImp || a.createdAt);
      }
      const dateA = a.importedAt || a.createdAt;
      const dateB = b.importedAt || b.createdAt;
      return dateA < dateB ? 1 : -1;
    });
  }, [contacts, searchQuery, selectedTagFilter, sortMode, sourceFilter, typeFilter]);

  const activeContact: ContactRecord | undefined = useMemo(
    () => contacts.find((c) => c.id === activeContactId),
    [activeContactId, contacts]
  );

  const importedCount = useMemo(
    () => contacts.filter((c) => Boolean(c.importedAt)).length,
    [contacts]
  );

  const parsedCsvPreview = useMemo(() => {
    const tags = csvDefaultTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const iso = csvImportDate
      ? new Date(csvImportDate).toISOString()
      : new Date().toISOString();
    return parseCsvText(csvRaw, tags, iso);
  }, [csvDefaultTags, csvImportDate, csvRaw]);

  const existingActivityCount = useMemo(() => {
    const convCount = db.conversations.filter(
      (c) => c.tenantId === tenant.id
    ).length;
    const aptCount = db.appointments.filter(
      (a) => a.tenantId === tenant.id
    ).length;
    return convCount + aptCount;
  }, [db.appointments, db.conversations, tenant.id]);

  function toggleRowSelection(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function handleSelectAllVisible() {
    const visibleIds = filteredContacts.map((c) => c.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleIds);
    }
  }

  function handleCsvFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvRaw(reader.result);
      }
    };
    reader.readAsText(file);
  }

  function handleImportSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (parsedCsvPreview.length === 0) return;
    const imported = dataService.importContactsCsv(tenant.id, parsedCsvPreview);
    setCsvRaw('');
    setImportOpen(false);
    pushToast({
      title: `Imported ${imported.length} Contact${imported.length === 1 ? '' : 's'}`,
      description: `Stamped import date & assigned tags.`,
    });
  }

  function handleBulkAssignTag(e: React.FormEvent) {
    e.preventDefault();
    if (!bulkTagInput.trim() || selectedIds.length === 0) return;
    const count = dataService.bulkTagContacts(selectedIds, bulkTagInput.trim());
    setBulkTagInput('');
    setSelectedIds([]);
    pushToast({
      title: `Tagged ${count} Contact${count === 1 ? '' : 's'}`,
    });
  }

  function handleSyncFromActivity() {
    const added = dataService.syncContactsFromActivity(tenant.id);
    pushToast({
      title:
        added > 0
          ? `Synced ${added} New Contact${added === 1 ? '' : 's'}`
          : 'Contacts Already Up to Date',
      description: 'Checked Inbox threads and Calendar appointments.',
    });
  }

  function handleExportCsv() {
    const headers = [
      'Name',
      'Phone',
      'Email',
      isHQ ? 'City / Company' : 'City / Address',
      'Tags',
      'Source',
      'Created Date',
      'Import Date',
    ];
    const escapeCell = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = filteredContacts.map((c) =>
      [
        c.name,
        c.phone,
        c.email || '',
        c.companyOrCity || '',
        c.tags.join('; '),
        SOURCE_LABELS[c.source]?.label || c.source,
        c.createdAt,
        c.importedAt || '',
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tenant.slug}-contacts.csv`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      title: `Exported ${filteredContacts.length} Contact${filteredContacts.length === 1 ? '' : 's'}`,
    });
  }

  if (activeContact) {
    return (
      <ContactDetailWorkspace
        tenant={tenant}
        contact={activeContact}
        allContacts={filteredContacts.length > 0 ? filteredContacts : contacts}
        onSelectContact={(id) => setActiveContactId(id)}
        onBackToDirectory={() => setActiveContactId(null)}
        onNavigate={navigate}
        suggestedTags={suggestedTags}
        tagBadgeStyle={tagBadgeStyle}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="os-panel p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/35 text-[11px] font-mono-num text-sky-300 inline-flex items-center gap-1.5">
              <Users className="w-3 h-3" />
              {isHQ ? 'Agency Contacts Directory' : 'Customer Contacts'}
            </span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-50">
            {isHQ ? 'Contacts, Tags & Imports' : `${tenant.name} — Contacts`}
          </h1>
          <p className="text-xs text-slate-400">
            {isHQ
              ? 'Click any contact for full Activity, Tasks, Emails, Communications & Documents, or manage tags and CSV imports.'
              : 'Click any customer for full Activity, Tasks, Emails, Communications & Documents, plus tags and CSV import dates.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {contacts.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setActiveContactId((filteredContacts[0] ?? contacts[0]).id)
              }
              className="px-3 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              Contact Workspace
            </button>
          )}
          {existingActivityCount > 0 && (
            <button
              type="button"
              onClick={handleSyncFromActivity}
              className="pd-btn-secondary px-3 py-2 rounded-xl text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
              Sync Inbox &amp; Calendar
            </button>
          )}
          {contacts.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="pd-btn-secondary px-3 py-2 rounded-xl text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-300" />
              Export CSV
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setCsvImportDate(toDatetimeLocalValue());
              setImportOpen(true);
            }}
            className="pd-btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-sky-300" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => router.push(newContactPath)}
            className="os-btn-primary px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Contact
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="os-panel p-4">
          <p className="text-[11px] text-slate-400">Total Contacts</p>
          <p className="font-mono-num text-2xl font-bold text-slate-50 mt-1 tabular-nums">
            {contacts.length}
          </p>
        </div>
        <div className="os-panel p-4">
          <p className="text-[11px] text-slate-400">CSV Imported</p>
          <p className="font-mono-num text-2xl font-bold text-sky-300 mt-1 tabular-nums">
            {importedCount}
          </p>
        </div>
        <div className="os-panel p-4">
          <p className="text-[11px] text-slate-400">Created Direct / Inbound</p>
          <p className="font-mono-num text-2xl font-bold text-emerald-400 mt-1 tabular-nums">
            {contacts.length - importedCount}
          </p>
        </div>
        <div className="os-panel p-4">
          <p className="text-[11px] text-slate-400">Active Tags</p>
          <p className="font-mono-num text-2xl font-bold text-amber-300 mt-1 tabular-nums">
            {allTags.length}
          </p>
        </div>
      </div>

      {/* Search, Source Filter, Sort & Tag Filter Pills */}
      <div className="os-panel p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, phone, email, city, or tag..."
              className="os-input w-full rounded-xl pl-9 pr-3 py-2 text-xs"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={sourceFilter}
              onChange={(e) =>
                setSourceFilter(e.target.value as 'all' | ContactSource)
              }
              className="os-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">All Sources</option>
              <option value="manual">Created Manually</option>
              <option value="csv_import">CSV Imported</option>
              <option value="inbox">Inbox Thread</option>
              <option value="booking">Booked Online</option>
              <option value="website">Service Website</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="os-input w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="newest">Newest (Created / Imported)</option>
              <option value="imported_first">Recently Imported First</option>
              <option value="oldest">Oldest Created First</option>
              <option value="name_asc">Name (A–Z)</option>
            </select>
          </div>
        </div>

        {/* Lead / Regular Classification Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-slate-500 inline-flex items-center gap-1 mr-1">
            Type:
          </span>
          {(
            [
              { id: 'all', label: `All (${contacts.length})`, activeCls: 'bg-white/[0.12] border-white/25 text-white' },
              { id: 'lead', label: `${leadLabel} (${leadCount})`, activeCls: 'bg-amber-500/20 border-amber-400/50 text-amber-200' },
              { id: 'regular', label: `Regular (${regularCount})`, activeCls: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTypeFilter(opt.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer transition-colors ${
                typeFilter === opt.id
                  ? `${opt.activeCls} font-semibold`
                  : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Tag Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-slate-500 inline-flex items-center gap-1 mr-1">
            <Tag className="w-3 h-3" />
            Filter Tag:
          </span>
          <button
            type="button"
            onClick={() => setSelectedTagFilter('all')}
            className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer ${
              selectedTagFilter === 'all'
                ? 'bg-gradient-to-b from-sky-500 to-blue-600 border-sky-400 text-white font-semibold'
                : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
            }`}
          >
            All ({contacts.length})
          </button>
          {allTags.map((tag) => {
            const count = contacts.filter((c) =>
              c.tags.some((t) => t.toLowerCase() === tag.toLowerCase())
            ).length;
            const active =
              selectedTagFilter.toLowerCase() === tag.toLowerCase();
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTagFilter(active ? 'all' : tag)}
                className={`px-2.5 py-1 rounded-full text-[11px] border cursor-pointer transition-colors ${
                  active
                    ? 'bg-gradient-to-b from-sky-500 to-blue-600 border-sky-400 text-white font-semibold'
                    : tagBadgeStyle(tag)
                }`}
              >
                {tag} ({count})
              </button>
            );
          })}
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <form
            onSubmit={handleBulkAssignTag}
            className="rounded-xl bg-sky-500/15 border border-sky-400/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
          >
            <span className="text-xs font-semibold text-sky-100">
              {selectedIds.length} contact{selectedIds.length === 1 ? '' : 's'} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const n = dataService.bulkSetContactType(tenant.id, selectedIds, 'lead');
                  pushToast({ title: `Marked ${n} as ${leadLabel}` });
                }}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-xs text-amber-200 cursor-pointer"
              >
                Set {leadLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  const n = dataService.bulkSetContactType(tenant.id, selectedIds, 'regular');
                  pushToast({ title: `Marked ${n} as Regular` });
                }}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs text-emerald-200 cursor-pointer"
              >
                Set Regular
              </button>
              <input
                type="text"
                value={bulkTagInput}
                onChange={(e) => setBulkTagInput(e.target.value)}
                placeholder="Assign tag to selected..."
                className="os-input rounded-lg px-3 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="os-btn-primary px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Apply Tag
              </button>
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(true)}
                className="px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-xs font-medium text-red-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                Delete
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="pd-btn-secondary px-2.5 py-1.5 rounded-lg text-xs text-slate-200 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Contacts Table OR Clean Empty State */}
      {contacts.length === 0 ? (
        <div className="os-panel p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6 text-sky-300" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="font-display text-lg font-bold text-slate-50">
              No Contacts Added Yet
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Add your first contact manually or import a CSV spreadsheet. Every contact automatically records its creation or import timestamp and assigned tags.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => router.push(newContactPath)}
              className="os-btn-primary px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add First Contact
            </button>
            <button
              type="button"
              onClick={() => {
                setCsvImportDate(toDatetimeLocalValue());
                setImportOpen(true);
              }}
              className="pd-btn-secondary px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-sky-300" />
              Import Contacts CSV
            </button>
          </div>
        </div>
      ) : filteredContacts.length === 0 ? (
        <div className="os-panel p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-200">
            No contacts match your current search or tag filter
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedTagFilter('all');
              setSourceFilter('all');
              setTypeFilter('all');
            }}
            className="pd-btn-secondary px-3.5 py-1.5 rounded-xl text-xs text-slate-200 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="os-panel overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="sticky top-0 z-10 border-b border-white/[0.07] bg-[#07080C]/90 backdrop-blur-md text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-3.5 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all contacts"
                      checked={
                        filteredContacts.length > 0 &&
                        filteredContacts.every((c) => selectedIds.includes(c.id))
                      }
                      onChange={handleSelectAllVisible}
                      className="accent-[#00E5FF] cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3.5 font-medium">Contact</th>
                  <th className="py-3 px-3.5 font-medium">Phone &amp; Email</th>
                  <th className="py-3 px-3.5 font-medium">Assigned Tags</th>
                  <th className="py-3 px-3.5 font-medium">Created / Imported Date</th>
                  <th className="py-3 px-3.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-xs">
                {filteredContacts.map((contact) => {
                  const srcMeta = SOURCE_LABELS[contact.source] || SOURCE_LABELS.manual;
                  const checked = selectedIds.includes(contact.id);
                  const addingInlineTag = inlineTagContactId === contact.id;
                  return (
                    <tr
                      key={contact.id}
                      className="hq-grid-row hover:bg-[#00E5FF]/[0.03] transition-colors"
                    >
                      <td className="py-3 px-3.5 align-top">
                        <input
                          type="checkbox"
                          aria-label={`Select ${contact.name}`}
                          checked={checked}
                          onChange={() => toggleRowSelection(contact.id)}
                          className="accent-[#00E5FF] cursor-pointer mt-1"
                        />
                      </td>

                      <td className="py-3 px-3.5 align-top">
                        <div className="space-y-1">
                          <button
                            type="button"
                            onClick={() => setInspectorContactId(contact.id)}
                            className="text-left group cursor-pointer block"
                          >
                            <p className="font-semibold text-slate-100 group-hover:text-[#00E5FF] transition-colors">
                              {contact.name}
                            </p>
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <button
                              type="button"
                              title={`Click to switch between ${leadLabel} and Regular`}
                              onClick={() => {
                                const next: ContactKind =
                                  getKind(contact) === 'lead' ? 'regular' : 'lead';
                                dataService.updateContact(contact.id, {
                                  contactType: next,
                                });
                                pushToast({
                                  title: `${contact.name} marked as ${
                                    next === 'lead' ? leadLabel : 'Regular'
                                  }`,
                                });
                              }}
                              className="cursor-pointer"
                            >
                              <StatusBadge
                                tone={getKind(contact) === 'regular' ? 'emerald' : 'amber'}
                              >
                                {getKind(contact) === 'regular' ? 'ACTIVE' : leadLabel.toUpperCase()}
                              </StatusBadge>
                            </button>
                            {contact.companyOrCity && (
                              <span className="text-[11px] text-slate-400">
                                {contact.companyOrCity}
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-mono-num px-1.5 py-0.5 rounded border ${srcMeta.style}`}
                            >
                              {srcMeta.label}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3.5 align-top space-y-1">
                        {contact.phone ? (
                          <div className="flex items-center gap-1.5 font-mono-num text-[11px] text-slate-200">
                            <Phone className="w-3 h-3 text-emerald-400 shrink-0" />
                            <span>{contact.phone}</span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500">No phone</span>
                        )}
                        {contact.email && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                            <Mail className="w-3 h-3 text-sky-300 shrink-0" />
                            <span className="truncate max-w-[180px]">
                              {contact.email}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5 align-top">
                        <div className="flex flex-wrap items-center gap-1.5 max-w-[280px]">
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
                                aria-label={`Remove tag ${tag}`}
                                onClick={() =>
                                  dataService.removeTagFromContact(contact.id, tag)
                                }
                                className="hover:text-white cursor-pointer"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          ))}

                          {addingInlineTag ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (inlineTagText.trim()) {
                                  dataService.addTagToContact(
                                    contact.id,
                                    inlineTagText.trim()
                                  );
                                }
                                setInlineTagText('');
                                setInlineTagContactId(null);
                              }}
                              className="inline-flex items-center gap-1"
                            >
                              <input
                                type="text"
                                autoFocus
                                value={inlineTagText}
                                onChange={(e) => setInlineTagText(e.target.value)}
                                onBlur={() => {
                                  if (!inlineTagText.trim()) {
                                    setInlineTagContactId(null);
                                  }
                                }}
                                placeholder="Tag..."
                                className="w-24 rounded-full bg-[#07080D] border border-sky-400/50 px-2 py-0.5 text-[11px] text-slate-100 focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="p-1 rounded-full bg-blue-600 text-white cursor-pointer"
                              >
                                <Check className="w-2.5 h-2.5" />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setInlineTagContactId(contact.id);
                                setInlineTagText('');
                              }}
                              className="px-2 py-0.5 rounded-full border border-dashed border-white/20 text-[10px] text-slate-400 hover:text-slate-100 hover:border-white/40 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-2.5 h-2.5" />
                              Tag
                            </button>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3.5 align-top font-mono-num text-[11px]">
                        {contact.importedAt ? (
                          <div className="space-y-0.5">
                            <p className="text-sky-200 flex items-center gap-1">
                              <Upload className="w-3 h-3 text-sky-400 shrink-0" />
                              Imported: {formatDateTime(contact.importedAt)}
                            </p>
                            {contact.createdAt !== contact.importedAt && (
                              <p className="text-slate-500 text-[10px]">
                                Created: {formatDateTime(contact.createdAt)}
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-slate-300 flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-emerald-400 shrink-0" />
                            Created: {formatDateTime(contact.createdAt)}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-3.5 align-top text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {routeCtx && contact.phone && (
                            <button
                              type="button"
                              title="Call in Dialer"
                              onClick={() =>
                                routeCtx.openDialer({
                                  phone: contact.phone,
                                  contactName: contact.name,
                                  conversationId: contact.conversationId,
                                })
                              }
                              className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-emerald-500/20 border border-white/10 text-emerald-300 cursor-pointer"
                            >
                              <Phone className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            title="Open Conversation"
                            onClick={() => {
                              const conv =
                                dataService.openOrCreateConversationForContact(
                                  tenant.id,
                                  contact.id
                                );
                              if (conv) navigate('inbox', conv.id);
                            }}
                            className="pd-btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MessageSquare className="w-3 h-3 text-sky-300" />
                            Chat
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveContactId(contact.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-[11px] text-sky-100 cursor-pointer"
                          >
                            Open Profile
                          </button>
                          <button
                            type="button"
                            title="Delete contact"
                            aria-label={`Delete ${contact.name}`}
                            onClick={() => setContactPendingDelete(contact)}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-red-500/20 border border-white/10 hover:border-red-500/35 text-slate-400 hover:text-red-300 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CSV IMPORT DRAWER */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-md">
          <div className="w-full max-w-lg bg-[#11131D]/90 backdrop-blur-2xl border-l border-white/[0.1] shadow-[inset_1px_0_0_rgba(255,255,255,0.06),0_24px_64px_rgba(0,0,0,0.7)] h-full overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-sky-300" />
                Import Contacts CSV
              </h2>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleImportSubmit} className="space-y-4">
              <div className="rounded-2xl bg-[#07080D] border border-dashed border-white/20 p-4 text-center space-y-2">
                <Upload className="w-5 h-5 text-sky-300 mx-auto" />
                <p className="text-xs text-slate-300">
                  Upload a <code>.csv</code> file or paste rows below.
                </p>
                <p className="text-[11px] text-slate-500">
                  Supports columns: Name, Phone, Email, City/Company, Tags (semicolon separated), Import Date
                </p>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer">
                  Choose CSV File
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleCsvFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Assign Tags to Imported Rows
                  </label>
                  <input
                    type="text"
                    value={csvDefaultTags}
                    onChange={(e) => setCsvDefaultTags(e.target.value)}
                    placeholder="Imported, Past Customer"
                    className="os-input w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">
                    Import Date Stamp
                  </label>
                  <input
                    type="datetime-local"
                    value={csvImportDate}
                    onChange={(e) => setCsvImportDate(e.target.value)}
                    className="os-input w-full rounded-xl px-3 py-2 font-mono-num text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  CSV Data
                </label>
                <textarea
                  rows={6}
                  value={csvRaw}
                  onChange={(e) => setCsvRaw(e.target.value)}
                  placeholder={`Name,Phone,Email,City,Tags\nAlex Morgan,+14035550112,alex@example.com,Calgary,VIP;Ceramic`}
                  className="os-input w-full rounded-xl p-3 font-mono-num text-[11px] resize-none"
                />
              </div>

              {parsedCsvPreview.length > 0 && (
                <div className="rounded-xl bg-[#07080D]/80 border border-white/10 p-3 space-y-2">
                  <p className="text-xs font-semibold text-emerald-300">
                    Ready to import {parsedCsvPreview.length} contact
                    {parsedCsvPreview.length === 1 ? '' : 's'}
                  </p>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 text-[11px]">
                    {parsedCsvPreview.slice(0, 6).map((row, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-2 text-slate-300 border-b border-white/5 pb-1"
                      >
                        <span className="truncate font-medium">
                          {row.name} {row.phone ? `· ${row.phone}` : ''}
                        </span>
                        <span className="font-mono-num text-[10px] text-sky-300 shrink-0">
                          {row.tags.join(', ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={parsedCsvPreview.length === 0}
                className="os-btn-primary w-full py-3 rounded-xl disabled:opacity-50 text-xs font-semibold cursor-pointer"
              >
                Import {parsedCsvPreview.length} Contact
                {parsedCsvPreview.length === 1 ? '' : 's'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Right Slide-Over Contact Inspector Drawer */}
      <SlideOverDrawer
        open={Boolean(inspectorContact)}
        title={inspectorContact?.name || 'Contact Inspector'}
        onClose={() => setInspectorContactId(null)}
      >
        {inspectorContact && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const next: ContactKind =
                    getKind(inspectorContact) === 'lead' ? 'regular' : 'lead';
                  dataService.updateContact(inspectorContact.id, {
                    contactType: next,
                  });
                  pushToast({
                    title: `${inspectorContact.name} marked as ${
                      next === 'lead' ? leadLabel : 'Regular'
                    }`,
                  });
                }}
                className="cursor-pointer"
              >
                <StatusBadge
                  tone={getKind(inspectorContact) === 'regular' ? 'emerald' : 'amber'}
                  pulse={getKind(inspectorContact) === 'lead'}
                >
                  {getKind(inspectorContact) === 'regular'
                    ? 'ACTIVE / REGULAR'
                    : `${leadLabel.toUpperCase()} · CLICK TO TOGGLE`}
                </StatusBadge>
              </button>
              <span className="font-mono-num text-[10px] text-slate-500">
                {(SOURCE_LABELS[inspectorContact.source] || SOURCE_LABELS.manual).label}
              </span>
            </div>

            <div className="rounded-xl bg-[#07080C] border border-white/[0.08] p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-[10px] uppercase text-slate-500">
                  Phone
                </span>
                <span className="font-mono-num text-slate-100">
                  {inspectorContact.phone || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-white/[0.05] pt-2.5">
                <span className="font-mono-num text-[10px] uppercase text-slate-500">
                  Email
                </span>
                <span className="text-slate-200 truncate max-w-[210px]">
                  {inspectorContact.email || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-white/[0.05] pt-2.5">
                <span className="font-mono-num text-[10px] uppercase text-slate-500">
                  City / Co
                </span>
                <span className="text-slate-200 truncate">
                  {inspectorContact.companyOrCity || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-white/[0.05] pt-2.5">
                <span className="font-mono-num text-[10px] uppercase text-slate-500">
                  Added
                </span>
                <span className="font-mono-num text-slate-300">
                  {formatDateTime(inspectorContact.importedAt || inspectorContact.createdAt)}
                </span>
              </div>
            </div>

            {inspectorContact.tags.length > 0 && (
              <div className="space-y-1.5">
                <p className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
                  Assigned Tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {inspectorContact.tags.map((tag) => (
                    <span
                      key={tag}
                      className={`px-2 py-0.5 rounded-full border text-[11px] ${tagBadgeStyle(
                        tag
                      )}`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {inspectorContact.notes && (
              <div className="space-y-1.5">
                <p className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500">
                  Notes
                </p>
                <p className="rounded-xl bg-[#07080C] border border-white/[0.07] p-3 text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {inspectorContact.notes}
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const id = inspectorContact.id;
                  setInspectorContactId(null);
                  setActiveContactId(id);
                }}
                className="col-span-2 os-btn-primary py-2.5 rounded-lg text-xs cursor-pointer"
              >
                Open Full Profile &amp; Timeline
              </button>
              <button
                type="button"
                onClick={() => {
                  if (routeCtx) {
                    routeCtx.openDialer({
                      phone: inspectorContact.phone,
                      contactName: inspectorContact.name,
                    });
                  }
                }}
                className="pd-btn-secondary py-2 rounded-lg text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Phone className="w-3.5 h-3.5 text-[#10B981]" />
                Call
              </button>
              <button
                type="button"
                onClick={() => {
                  setInspectorContactId(null);
                  if (onNavigate) {
                    onNavigate('inbox', inspectorContact.conversationId);
                  } else if (routeCtx) {
                    routeCtx.navigateView(
                      'inbox',
                      inspectorContact.conversationId
                    );
                  }
                }}
                className="pd-btn-secondary py-2 rounded-lg text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#00E5FF]" />
                Message
              </button>
            </div>

            <div className="pt-3 border-t border-white/[0.07]">
              <button
                type="button"
                onClick={() => {
                  setContactPendingDelete(inspectorContact);
                }}
                className="w-full py-2 rounded-lg bg-[#EF4444]/10 hover:bg-[#EF4444]/20 border border-[#EF4444]/30 text-xs font-medium text-red-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Contact
              </button>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <DeleteContactConfirmModal
        open={Boolean(contactPendingDelete)}
        contactName={contactPendingDelete?.name}
        onCancel={() => setContactPendingDelete(null)}
        onConfirm={() => {
          if (!contactPendingDelete) return;
          const target = contactPendingDelete;
          dataService.deleteContact(target.id, tenant.id);
          setSelectedIds((prev) => prev.filter((id) => id !== target.id));
          if (activeContactId === target.id) setActiveContactId(null);
          if (inspectorContactId === target.id) setInspectorContactId(null);
          setContactPendingDelete(null);
          pushToast({ title: `Deleted ${target.name}` });
        }}
      />

      <DeleteContactConfirmModal
        open={confirmBulkDelete}
        count={selectedIds.length}
        onCancel={() => setConfirmBulkDelete(false)}
        onConfirm={() => {
          const removed = dataService.deleteContacts(tenant.id, selectedIds);
          if (activeContactId && selectedIds.includes(activeContactId)) {
            setActiveContactId(null);
          }
          if (inspectorContactId && selectedIds.includes(inspectorContactId)) {
            setInspectorContactId(null);
          }
          setSelectedIds([]);
          setConfirmBulkDelete(false);
          pushToast({
            title: `Deleted ${removed} contact${removed === 1 ? '' : 's'}`,
          });
        }}
      />
    </div>
  );
}
