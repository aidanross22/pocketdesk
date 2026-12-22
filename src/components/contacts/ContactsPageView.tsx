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
  Upload,
  Users,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { useOptionalWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';
import { dataService } from '@/services/dataService';
import { ContactDetailWorkspace } from './ContactDetailWorkspace';
import {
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
    style: 'bg-white/10 border-white/15 text-slate-200',
  },
  csv_import: {
    label: 'CSV Imported',
    style: 'bg-violet-500/15 border-violet-400/35 text-violet-200',
  },
  inbox: {
    label: 'Inbox Thread',
    style: 'bg-sky-500/15 border-sky-400/35 text-sky-200',
  },
  booking: {
    label: 'Booked Online',
    style: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200',
  },
  website: {
    label: 'Service Website',
    style: 'bg-amber-500/15 border-amber-500/35 text-amber-200',
  },
  google_voice: {
    label: 'Google Voice',
    style: 'bg-indigo-500/15 border-indigo-400/35 text-indigo-200',
  },
};

const TAG_PALETTE = [
  'bg-violet-500/15 border-violet-400/35 text-violet-200',
  'bg-emerald-500/15 border-emerald-500/35 text-emerald-200',
  'bg-amber-500/15 border-amber-500/35 text-amber-200',
  'bg-sky-500/15 border-sky-400/35 text-sky-200',
  'bg-pink-500/15 border-pink-400/35 text-pink-200',
];

