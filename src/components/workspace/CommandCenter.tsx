'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  RefreshCw,
  Bell,
  CheckCircle2,
  Circle,
  Plus,
  Calendar,
  TrendingUp,
  ArrowUpRight,
  PhoneMissed,
  Clock,
  Share2,
  X,
  Copy,
  Check,
  Building2,
  DollarSign,
  Rocket,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import {
  DailyBriefingResult,
  NotificationCategory,
  TaskItem,
  Tenant,
  WorkspaceView,
} from '@/types/pocketdesk';

interface CommandCenterProps {
  tenant: Tenant;
  onNavigate: (view: WorkspaceView, targetId?: string) => void;
  onSimulateMissedCall: () => void;
  onOpenNewSubAccountDrawer: () => void;
}

export function CommandCenter({
  tenant,
  onNavigate,
  onSimulateMissedCall,
  onOpenNewSubAccountDrawer,
}: CommandCenterProps) {
  const router = useRouter();
  const { db, density, pushToast } = usePocketDesk();
  const isHQ = tenant.id === 'hq';
  const compact = density === 'compact';

  const conversations = useMemo(
    () => dataService.getConversations(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const notifications = useMemo(
    () => dataService.getNotifications(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const tasks = useMemo(
    () => dataService.getTasks(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );
  const appointments = useMemo(
    () => dataService.getAppointments(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  // Quick Start dismissal
  const [quickStartDismissed, setQuickStartDismissed] = useState(false);

  // AI Daily Briefing
  const [briefing, setBriefing] = useState<DailyBriefingResult | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(true);

  // Value Delivered Proof Summary (Client)
  const [valueProof, setValueProof] = useState<string>('');
  const [valueProofLoading, setValueProofLoading] = useState(false);
  const [showValueReportModal, setShowValueReportModal] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  // Notification Filter
  const [notifFilter, setNotifFilter] = useState<'all' | NotificationCategory>('all');

  // Task Quick-Add
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'high' | 'medium' | 'low'>(
    'medium'
  );

  async function refreshBriefing() {
    setBriefingLoading(true);
    const res = await geminiService.generateDailyBriefing({
      tenant,
      conversations,
      tasks,
      notifications,
      appointments,
    });
    setBriefing(res);
    setBriefingLoading(false);
  }

  useEffect(() => {
    let active = true;
    geminiService
      .generateDailyBriefing({
        tenant,
        conversations,
        tasks,
        notifications,
        appointments,
      })
      .then((res) => {
        if (active) {
          setBriefing(res);
          setBriefingLoading(false);
        }
      });

    if (!isHQ) {
      geminiService.generateValueProof(tenant).then((summary) => {
        if (active) {
          setValueProof(summary);
          setValueProofLoading(false);
        }
      });
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenant.id]);

  // Filtered notifications
  const visibleNotifs = useMemo(() => {
    if (notifFilter === 'all') return notifications;
    return notifications.filter((n) => n.category === notifFilter);
  }, [notifications, notifFilter]);

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  // Grouped tasks
  const groupedTasks = useMemo(() => {
    return {
      due_today: tasks.filter((t) => !t.completed && t.group === 'due_today'),
      upcoming: tasks.filter((t) => !t.completed && t.group === 'upcoming'),
      completed: tasks.filter((t) => t.completed),
    };
  }, [tasks]);

  // HQ Aggregate Stats
  const clientTenants = useMemo(
    () => db.tenants.filter((t) => t.id !== 'hq'),
    [db.tenants]
  );
  const activeMRR = useMemo(
    () =>
      clientTenants
        .filter((t) => !t.isSandbox)
        .reduce((sum, t) => sum + t.monthlyFee, 0),
    [clientTenants]
  );
  const totalRescuedAllClients = useMemo(
    () =>
      clientTenants.reduce((sum, t) => sum + t.stats.monthlyGainedRevenue, 0),
    [clientTenants]
  );
  const totalClosedCampaigns = useMemo(
    () => db.hqCampaigns.reduce((sum, c) => sum + c.clientsClosed, 0),
    [db.hqCampaigns]
  );
  const totalLeadsCampaigns = useMemo(
    () => db.hqCampaigns.reduce((sum, c) => sum + c.leads, 0),
    [db.hqCampaigns]
  );
  const closeRate =
    totalLeadsCampaigns > 0
      ? ((totalClosedCampaigns / totalLeadsCampaigns) * 100).toFixed(1)
      : '11.4';

  const todayAppointments = useMemo(() => {
    const todayStr = new Date().toDateString();
    const sameDay = appointments.filter(
      (a) => new Date(a.startsAt).toDateString() === todayStr
    );
    return sameDay.length > 0 ? sameDay : appointments.slice(0, 3);
  }, [appointments]);

  function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    dataService.addTask(tenant.id, {
      title: newTaskTitle.trim(),
      priority: newTaskPriority,
      dueTime: 'Today',
      group: 'due_today',
    });
    setNewTaskTitle('');
    pushToast({ title: 'Task added to Due Today' });
  }

  function handleToggleTask(task: TaskItem) {
    dataService.toggleTaskCompleted(task.id);
    pushToast({
      title: task.completed ? 'Task reopened' : 'Task completed',
      description: task.title,
      action: {
        label: 'Undo',
        onClick: () => dataService.toggleTaskCompleted(task.id),
      },
    });
  }

  const roiMultiple =
    tenant.monthlyFee > 0
      ? (tenant.stats.monthlyGainedRevenue / tenant.monthlyFee).toFixed(1)
      : '12.4';

  const cardPad = compact ? 'p-4' : 'p-5';

  return (
    <div className="space-y-5">
      {/* Dismissible Quick Start Progress Card */}
      <AnimatePresence>
        {!quickStartDismissed && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            className="rounded-2xl bg-gradient-to-r from-violet-950/40 via-[#11131D] to-emerald-950/25 border border-white/10 px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-violet-500/20 border border-violet-400/30 flex items-center justify-center shrink-0">
                <Rocket className="w-4 h-4 text-violet-300" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-100">
                  {isHQ
                    ? 'Founder HQ Quick Start — Launch Your Next Client in 60s'
                    : `Quick Start for ${tenant.name} — See Your First Job Rescue`}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isHQ
                    ? 'Generate a prospect Magic Link, preview Lab flags in Sandbox, or jump into any client sub-account.'
                    : 'Run a simulated missed call, review your AI response, and share your booking page.'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isHQ ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenNewSubAccountDrawer}
                    className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white transition-colors cursor-pointer"
                  >
                    + Create Sub-Account
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('feature_lab')}
                    className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                  >
                    Feature Lab
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onSimulateMissedCall}
                    className="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-xs font-medium text-red-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <PhoneMissed className="w-3.5 h-3.5" />
                    Simulate Missed Call
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('calendar')}
                    className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                  >
                    Open Booking Calendar
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setQuickStartDismissed(true)}
                aria-label="Dismiss quick start"
                className="p-1.5 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOP STRIP — AI Daily Action Overview ("What You Need To Do Today") */}
      <section className="rounded-2xl bg-[#11131D]/90 backdrop-blur-xl border border-violet-500/25 p-5 shadow-[0_18px_50px_-20px_rgba(124,58,237,0.35)]">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-violet-600/25 border border-violet-400/40 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-violet-300" />
            </span>
            <div>
              <h2 className="font-display text-base font-semibold text-slate-50">
                What You Need To Do Today
              </h2>
              <p className="text-[11px] text-slate-400">
                AI Daily Action Overview · Scanned inbox, tasks, and calendar
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={refreshBriefing}
            disabled={briefingLoading}
            className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${briefingLoading ? 'animate-spin' : ''}`}
            />
            Refresh AI Briefing
          </button>
        </div>

        {briefingLoading ? (
          <div className="space-y-3">
            <div className="h-4 w-3/4 rounded-lg skeleton-shimmer" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 rounded-xl skeleton-shimmer" />
              ))}
            </div>
          </div>
        ) : (
          briefing && (
            <>
              <p className="text-sm text-slate-300 leading-relaxed max-w-4xl">
                {briefing.summary}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
                {briefing.actions.map((act) => (
                  <div
                    key={act.id}
                    className="rounded-xl bg-white/[0.03] border border-white/10 p-3.5 flex flex-col justify-between gap-3 hover:border-violet-400/35 transition-colors"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className={`text-[10px] font-mono-num uppercase px-2 py-0.5 rounded-full border ${
                            act.urgency === 'high'
                              ? 'bg-red-500/15 border-red-500/30 text-red-300'
                              : act.urgency === 'medium'
                              ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                              : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          }`}
                        >
                          {act.urgency} priority
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-100">
                        {act.title}
                      </p>
                      <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                        {act.detail}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (act.ctaLabel === 'Enter Account' && isHQ) {
                          router.push('/app/apex-mobile-detailing');
                        } else {
                          onNavigate(act.targetView, act.targetId);
                        }
                      }}
                      className="self-start px-3 py-1.5 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-xs font-medium text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      {act.ctaLabel}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )
        )}
      </section>

      {/* 3-COLUMN BENTO COMMAND CENTER */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (4 cols): Live Notifications Center */}
        <section
          className={`xl:col-span-4 rounded-2xl bg-[#11131D]/90 backdrop-blur-xl border border-white/10 ${cardPad}`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-violet-400" />
              <h3 className="font-display text-sm font-semibold text-slate-100">
                Live Notifications
              </h3>
              {unreadNotifCount > 0 && (
                <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded-full bg-violet-600 text-white">
                  {unreadNotifCount}
                </span>
              )}
            </div>
            {unreadNotifCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  dataService.markAllNotificationsRead(tenant.id);
                  pushToast({ title: 'All notifications marked read' });
                }}
                className="text-[11px] text-violet-300 hover:text-violet-200 transition-colors cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'reply', label: 'Replies' },
                { id: 'booking', label: 'Bookings' },
                { id: 'alert', label: 'Alerts' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setNotifFilter(pill.id)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                  notifFilter === pill.id
                    ? 'bg-violet-600/30 border-violet-400/50 text-white'
                    : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
            {visibleNotifs.length === 0 ? (
              <div className="rounded-xl bg-white/[0.02] border border-dashed border-white/10 p-5 text-center">
                <p className="text-xs text-slate-400">
                  No alerts in this filter yet.
                </p>
                <button
                  type="button"
                  onClick={onSimulateMissedCall}
                  className="mt-2.5 px-3 py-1.5 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-xs font-medium text-white cursor-pointer"
                >
                  Trigger Test Alert
                </button>
              </div>
            ) : (
              visibleNotifs.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    dataService.markNotificationRead(n.id);
                    if (n.targetView) {
                      onNavigate(n.targetView, n.targetId);
                    }
                  }}
                  className={`w-full text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                    n.read
                      ? 'bg-white/[0.02] border-white/5 hover:border-white/15'
                      : 'bg-violet-500/[0.08] border-violet-500/30 hover:border-violet-400/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {!n.read && (
                        <span className="w-2 h-2 rounded-full bg-violet-400 shrink-0" />
                      )}
                      <p className="text-xs font-semibold text-slate-100 truncate">
                        {n.title}
                      </p>
                    </div>
                    <span className="font-mono-num text-[10px] text-slate-500 shrink-0">
                      {new Date(n.timestamp).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                    {n.body}
                  </p>
                </button>
              ))
            )}
          </div>
        </section>

        {/* CENTER COLUMN (4 cols): Actionable Tasks Manager */}
        <section
          className={`xl:col-span-4 rounded-2xl bg-[#11131D]/90 backdrop-blur-xl border border-white/10 ${cardPad}`}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="font-display text-sm font-semibold text-slate-100">
              Actionable Tasks
            </h3>
            <span className="font-mono-num text-[11px] text-slate-400">
              {groupedTasks.due_today.length} due today
            </span>
          </div>

          <form onSubmit={handleAddTask} className="flex gap-2 mb-4">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add follow-up or job prep task..."
              aria-label="New task title"
              className="flex-1 bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400/50"
            />
            <select
              value={newTaskPriority}
              onChange={(e) =>
                setNewTaskPriority(e.target.value as 'high' | 'medium' | 'low')
              }
              aria-label="Task priority"
              className="bg-[#07080D] border border-white/10 rounded-xl px-2 py-2 text-[11px] text-slate-300 focus:outline-none"
            >
              <option value="high">High</option>
              <option value="medium">Med</option>
              <option value="low">Low</option>
            </select>
            <button
              type="submit"
              aria-label="Add task"
              className="px-3 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>

          <div className="space-y-4 max-h-[415px] overflow-y-auto pr-1">
            {(
              [
                { key: 'due_today', label: 'Due Today', list: groupedTasks.due_today },
                { key: 'upcoming', label: 'Upcoming', list: groupedTasks.upcoming },
                { key: 'completed', label: 'Completed', list: groupedTasks.completed },
              ] as const
            ).map((grp) => (
              <div key={grp.key}>
                <p className="text-[10px] font-mono-num uppercase tracking-wider text-slate-500 mb-2">
                  {grp.label} ({grp.list.length})
                </p>
                <div className="space-y-2">
                  {grp.list.length === 0 ? (
                    <p className="text-[11px] text-slate-600 italic">
                      Nothing in {grp.label.toLowerCase()}.
                    </p>
                  ) : (
                    grp.list.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-xl bg-white/[0.02] border border-white/10 px-3 py-2.5 flex items-start gap-2.5 hover:border-white/20 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleTask(t)}
                          aria-label={t.completed ? 'Reopen task' : 'Complete task'}
                          className="mt-0.5 text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
                        >
                          {t.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Circle className="w-4 h-4" />
                          )}
                        </button>
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-xs font-medium ${
                              t.completed
                                ? 'line-through text-slate-500'
                                : 'text-slate-100'
                            }`}
                          >
                            {t.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <span className="font-mono-num text-[10px] text-slate-400 flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              {t.dueTime}
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-full border ${
                                t.priority === 'high'
                                  ? 'bg-red-500/10 border-red-500/30 text-red-300'
                                  : t.priority === 'medium'
                                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                                  : 'bg-white/5 border-white/10 text-slate-400'
                              }`}
                            >
                              {t.priority}
                            </span>
                            {t.conversationId && (
                              <button
                                type="button"
                                onClick={() =>
                                  onNavigate('inbox', t.conversationId)
                                }
                                className="text-[10px] text-violet-300 hover:underline cursor-pointer"
                              >
                                {t.contactName || 'Open chat'} →
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* RIGHT COLUMN (4 cols): HQ Metrics OR Client AI Value Showcase */}
        <section
          className={`xl:col-span-4 rounded-2xl bg-[#11131D]/90 backdrop-blur-xl border border-white/10 ${cardPad} space-y-4`}
        >
          {isHQ ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Founder Performance & Client Health
                </h3>
                <span className="text-[11px] font-mono-num text-emerald-400 shrink-0 whitespace-nowrap">
                  Live Rollup
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <p className="text-[10px] font-mono-num uppercase text-slate-400">
                    Active MRR
                  </p>
                  <p className="font-mono-num text-xl font-bold text-emerald-400 mt-1">
                    ${activeMRR.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <p className="text-[10px] font-mono-num uppercase text-slate-400">
                    Revenue Rescued
                  </p>
                  <p className="font-mono-num text-xl font-bold text-slate-50 mt-1">
                    ${totalRescuedAllClients.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <p className="text-[10px] font-mono-num uppercase text-slate-400">
                    Active Sub-Accounts
                  </p>
                  <p className="font-mono-num text-lg font-bold text-slate-100 mt-1">
                    {clientTenants.length}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <p className="text-[10px] font-mono-num uppercase text-slate-400">
                    Outreach Close Rate
                  </p>
                  <p className="font-mono-num text-lg font-bold text-violet-300 mt-1">
                    {closeRate}%
                  </p>
                </div>
              </div>

              {/* Client Health Table */}
              <div>
                <p className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400 mb-2">
                  Client Health & ROI
                </p>
                <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                  {clientTenants.map((client) => {
                    const mult =
                      client.monthlyFee > 0
                        ? (
                            client.stats.monthlyGainedRevenue / client.monthlyFee
                          ).toFixed(1)
                        : 'Lab';
                    return (
                      <div
                        key={client.id}
                        className="rounded-xl bg-white/[0.02] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                            <p className="text-xs font-semibold text-slate-100 truncate">
                              {client.name}
                            </p>
                          </div>
                          <p className="font-mono-num text-[11px] text-slate-400 mt-0.5">
                            Rescued ${client.stats.monthlyGainedRevenue.toLocaleString()} ·{' '}
                            <span className="text-emerald-400">
                              {mult === 'Lab' ? 'Sandbox' : `${mult}x ROI`}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => router.push(`/app/${client.slug}`)}
                          className="px-2.5 py-1.5 rounded-lg bg-violet-600/75 hover:bg-violet-500 text-[11px] font-medium text-white shrink-0 cursor-pointer transition-colors"
                        >
                          Enter Account
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Today's Demos */}
              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400">
                    Today’s Demos
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('calendar')}
                    className="text-[11px] text-violet-300 hover:underline cursor-pointer"
                  >
                    Calendar →
                  </button>
                </div>
                {todayAppointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="rounded-xl bg-emerald-500/5 border border-emerald-500/20 px-3 py-2 flex items-center justify-between gap-2 mb-1.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-100 truncate">
                        {apt.customerName}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {apt.serviceName}
                      </p>
                    </div>
                    <span className="font-mono-num text-[11px] text-emerald-300 shrink-0">
                      {new Date(apt.startsAt).toLocaleTimeString([], {
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                  <h3 className="font-display text-sm font-semibold text-slate-100">
                    AI Value & Gained Revenue
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowValueReportModal(true)}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-medium text-emerald-300 inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Share2 className="w-3 h-3" />
                  Value Report
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3">
                  <p className="text-[10px] font-mono-num uppercase text-emerald-300">
                    Gained Revenue
                  </p>
                  <p className="font-mono-num text-xl font-bold text-emerald-400 mt-1">
                    ${tenant.stats.monthlyGainedRevenue.toLocaleString()}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <p className="text-[10px] font-mono-num uppercase text-slate-400">
                    Net ROI Multiple
                  </p>
                  <p className="font-mono-num text-xl font-bold text-slate-50 mt-1">
                    {roiMultiple}x
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <p className="text-[10px] font-mono-num uppercase text-slate-400">
                    Missed Calls Caught
                  </p>
                  <p className="font-mono-num text-lg font-bold text-slate-100 mt-1">
                    {tenant.stats.missedCallsCaught}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <p className="text-[10px] font-mono-num uppercase text-slate-400">
                    Avg. Response
                  </p>
                  <p className="font-mono-num text-lg font-bold text-violet-300 mt-1">
                    {tenant.stats.avgResponseSeconds}s
                  </p>
                </div>
              </div>

              {/* Revenue vs Subscription Bar */}
              <div className="rounded-xl bg-[#07080D]/80 border border-white/10 p-3 space-y-2">
                <div className="flex justify-between text-[11px] text-slate-400">
                  <span>Gained Revenue vs. Plan Cost</span>
                  <span className="font-mono-num text-emerald-400">
                    +${(tenant.stats.monthlyGainedRevenue - tenant.monthlyFee).toLocaleString()} net
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[10px] font-mono-num">
                    <span className="w-16 text-slate-400">Gained</span>
                    <div className="flex-1 h-2.5 rounded-full bg-white/5 overflow-hidden">
                      <div className="h-full bg-emerald-400 rounded-full w-full" />
                    </div>
                    <span className="text-emerald-300">
                      ${tenant.stats.monthlyGainedRevenue.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-mono-num">
                    <span className="w-16 text-slate-400">Plan Fee</span>
                    <div className="flex-1 h-2.5 rounded-full bg-white/5 overflow-hidden">
                      <div
                        className="h-full bg-violet-400 rounded-full"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.max(
                              6,
                              Math.round(
                                (tenant.monthlyFee /
                                  Math.max(1, tenant.stats.monthlyGainedRevenue)) *
                                  100
                              )
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    <span className="text-slate-300">${tenant.monthlyFee}</span>
                  </div>
                </div>
              </div>

              {/* Gemini Value Proof Summary */}
              <div className="rounded-xl bg-violet-500/[0.07] border border-violet-500/25 p-3">
                <p className="text-[10px] font-mono-num uppercase tracking-wider text-violet-300 mb-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  Value Delivered Summary
                </p>
                {valueProofLoading ? (
                  <div className="h-10 rounded-lg skeleton-shimmer" />
                ) : (
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {valueProof}
                  </p>
                )}
              </div>

              {/* Today's Booked Jobs */}
              <div className="pt-2 border-t border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[11px] font-mono-num uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                    Today’s Booked Jobs
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('calendar')}
                    className="text-[11px] text-violet-300 hover:underline cursor-pointer"
                  >
                    View all →
                  </button>
                </div>
                {todayAppointments.length === 0 ? (
                  <p className="text-xs text-slate-500">No jobs on the board today.</p>
                ) : (
                  todayAppointments.map((apt) => (
                    <div
                      key={apt.id}
                      className="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2 flex items-center justify-between gap-2 mb-1.5"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-100 truncate">
                          {apt.customerName}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {apt.serviceName} ·{' '}
                          <span className="font-mono-num text-emerald-400">
                            ${apt.price}
                          </span>
                        </p>
                      </div>
                      <span className="font-mono-num text-[11px] text-slate-300 shrink-0">
                        {new Date(apt.startsAt).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Shareable Value Report Modal */}
      <AnimatePresence>
        {showValueReportModal && (
          <div className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-lg rounded-3xl bg-[#11131D] border border-white/15 p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-emerald-400" />
                  <h3 className="font-display text-lg font-bold text-white">
                    Shareable Monthly Value Report
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowValueReportModal(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="rounded-2xl bg-[#07080D] border border-white/10 p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div>
                    <p className="text-xs text-slate-400">Business</p>
                    <p className="font-display font-bold text-slate-100">
                      {tenant.name}
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 font-mono-num text-xs font-bold text-emerald-300">
                    {roiMultiple}x Net ROI
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-xl bg-white/[0.03] p-3">
                    <p className="font-mono-num text-lg font-bold text-emerald-400">
                      ${tenant.stats.monthlyGainedRevenue.toLocaleString()}
                    </p>
                    <p className="text-[10px] text-slate-400">Gained Revenue</p>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] p-3">
                    <p className="font-mono-num text-lg font-bold text-slate-100">
                      {tenant.stats.missedCallsCaught}
                    </p>
                    <p className="text-[10px] text-slate-400">Missed Calls Caught</p>
                  </div>
                  <div className="rounded-xl bg-white/[0.03] p-3">
                    <p className="font-mono-num text-lg font-bold text-violet-300">
                      {tenant.stats.avgResponseSeconds}s
                    </p>
                    <p className="text-[10px] text-slate-400">Avg. Reply</p>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{valueProof}</p>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const text = `${tenant.name} — Pocket Desk Monthly Value Report\nGained Revenue: $${tenant.stats.monthlyGainedRevenue.toLocaleString()} (${roiMultiple}x ROI)\nMissed Calls Caught: ${tenant.stats.missedCallsCaught}\nAvg Response: ${tenant.stats.avgResponseSeconds}s\n\n${valueProof}`;
                    navigator.clipboard?.writeText(text);
                    setCopiedReport(true);
                    pushToast({ title: 'Value Report copied to clipboard' });
                    window.setTimeout(() => setCopiedReport(false), 1800);
                  }}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedReport ? (
                    <Check className="w-4 h-4 text-emerald-300" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  {copiedReport ? 'Copied!' : 'Copy Shareable Summary'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
