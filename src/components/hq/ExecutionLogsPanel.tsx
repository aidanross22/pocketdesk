'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  Search,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { EmptyState } from '@/components/ui';
import { dataService } from '@/services/dataService';
import { ExecutionLog, ExecutionLogCategory } from '@/types/pocketdesk';

const CATEGORIES: { id: ExecutionLogCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All Categories' },
  { id: 'ai_agent', label: 'AI Agents' },
  { id: 'workflow', label: 'Workflows' },
  { id: 'automation', label: 'Automations' },
  { id: 'landing_page', label: 'Landing Pages & Forms' },
  { id: 'billing', label: 'Billing & Gateways' },
  { id: 'messaging', label: 'Messaging & Social' },
  { id: 'webhook', label: 'Webhooks' },
  { id: 'system', label: 'System' },
];

function statusStyle(status: ExecutionLog['status']): {
  pill: string;
  icon: React.ComponentType<{ className?: string }>;
} {
  switch (status) {
    case 'error':
      return {
        pill: 'bg-red-500/12 border-red-500/30 text-red-300',
        icon: XCircle,
      };
    case 'warning':
      return {
        pill: 'bg-amber-500/12 border-amber-500/30 text-amber-300',
        icon: AlertTriangle,
      };
    default:
      return {
        pill: 'bg-emerald-500/12 border-emerald-500/30 text-emerald-400',
        icon: CheckCircle2,
      };
  }
}

export function ExecutionLogsPanel() {
  const { db, pushToast } = usePocketDesk();
  const [catFilter, setCatFilter] = useState<ExecutionLogCategory | 'all'>(
    'all'
  );
  const [statusFilter, setStatusFilter] = useState<
    ExecutionLog['status'] | 'all'
  >('all');
  const [tenantFilter, setTenantFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [selectedLog, setSelectedLog] = useState<ExecutionLog | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const logs = useMemo(
    () => dataService.getExecutionLogs(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.executionLogs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (catFilter !== 'all' && l.category !== catFilter) return false;
      if (statusFilter !== 'all' && l.status !== statusFilter) return false;
      if (tenantFilter !== 'all' && l.tenantId !== tenantFilter) return false;
      if (!q) return true;
      return (
        l.action.toLowerCase().includes(q) ||
        l.actor.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q)
      );
    });
  }, [catFilter, logs, search, statusFilter, tenantFilter]);

  function handleExportJson() {
    if (filtered.length === 0) return;
    const blob = new Blob([JSON.stringify(filtered, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pocketdesk-execution-logs.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: `Exported ${filtered.length} execution logs` });
  }

  return (
    <div className="os-panel p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold tracking-[-0.02em] text-slate-50 flex items-center gap-2">
            <Activity className="w-4 h-4 text-sky-400" />
            Agency Execution Logs & Telemetry
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time audit stream for Antigravity AI agent runs, workflows, forms, websites, and SaaS billing events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={handleExportJson}
              className="pd-btn-secondary px-3 py-1.5 rounded-xl text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export JSON
            </button>
          )}
          {logs.length > 0 &&
            (confirmClear ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    dataService.clearExecutionLogs();
                    setSelectedLog(null);
                    setConfirmClear(false);
                    pushToast({ title: 'Execution logs cleared' });
                  }}
                  className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="pd-btn-secondary px-2.5 py-1.5 rounded-xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="px-3 py-1.5 rounded-xl bg-red-500/12 hover:bg-red-500/20 border border-red-500/30 text-xs text-red-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            ))}
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action, actor, summary..."
            className="os-input w-full pl-8 pr-3 py-2 text-xs"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) =>
            setCatFilter(e.target.value as ExecutionLogCategory | 'all')
          }
          aria-label="Filter by category"
          className="os-input px-3 py-2 text-xs"
        >
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as ExecutionLog['status'] | 'all')
          }
          aria-label="Filter by status"
          className="os-input px-3 py-2 text-xs"
        >
          <option value="all">All Statuses</option>
          <option value="success">Success</option>
          <option value="warning">Warning</option>
          <option value="error">Error</option>
        </select>
        <select
          value={tenantFilter}
          onChange={(e) => setTenantFilter(e.target.value)}
          aria-label="Filter by workspace"
          className="os-input px-3 py-2 text-xs"
        >
          <option value="all">All Workspaces</option>
          {db.tenants.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      {/* Log Stream Table */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Terminal className="w-5 h-5" />}
          title="No Execution Logs Recorded Yet"
          description="Run an Antigravity AI agent test, execute a workflow, publish a website or social post, or connect a payment gateway to capture real-time execution traces here."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div
            className={`${
              selectedLog ? 'lg:col-span-7' : 'lg:col-span-12'
            } divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#090B10] max-h-[520px] overflow-y-auto`}
          >
            {filtered.map((log) => {
              const st = statusStyle(log.status);
              const Icon = st.icon;
              const tenantName =
                db.tenants.find((t) => t.id === log.tenantId)?.name ||
                log.tenantId;
              const isSelected = selectedLog?.id === log.id;
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => setSelectedLog(isSelected ? null : log)}
                  className={`w-full text-left px-4 py-3 flex flex-wrap items-start justify-between gap-2 transition cursor-pointer ${
                    isSelected ? 'bg-sky-500/10' : 'hover:bg-white/[0.025]'
                  }`}
                >
                  <div className="space-y-1 min-w-[200px] flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-mono-num inline-flex items-center gap-1 ${st.pill}`}
                      >
                        <Icon className="w-3 h-3" />
                        {log.status}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white/[0.05] text-[10px] font-mono-num text-slate-300 uppercase">
                        {log.category}
                      </span>
                      <span className="text-xs font-semibold text-slate-100">
                        {log.action}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{log.summary}</p>
                    <p className="text-[10px] font-mono-num text-slate-500">
                      Actor: {log.actor} · Workspace: {tenantName}
                      {log.durationMs ? ` · ${log.durationMs}ms` : ''}
                    </p>
                  </div>
                  <span className="font-mono-num text-[10px] text-slate-400 shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedLog && (
            <div className="lg:col-span-5 rounded-xl border border-sky-400/30 bg-[#090B10] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                <p className="text-xs font-bold text-sky-400">
                  Trace Details
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="space-y-1.5 text-xs">
                <p className="text-slate-200 font-semibold">
                  {selectedLog.action}
                </p>
                <p className="font-mono-num text-slate-400 text-[11px]">
                  {new Date(selectedLog.timestamp).toLocaleString()}
                </p>
                <p className="text-slate-300">{selectedLog.summary}</p>
              </div>
              <pre className="rounded-lg bg-[#06070A] border border-white/[0.08] p-3 text-[11px] font-mono-num text-emerald-400 overflow-x-auto max-h-[320px] whitespace-pre-wrap">
                {selectedLog.payloadJson ||
                  JSON.stringify(
                    {
                      id: selectedLog.id,
                      category: selectedLog.category,
                      actor: selectedLog.actor,
                      tenantId: selectedLog.tenantId,
                      status: selectedLog.status,
                      durationMs: selectedLog.durationMs || null,
                    },
                    null,
                    2
                  )}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