function tagBadgeStyle(tag: string): string {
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
  const newContactPath = isHQ
    ? '/hq/contacts/new'
    : `/app/${tenant.slug}/contacts/new`;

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
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTagInput, setBulkTagInput] = useState('');

  // Quick row inline tag adder
  const [inlineTagContactId, setInlineTagContactId] = useState<string | null>(
    null
  );
  const [inlineTagText, setInlineTagText] = useState('');

  // Drawers & Workspace
  const [importOpen, setImportOpen] = useState(false);
  const [activeContactId, setActiveContactId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const sel = params.get('selected');
    if (sel) {
      Promise.resolve().then(() => setActiveContactId(sel));
    }
  }, []);

  // CSV Import state
  const [csvRaw, setCsvRaw] = useState('');
  const [csvDefaultTags, setCsvDefaultTags] = useState('Imported');
  const [csvImportDate, setCsvImportDate] = useState('');

  const filteredContacts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = contacts.filter((c) => {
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
  }, [contacts, searchQuery, selectedTagFilter, sortMode, sourceFilter]);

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
      <div className="rounded-3xl bg-[#11131D]/90 border border-white/10 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-violet-500/15 border border-violet-400/35 text-[11px] font-mono-num text-violet-300 inline-flex items-center gap-1.5">
              <Users className="w-3 h-3" />
              {isHQ ? 'Agency Contacts Directory' : 'Customer Contacts'}
            </span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-50">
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
              className="px-3 py-2 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-xs font-semibold text-violet-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              Contact Workspace
            </button>
          )}
          {existingActivityCount > 0 && (
            <button
              type="button"
              onClick={handleSyncFromActivity}
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
              Sync Inbox &amp; Calendar
            </button>
          )}
          {contacts.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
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
            className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-violet-300" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() => router.push(newContactPath)}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Contact
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4">
          <p className="text-[11px] text-slate-400">Total Contacts</p>
          <p className="font-mono-num text-2xl font-bold text-slate-50 mt-1">
            {contacts.length}
          </p>
        </div>
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4">
          <p className="text-[11px] text-slate-400">CSV Imported</p>
          <p className="font-mono-num text-2xl font-bold text-violet-300 mt-1">
            {importedCount}
          </p>
        </div>
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4">
          <p className="text-[11px] text-slate-400">Created Direct / Inbound</p>
          <p className="font-mono-num text-2xl font-bold text-emerald-400 mt-1">
            {contacts.length - importedCount}
          </p>
        </div>
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4">
          <p className="text-[11px] text-slate-400">Active Tags</p>
          <p className="font-mono-num text-2xl font-bold text-amber-300 mt-1">
            {allTags.length}
          </p>
        </div>
      </div>

      {/* Search, Source Filter, Sort & Tag Filter Pills */}
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, phone, email, city, or tag..."
              className="w-full rounded-xl bg-[#07080D] border border-white/15 pl-9 pr-3 py-2 text-xs text-slate-100"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={sourceFilter}
              onChange={(e) =>
                setSourceFilter(e.target.value as 'all' | ContactSource)
              }
              className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-xs text-slate-100"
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
              className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-xs text-slate-100"
            >
              <option value="newest">Newest (Created / Imported)</option>
              <option value="imported_first">Recently Imported First</option>
              <option value="oldest">Oldest Created First</option>
              <option value="name_asc">Name (A–Z)</option>
            </select>
          </div>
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
                ? 'bg-violet-600 border-violet-500 text-white font-semibold'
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
                    ? 'bg-violet-600 border-violet-400 text-white font-semibold'
                    : tagBadgeStyle(tag)
                }`}
              >
                {tag} ({count})
              </button>
            );
          })}
        </div>

        {/* Bulk Tag Bar */}
        {selectedIds.length > 0 && (
          <form
            onSubmit={handleBulkAssignTag}
            className="rounded-xl bg-violet-600/15 border border-violet-400/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
          >
            <span className="text-xs font-semibold text-violet-100">
              {selectedIds.length} contact{selectedIds.length === 1 ? '' : 's'} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={bulkTagInput}
                onChange={(e) => setBulkTagInput(e.target.value)}
                placeholder="Assign tag to selected..."
                className="rounded-lg bg-[#07080D] border border-white/15 px-3 py-1.5 text-xs text-slate-100"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
              >
                Apply Tag
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 text-xs text-slate-200 cursor-pointer"
              >
                Clear
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Contacts Table OR Clean Empty State */}
      {contacts.length === 0 ? (
        <div className="rounded-3xl bg-[#11131D]/90 border border-white/10 p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-violet-600/20 border border-violet-500/40 flex items-center justify-center mx-auto">
            <Users className="w-6 h-6 text-violet-300" />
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
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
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
              className="px-5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-violet-300" />
              Import Contacts CSV
            </button>
          </div>
        </div>
      ) : filteredContacts.length === 0 ? (
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-200">
            No contacts match your current search or tag filter
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedTagFilter('all');
              setSourceFilter('all');
            }}
            className="px-3.5 py-1.5 rounded-xl bg-white/10 text-xs text-slate-200 cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-[#0B0D14]/80 text-[11px] font-mono-num uppercase text-slate-400">
                  <th className="py-3 px-3.5 w-10">
                    <input
                      type="checkbox"
                      aria-label="Select all contacts"
                      checked={
                        filteredContacts.length > 0 &&
                        filteredContacts.every((c) => selectedIds.includes(c.id))
                      }
                      onChange={handleSelectAllVisible}
                      className="accent-violet-500 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3.5">Contact</th>
                  <th className="py-3 px-3.5">Phone &amp; Email</th>
                  <th className="py-3 px-3.5">Assigned Tags</th>
                  <th className="py-3 px-3.5">Created / Imported Date</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-xs">
                {filteredContacts.map((contact) => {
                  const srcMeta = SOURCE_LABELS[contact.source] || SOURCE_LABELS.manual;
                  const checked = selectedIds.includes(contact.id);
                  const addingInlineTag = inlineTagContactId === contact.id;
                  return (
                    <tr
                      key={contact.id}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-3.5 px-3.5 align-top">
                        <input
                          type="checkbox"
                          aria-label={`Select ${contact.name}`}
                          checked={checked}
                          onChange={() => toggleRowSelection(contact.id)}
                          className="accent-violet-500 cursor-pointer mt-1"
                        />
                      </td>

                      <td className="py-3.5 px-3.5 align-top">
                        <button
                          type="button"
                          onClick={() => setActiveContactId(contact.id)}
                          className="text-left group cursor-pointer"
                        >
                          <p className="font-semibold text-slate-100 group-hover:text-violet-300 transition-colors">
                            {contact.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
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
                        </button>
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
                            <Mail className="w-3 h-3 text-violet-300 shrink-0" />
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
                                className="w-24 rounded-full bg-[#07080D] border border-violet-400/50 px-2 py-0.5 text-[11px] text-slate-100 focus:outline-none"
                              />
                              <button
                                type="submit"
                                className="p-1 rounded-full bg-violet-600 text-white cursor-pointer"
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
                            <p className="text-violet-200 flex items-center gap-1">
                              <Upload className="w-3 h-3 text-violet-400 shrink-0" />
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
                            className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/10 text-[11px] text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MessageSquare className="w-3 h-3 text-violet-300" />
                            Chat
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveContactId(contact.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/35 border border-violet-400/35 text-[11px] text-violet-100 cursor-pointer"
                          >
                            Open Profile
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
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-lg bg-[#11131D] border-l border-white/10 h-full overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-violet-300" />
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
                <Upload className="w-5 h-5 text-violet-300 mx-auto" />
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
                    className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 text-xs text-slate-100"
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
                    className="w-full rounded-xl bg-[#07080D] border border-white/15 px-3 py-2 font-mono-num text-xs text-slate-100"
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
                  className="w-full rounded-xl bg-[#07080D] border border-white/15 p-3 font-mono-num text-[11px] text-slate-100 resize-none"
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
                        <span className="font-mono-num text-[10px] text-violet-300 shrink-0">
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
                className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
              >
                Import {parsedCsvPreview.length} Contact
                {parsedCsvPreview.length === 1 ? '' : 's'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
