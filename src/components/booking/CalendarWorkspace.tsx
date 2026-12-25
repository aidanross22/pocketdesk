'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar as CalendarIcon,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudRain,
  Copy,
  ExternalLink,
  Phone,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { buildPortalUrl, buildSiteUrl } from '@/lib/domains';
import {
  pullTwoWayGoogleCalendar,
  pushCalendarDelete,
  pushCalendarUpdate,
} from '@/lib/calendarSync';
import { PublicBookingFlow } from '@/components/booking/PublicBookingFlow';
import {
  Appointment,
  GoogleCalendarBusyWindow,
  Tenant,
  WorkspaceView,
} from '@/types/pocketdesk';
import {
  BUSY_STRIPE_BG,
  CalendarViewMode,
  HOUR_HEIGHT,
  addDaysLocal,
  buildSchedulerInsight,
  computeWeeklyAvailableMinutes,
  detectScheduleConflicts,
  formatHourLabel,
  formatHourShort,
  formatMinutesAsTime,
  getAppointmentDurationMins,
  isAppointmentPrepReady,
  layoutOverlappingDayEvents,
  parseQuickScheduleIntent,
  readCalendarViewMode,
  startOfWeekSun,
  statusDotClass,
  statusPillClasses,
  subscribeViewStore,
  toDateKey,
  writeCalendarViewMode,
} from './calendar/calendarUtils';
import { CalendarSummaryCards } from './calendar/CalendarSummaryCards';
import { TaskIntelligenceRail } from './calendar/TaskIntelligenceRail';
import { AppointmentInspectorCard } from './calendar/AppointmentInspectorCard';
import {
  CreateEventTaskModal,
  CreateModalInitialValues,
} from './calendar/CreateEventTaskModal';
import { AgendaView } from './calendar/AgendaView';

export type { CalendarViewMode };

interface CalendarWorkspaceProps {
  tenant: Tenant;
  onOpenAvailabilityDrawer: () => void;
  onNavigate?: (view: WorkspaceView, targetId?: string) => void;
}

export function CalendarWorkspace({
  tenant,
  onOpenAvailabilityDrawer,
  onNavigate,
}: CalendarWorkspaceProps) {
  const { db, hydrated, pushToast } = usePocketDesk();
  const isHQ = tenant.id === 'hq';
  const bookingSlug = isHQ ? 'pocket-desk' : tenant.slug;

  const viewMode = useSyncExternalStore(
    subscribeViewStore,
    () => readCalendarViewMode(tenant.id),
    () => 'week' as CalendarViewMode
  );

  const setViewMode = (mode: CalendarViewMode) => {
    writeCalendarViewMode(tenant.id, mode);
  };

  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [statusFilter, setStatusFilter] = useState<
    'all' | Appointment['status']
  >('all');
  const [fullDayHours, setFullDayHours] = useState(false);
  const [rainoutOpen, setRainoutOpen] = useState(false);
  const [rainoutDate, setRainoutDate] = useState(() =>
    new Date().toISOString().split('T')[0]
  );
  const [rainoutExcludedIds, setRainoutExcludedIds] = useState<Set<string>>(
    () => new Set()
  );
  const [aiSuggestionsEnabled, setAiSuggestionsEnabled] = useState(true);
  const [dismissedInsightIds, setDismissedInsightIds] = useState<Set<string>>(
    () => new Set()
  );
  const [aiPrompt, setAiPrompt] = useState('');
  const aiInputRef = useRef<HTMLInputElement | null>(null);

  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });
  const [nowTimestamp, setNowTimestamp] = useState<number>(() => Date.now());

  // Update live current-time line every 60s
  useEffect(() => {
    const id = window.setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
      setNowTimestamp(d.getTime());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Keyboard shortcut Ctrl+K / Cmd+K to focus Ask AI input
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        aiInputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Overlays & selection state
  const [selectedAptId, setSelectedAptId] = useState<string | null>(null);
  const [drawerAptId, setDrawerAptId] = useState<string | null>(null);
  const [morePopoverDateKey, setMorePopoverDateKey] = useState<string | null>(
    null
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Unified Create Event/Task modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createModalInitial, setCreateModalInitial] =
    useState<CreateModalInitialValues>({
      tab: 'booking',
      dateStr: toDateKey(new Date()),
      hour: 10,
    });

  // Real dataService queries (scoped by tenant.id)
  const appointments = useMemo(
    () => dataService.getAppointments(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  const tasks = useMemo(
    () => dataService.getTasks(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.tasks, tenant.id]
  );

  const workflows = useMemo(
    () => dataService.getWorkflows(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.workflows, tenant.id]
  );

  const filteredAppointments = useMemo(() => {
    if (statusFilter === 'all') return appointments;
    return appointments.filter((a) => a.status === statusFilter);
  }, [appointments, statusFilter]);

  const rule = useMemo(
    () => dataService.getAvailabilityRule(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  const integration = useMemo(
    () => dataService.getWorkspaceIntegration(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.workspaceIntegrations, tenant.id]
  );

  const conversations = useMemo(
    () => dataService.getConversations(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.conversations, tenant.id]
  );

  const gcalSyncActive =
    integration.googleCalendar.connected &&
    integration.googleCalendar.twoWaySync;

  const [syncingGcal, setSyncingGcal] = useState(false);
  const [gcalNeedsReconnect, setGcalNeedsReconnect] = useState(false);

  const handleSyncGoogleCalendarNow = useCallback(
    async (silent = false) => {
      if (!gcalSyncActive || syncingGcal) return;
      setSyncingGcal(true);
      try {
        const res = await pullTwoWayGoogleCalendar(
          tenant.id,
          integration.googleCalendar.selectedCalendarId
        );
        if (!res.ok) {
          if (res.needsReconnect) setGcalNeedsReconnect(true);
          if (!silent) {
            pushToast({
              tone: 'warning',
              title: res.needsReconnect
                ? 'Google Calendar Reconnect Needed'
                : 'Calendar Sync Failed',
              description: res.error,
            });
          }
          return;
        }
        setGcalNeedsReconnect(false);
        if (!silent) {
          const totalChanges = res.imported + res.updated + res.cancelled;
          pushToast({
            title:
              totalChanges > 0
                ? `2-Way Sync Complete (${totalChanges} updated)`
                : 'Google Calendar is up to date',
            description: `Imported ${res.imported}, updated ${res.updated}, cancelled ${res.cancelled} · ${res.busyCount} extra busy block(s).`,
          });
        }
      } finally {
        setSyncingGcal(false);
      }
    },
    [
      gcalSyncActive,
      integration.googleCalendar.selectedCalendarId,
      pushToast,
      syncingGcal,
      tenant.id,
    ]
  );

  // Automatic 2-way pull on mount and every 2 minutes while Calendar is open
  const autoSyncInitRef = useRef(false);
  useEffect(() => {
    if (!gcalSyncActive) {
      autoSyncInitRef.current = false;
      return;
    }
    if (!autoSyncInitRef.current) {
      autoSyncInitRef.current = true;
      void handleSyncGoogleCalendarNow(true);
    }
    const timer = window.setInterval(() => {
      void handleSyncGoogleCalendarNow(true);
    }, 120_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gcalSyncActive, tenant.id]);

  const busyWindows: GoogleCalendarBusyWindow[] = useMemo(() => {
    if (!gcalSyncActive) return [];
    return integration.googleCalendar.busyWindows || [];
  }, [gcalSyncActive, integration.googleCalendar.busyWindows]);

  const appointmentsByDateKey = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const apt of filteredAppointments) {
      const key = toDateKey(new Date(apt.startsAt));
      const arr = map.get(key) || [];
      arr.push(apt);
      map.set(key, arr);
    }
    return map;
  }, [filteredAppointments]);

  const allAppointmentsByDateKey = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const apt of appointments) {
      const key = toDateKey(new Date(apt.startsAt));
      const arr = map.get(key) || [];
      arr.push(apt);
      map.set(key, arr);
    }
    return map;
  }, [appointments]);

  const busyByDateKey = useMemo(() => {
    const map = new Map<string, GoogleCalendarBusyWindow[]>();
    for (const w of busyWindows) {
      const key = toDateKey(new Date(w.start));
      const arr = map.get(key) || [];
      arr.push(w);
      map.set(key, arr);
    }
    return map;
  }, [busyWindows]);

  const todayKey = toDateKey(new Date());
  const cursorDateKey = toDateKey(cursorDate);
  const gridStartHour = fullDayHours ? 0 : 7;
  const gridEndHour = fullDayHours ? 23 : 20;
  const hourList = useMemo(
    () =>
      Array.from(
        { length: gridEndHour - gridStartHour + 1 },
        (_, idx) => gridStartHour + idx
      ),
    [gridEndHour, gridStartHour]
  );

  const weekDays = useMemo(() => {
    const start = startOfWeekSun(cursorDate);
    return Array.from({ length: 7 }, (_, i) => addDaysLocal(start, i));
  }, [cursorDate]);

  const monthCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const firstOfMonth = new Date(year, month, 1, 12, 0, 0, 0);
    const startOffset = firstOfMonth.getDay();
    const gridStart = addDaysLocal(firstOfMonth, -startOffset);
    return Array.from({ length: 42 }, (_, idx) => {
      const d = addDaysLocal(gridStart, idx);
      return {
        date: d,
        dateKey: toDateKey(d),
        inCurrentMonth: d.getMonth() === month,
      };
    });
  }, [cursorDate]);

  // Real-data summary & intelligence computations
  const todayAppointments = useMemo(
    () => allAppointmentsByDateKey.get(todayKey) || [],
    [allAppointmentsByDateKey, todayKey]
  );

  const todayBusyWindows = useMemo(
    () => busyByDateKey.get(todayKey) || [],
    [busyByDateKey, todayKey]
  );

  const todayConflicts = useMemo(
    () =>
      detectScheduleConflicts(
        todayAppointments,
        todayBusyWindows,
        rule.bufferMins
      ),
    [todayAppointments, todayBusyWindows, rule.bufferMins]
  );

  const allConflicts = useMemo(
    () =>
      detectScheduleConflicts(appointments, busyWindows, rule.bufferMins),
    [appointments, busyWindows, rule.bufferMins]
  );

  const upcomingAppointments = useMemo(() => {
    const nowMs = nowTimestamp - 3600_000;
    return appointments.filter(
      (a) =>
        a.status !== 'cancelled' &&
        a.status !== 'completed' &&
        a.status !== 'no_show' &&
        new Date(a.endsAt).getTime() >= nowMs
    );
  }, [appointments, nowTimestamp]);

  const weekBookedMins = useMemo(() => {
    const weekKeys = new Set(weekDays.map((d) => toDateKey(d)));
    return appointments
      .filter(
        (a) =>
          a.status !== 'cancelled' &&
          a.status !== 'no_show' &&
          weekKeys.has(toDateKey(new Date(a.startsAt)))
      )
      .reduce((sum, a) => sum + getAppointmentDurationMins(a), 0);
  }, [appointments, weekDays]);

  const weekAvailableMins = useMemo(
    () => computeWeeklyAvailableMinutes(rule),
    [rule]
  );

  const schedulerInsight = useMemo(() => {
    if (!aiSuggestionsEnabled) return null;
    return buildSchedulerInsight(
      appointments,
      busyWindows,
      rule.bufferMins,
      (dateStr, durationMins) =>
        dataService.getAvailableSlotsForDate(tenant.id, dateStr, durationMins),
      dismissedInsightIds
    );
  }, [
    aiSuggestionsEnabled,
    appointments,
    busyWindows,
    rule.bufferMins,
    tenant.id,
    dismissedInsightIds,
  ]);

  const activeAutomationsCount = useMemo(
    () => tenant.automations.filter((a) => a.enabled).length,
    [tenant.automations]
  );

  const rangeLabel = useMemo(() => {
    if (viewMode === 'month') {
      return cursorDate.toLocaleDateString([], {
        month: 'long',
        year: 'numeric',
      });
    }
    if (viewMode === 'week') {
      const first = weekDays[0];
      const last = weekDays[6];
      const sameMonth = first.getMonth() === last.getMonth();
      const firstPart = first.toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
      });
      if (sameMonth) {
        return `${firstPart} – ${last.getDate()}, ${last.getFullYear()}`;
      }
      const lastPart = last.toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
      });
      return `${firstPart} – ${lastPart}, ${last.getFullYear()}`;
    }
    if (viewMode === 'agenda') {
      return `Agenda from ${cursorDate.toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })}`;
    }
    return cursorDate.toLocaleDateString([], {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, [cursorDate, viewMode, weekDays]);

  const dayAppointments = useMemo(
    () => appointmentsByDateKey.get(cursorDateKey) || [],
    [appointmentsByDateKey, cursorDateKey]
  );

  const selectedDayAppointment = useMemo(() => {
    if (selectedAptId) {
      const found = appointments.find((a) => a.id === selectedAptId);
      if (found) return found;
    }
    return dayAppointments[0] || null;
  }, [appointments, dayAppointments, selectedAptId]);

  const drawerAppointment = useMemo(
    () =>
      drawerAptId
        ? appointments.find((a) => a.id === drawerAptId) || null
        : null,
    [appointments, drawerAptId]
  );

  const morePopoverAppointments = useMemo(() => {
    if (!morePopoverDateKey) return [];
    return appointmentsByDateKey.get(morePopoverDateKey) || [];
  }, [appointmentsByDateKey, morePopoverDateKey]);

  const viewTitleLabel =
    viewMode === 'week'
      ? 'WEEK VIEW'
      : viewMode === 'day'
      ? 'DAY VIEW'
      : viewMode === 'month'
      ? 'MONTH VIEW'
      : 'AGENDA VIEW';

  function navigatePeriod(dir: -1 | 1) {
    setCursorDate((prev) => {
      if (viewMode === 'month') {
        return new Date(
          prev.getFullYear(),
          prev.getMonth() + dir,
          1,
          12,
          0,
          0,
          0
        );
      }
      if (viewMode === 'week' || viewMode === 'agenda') {
        return addDaysLocal(prev, dir * 7);
      }
      return addDaysLocal(prev, dir);
    });
  }

  function openNewBookingModal(dateStr: string, hour = 10) {
    setCreateModalInitial({
      tab: 'booking',
      dateStr,
      hour,
      serviceId: tenant.services[0]?.id || '',
    });
    setCreateModalOpen(true);
  }

  function openNewTaskModal() {
    setCreateModalInitial({
      tab: 'task',
      dateStr: cursorDateKey,
      hour: 15,
    });
    setCreateModalOpen(true);
  }

  function handleAskAiSubmit(e: React.FormEvent) {
    e.preventDefault();
    const query = aiPrompt.trim();
    if (!query) {
      openNewBookingModal(cursorDateKey, 10);
      return;
    }
    const parsed = parseQuickScheduleIntent(
      query,
      tenant.services,
      conversations,
      cursorDateKey
    );
    setCreateModalInitial({
      tab: parsed.kind,
      dateStr: parsed.dateStr,
      hour: parsed.hour,
      serviceId: parsed.serviceId,
      conversationId: parsed.conversationId,
      contactName: parsed.contactName,
      contactPhone: parsed.contactPhone,
      contactEmail: parsed.contactEmail,
      notes: parsed.notes,
      taskTitle: parsed.taskTitle,
      taskPriority: parsed.taskPriority,
    });
    setCreateModalOpen(true);
    setAiPrompt('');
  }

  function handleAcceptSchedulerInsight() {
    if (!schedulerInsight) return;
    const { appointment, suggestedStartsAt, suggestedEndsAt, suggestedLabel } =
      schedulerInsight;
    const res = dataService.rescheduleAppointment(
      tenant.id,
      appointment.id,
      suggestedStartsAt,
      suggestedEndsAt
    );
    if (!res.ok) {
      pushToast({
        tone: 'warning',
        title: 'Unable to apply reschedule',
        description: res.error,
      });
      return;
    }
    if (gcalSyncActive && appointment.googleEventId) {
      void pushCalendarUpdate(
        tenant.id,
        {
          ...appointment,
          startsAt: suggestedStartsAt,
          endsAt: suggestedEndsAt,
        },
        integration.googleCalendar.selectedCalendarId
      );
    }
    pushToast({
      title: `Rescheduled ${appointment.customerName}`,
      description: `Moved to ${suggestedLabel}. Calendar, Google & chat synced.`,
      action: {
        label: 'Undo',
        onClick: () => {
          dataService.rescheduleAppointment(
            tenant.id,
            appointment.id,
            res.previousStartsAt,
            res.previousEndsAt
          );
          if (gcalSyncActive && appointment.googleEventId) {
            void pushCalendarUpdate(
              tenant.id,
              {
                ...appointment,
                startsAt: res.previousStartsAt,
                endsAt: res.previousEndsAt,
              },
              integration.googleCalendar.selectedCalendarId
            );
          }
          pushToast({ title: 'Restored original time slot' });
        },
      },
    });
  }

  function handleDeclineSchedulerInsight() {
    if (!schedulerInsight) return;
    setDismissedInsightIds((prev) => {
      const next = new Set(prev);
      next.add(schedulerInsight.id);
      return next;
    });
    pushToast({ title: 'Scheduler suggestion dismissed' });
  }

  function handleChangeAppointmentStatus(
    apt: Appointment,
    nextStatus: Appointment['status']
  ) {
    const prevStatus = apt.status;
    if (prevStatus === nextStatus) return;
    dataService.updateAppointmentStatus(apt.id, nextStatus);
    if (gcalSyncActive && apt.googleEventId && nextStatus === 'cancelled') {
      void pushCalendarDelete(
        tenant.id,
        apt.googleEventId,
        integration.googleCalendar.selectedCalendarId
      );
    }
    pushToast({
      title: `Marked ${nextStatus.replace('_', ' ')}`,
      description: `${apt.customerName} — ${apt.serviceName}`,
      action: {
        label: 'Undo',
        onClick: () => {
          dataService.updateAppointmentStatus(apt.id, prevStatus);
        },
      },
    });
  }

  const weekHasToday = useMemo(
    () => hydrated && weekDays.some((d) => toDateKey(d) === todayKey),
    [hydrated, weekDays, todayKey]
  );

  const totalWeekGridHeight = hourList.length * HOUR_HEIGHT;
  const nowTopPx = ((nowMinutes - gridStartHour * 60) / 60) * HOUR_HEIGHT;
  const showNowLineInGrid =
    hydrated && nowTopPx >= 0 && nowTopPx <= totalWeekGridHeight;

  return (
    <div className="space-y-4">
      {/* ================= 1. TOP HEADER & AI COMMAND BAR ================= */}
      <div className="os-panel p-3.5 sm:p-4 space-y-3">
        {/* Top Row: Breadcrumb + Create Event/Task CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-mono-num uppercase tracking-wider min-w-0">
            <span className="text-slate-500">Workspace</span>
            <span className="text-slate-600">/</span>
            <span className="text-slate-100 font-semibold truncate">
              Calendar &amp; Tasks
            </span>
          </div>

          <button
            type="button"
            onClick={() => openNewBookingModal(cursorDateKey, 10)}
            className="px-3.5 py-2 rounded-xl os-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Event/Task
          </button>
        </div>

        {/* Second Row: Ask AI to Schedule Bar + Live Status Pills */}
        <div className="flex flex-col xl:flex-row xl:items-center gap-2.5">
          <form
            onSubmit={handleAskAiSubmit}
            className="flex-1 flex items-center gap-2 rounded-xl bg-[#090B12]/90 border border-white/[0.09] shadow-[inset_0_2px_4px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.04)] focus-within:border-sky-400/65 focus-within:ring-4 focus-within:ring-sky-500/15 focus-within:shadow-[0_0_24px_-6px_rgba(56,189,248,0.45)] px-3 py-2 transition-all"
          >
            <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
            <input
              ref={aiInputRef}
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder={
                isHQ
                  ? 'Ask AI to schedule a walkthrough, book tomorrow 2pm, or add a follow-up task...'
                  : 'Ask AI to schedule a job tomorrow 2pm, book a service, or add a task...'
              }
              className="flex-1 bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none min-w-0"
            />
            <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-white/[0.06] border border-white/10 font-mono-num text-[10px] text-slate-400 shrink-0">
              Ctrl + K
            </span>
            <button
              type="submit"
              aria-label="Run AI schedule command"
              className="p-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/25 text-sky-200 cursor-pointer transition-colors shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </form>

          {/* Status Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Scheduler Health Pill */}
            <div
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-mono-num inline-flex items-center gap-1.5 ${
                allConflicts.conflictCount === 0
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  allConflicts.conflictCount === 0
                    ? 'bg-emerald-400'
                    : 'bg-amber-400'
                }`}
              />
              <span>
                SCHEDULER:{' '}
                <strong>
                  {allConflicts.conflictCount === 0
                    ? 'OPTIMAL'
                    : `${allConflicts.conflictCount} CONFLICT${
                        allConflicts.conflictCount === 1 ? '' : 'S'
                      }`}
                </strong>
              </span>
            </div>

            {/* Google Calendar Sync Pill */}
            <button
              type="button"
              onClick={() => onNavigate?.('settings')}
              title={
                integration.googleCalendar.connected
                  ? gcalNeedsReconnect
                    ? 'Google Calendar session expired — click to reconnect in Settings'
                    : `2-way synced with ${integration.googleCalendar.connectedEmail || 'Google Calendar'}`
                  : 'Connect Google Calendar for 2-way sync'
              }
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-mono-num inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                integration.googleCalendar.connected && !gcalNeedsReconnect
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20'
                  : 'bg-amber-500/10 border-amber-500/35 text-amber-200 hover:bg-amber-500/20'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  integration.googleCalendar.connected && !gcalNeedsReconnect
                    ? 'bg-emerald-400'
                    : 'bg-amber-400'
                }`}
              />
              <span className="truncate max-w-[175px]">
                {integration.googleCalendar.connected
                  ? gcalNeedsReconnect
                    ? 'GCAL: RECONNECT'
                    : gcalSyncActive
                    ? 'SYNC: 2-WAY LIVE'
                    : `GCAL: ${integration.googleCalendar.connectedEmail || 'CONNECTED'}`
                  : 'GCAL: CONNECT'}
              </span>
            </button>

            {gcalSyncActive && (
              <button
                type="button"
                onClick={() => void handleSyncGoogleCalendarNow(false)}
                disabled={syncingGcal}
                title="Sync events two ways with Google Calendar now"
                className="px-2.5 py-1.5 rounded-xl pd-btn-secondary text-[11px] font-mono-num text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3 h-3 text-emerald-400 ${
                    syncingGcal ? 'animate-spin' : ''
                  }`}
                />
                {syncingGcal ? 'SYNCING' : 'SYNC NOW'}
              </button>
            )}

            {/* Automations Status Pill */}
            <button
              type="button"
              onClick={() => onNavigate?.('automations')}
              className="px-2.5 py-1.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-400/25 text-[11px] font-mono-num text-sky-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Zap className="w-3 h-3 text-emerald-400" />
              <span>
                AUTO:{' '}
                <strong>
                  {activeAutomationsCount}/{tenant.automations.length}
                </strong>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* ================= 2. 4 REAL-DATA SUMMARY CARDS ================= */}
      <CalendarSummaryCards
        isHQ={isHQ}
        tenantSlug={tenant.slug}
        todayAppointments={todayAppointments}
        todayConflictCount={todayConflicts.conflictCount}
        tasks={tasks}
        upcomingAppointments={upcomingAppointments}
        weekBookedMins={weekBookedMins}
        weekAvailableMins={weekAvailableMins}
        onNavigate={onNavigate}
      />

      {/* ========= 3. MAIN WORKSPACE: CALENDAR LEFT + TASK RAIL RIGHT ========= */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT: MAIN CALENDAR PANEL */}
        <div className="xl:col-span-8 2xl:col-span-9 os-panel overflow-hidden flex flex-col">
          {/* Calendar Panel Top Header: Title + Segmented Switcher */}
          <div className="px-4 py-3 border-b border-white/[0.06] bg-[#07080C] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <CalendarIcon className="w-4 h-4 text-[#38BDF8] shrink-0" />
              <h1 className="font-display text-xs sm:text-sm font-semibold uppercase tracking-[0.1em] text-slate-100 truncate">
                Smart Calendar ({viewTitleLabel})
              </h1>
            </div>

            {/* Segmented Switcher: Day | Week | Month | Agenda */}
            <div className="inline-flex p-1 rounded-xl bg-[#07080C] border border-white/[0.07]">
              {(['day', 'week', 'month', 'agenda'] as const).map((mode) => {
                const active = viewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setViewMode(mode)}
                    className={`relative px-3 py-1 rounded-lg text-xs font-medium capitalize cursor-pointer transition-colors ${
                      active
                        ? 'text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`cal-view-switcher-${tenant.id}`}
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-lg bg-[#11131B] border border-sky-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      />
                    )}
                    <span className="relative z-10">{mode}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Calendar Controls Bar: Date Range + Prev/Next/Today + Filters & Tools */}
          <div className="px-4 py-2.5 border-b border-white/[0.06] bg-[#07080C]/65 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-sm sm:text-base font-semibold tracking-[-0.02em] text-slate-50">
                {rangeLabel}
              </h2>

              <div className="inline-flex items-center rounded-xl bg-[#07080C] border border-white/[0.07] p-0.5">
                <button
                  type="button"
                  onClick={() => navigatePeriod(-1)}
                  aria-label="Previous period"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setCursorDate(new Date())}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-medium text-slate-200 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => navigatePeriod(1)}
                  aria-label="Next period"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as 'all' | Appointment['status']
                  )
                }
                aria-label="Filter booking status"
                className="os-input rounded-xl px-2.5 py-1.5 text-[11px] text-slate-200"
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
                <option value="no_show">No-Show</option>
                <option value="cancelled">Cancelled</option>
              </select>

              <button
                type="button"
                onClick={onOpenAvailabilityDrawer}
                className="px-2.5 py-1.5 rounded-xl pd-btn-secondary text-[11px] font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
                Availability
              </button>

              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl pd-btn-secondary text-[11px] text-slate-300 items-center gap-1 cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" />
                Public Page
              </button>

              {(viewMode === 'week' || viewMode === 'day') && (
                <button
                  type="button"
                  onClick={() => setFullDayHours((v) => !v)}
                  className="px-2.5 py-1.5 rounded-xl pd-btn-secondary text-[11px] text-slate-300 cursor-pointer"
                >
                  {fullDayHours ? 'Core (7a–8p)' : '24h'}
                </button>
              )}

              {!isHQ && (
                <button
                  type="button"
                  onClick={() => {
                    setRainoutDate(cursorDate.toISOString().split('T')[0]);
                    setRainoutExcludedIds(new Set());
                    setRainoutOpen(true);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[11px] font-medium text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CloudRain className="w-3.5 h-3.5" />
                  Rainout Day
                </button>
              )}

              {/* AI Smart Suggestions Toggle */}
              <button
                type="button"
                role="switch"
                aria-checked={aiSuggestionsEnabled}
                onClick={() => setAiSuggestionsEnabled((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#07080C]/90 border border-white/[0.08] text-[11px] text-slate-300 cursor-pointer"
              >
                <span className="hidden md:inline text-slate-400">
                  AI Suggestions:
                </span>
                <span
                  className={`font-mono-num font-bold ${
                    aiSuggestionsEnabled ? 'text-emerald-400' : 'text-slate-500'
                  }`}
                >
                  {aiSuggestionsEnabled ? 'ON' : 'OFF'}
                </span>
                <span
                  className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                    aiSuggestionsEnabled
                      ? 'bg-emerald-500/80 justify-end'
                      : 'bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full bg-white shadow" />
                </span>
              </button>
            </div>
          </div>

          {/* VIEW BODY WITH MOTION TRANSITION */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={viewMode}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
            >
              {/* ======================== WEEK VIEW ======================== */}
              {viewMode === 'week' && (
                <div className="overflow-x-auto">
                  <div className="min-w-[680px] lg:min-w-0">
                    {/* Sticky 7-Day Column Header */}
                    <div className="grid grid-cols-[62px_repeat(7,minmax(0,1fr))] border-b border-white/10 bg-[#0B0D14]/95 sticky top-0 z-20">
                      <div
                        title={rule.timezone}
                        className="px-1.5 py-2 text-[9.5px] font-mono-num text-slate-500 flex items-end justify-center border-r border-white/10 truncate"
                      >
                        {rule.timezone.split('/')[1] || 'Local'}
                      </div>
                      {weekDays.map((day) => {
                        const dKey = toDateKey(day);
                        const isToday = hydrated && dKey === todayKey;
                        const dayCount = (
                          appointmentsByDateKey.get(dKey) || []
                        ).length;
                        return (
                          <button
                            key={dKey}
                            type="button"
                            onClick={() => {
                              setCursorDate(day);
                              setViewMode('day');
                            }}
                            className={`px-1 py-2 text-center border-r last:border-r-0 border-white/[0.08] hover:bg-white/[0.04] cursor-pointer transition-colors ${
                              isToday
                                ? 'bg-sky-500/12 border-t-2 border-t-sky-400 shadow-[inset_0_8px_18px_rgba(56,189,248,0.16)]'
                                : ''
                            }`}
                          >
                            <div className="inline-flex items-center justify-center gap-1">
                              <span
                                className={`text-[10px] font-mono-num uppercase ${
                                  isToday
                                    ? 'text-sky-300 font-bold'
                                    : 'text-slate-400'
                                }`}
                              >
                                {day.toLocaleDateString([], { weekday: 'short' })}
                              </span>
                              {isToday && (
                                <span className="text-[8px] font-mono-num uppercase px-1 py-0.2 rounded bg-sky-500/25 border border-sky-400/45 text-sky-200 leading-tight">
                                  Today
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center justify-center gap-1">
                              <span
                                className={`font-mono-num text-xs font-bold tabular-nums whitespace-nowrap ${
                                  isToday ? 'text-white' : 'text-slate-200'
                                }`}
                              >
                                {day.toLocaleDateString([], {
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </span>
                              {!isToday && dayCount > 0 && (
                                <span className="font-mono-num text-[9px] px-1.5 py-0.2 rounded-full bg-white/10 text-slate-300 tabular-nums">
                                  {dayCount}
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Hourly Time Grid */}
                    <div className="grid grid-cols-[62px_repeat(7,minmax(0,1fr))] max-h-[600px] overflow-y-auto relative">
                      {/* Left Hour Axis */}
                      <div className="border-r border-white/[0.08] bg-[#0B0D14]/60">
                        {hourList.map((h) => (
                          <div
                            key={h}
                            style={{ height: HOUR_HEIGHT }}
                            className="pr-2 pt-1 text-right font-mono-num text-[10px] text-slate-500 border-b border-white/[0.06] tabular-nums"
                          >
                            {formatHourShort(h)}
                          </div>
                        ))}
                      </div>

                      {/* 7 Day Columns */}
                      {weekDays.map((day) => {
                        const dKey = toDateKey(day);
                        const isToday = hydrated && dKey === todayKey;
                        const rawDayApts = appointmentsByDateKey.get(dKey) || [];
                        const positioned = layoutOverlappingDayEvents(
                          rawDayApts,
                          gridStartHour,
                          gridEndHour
                        );
                        const dayBusy = busyByDateKey.get(dKey) || [];

                        // Check if AI Scheduler Insight suggests a slot on this day
                        const insightOnThisDay =
                          schedulerInsight &&
                          schedulerInsight.suggestedDateKey === dKey
                            ? schedulerInsight
                            : null;

                        let insightTopPx = 0;
                        let insightHeightPx = 44;
                        if (insightOnThisDay) {
                          const s = new Date(
                            insightOnThisDay.suggestedStartsAt
                          );
                          const e = new Date(insightOnThisDay.suggestedEndsAt);
                          const sMin = s.getHours() * 60 + s.getMinutes();
                          const eMin = Math.max(
                            sMin + 30,
                            e.getHours() * 60 + e.getMinutes()
                          );
                          insightTopPx =
                            ((sMin - gridStartHour * 60) / 60) * HOUR_HEIGHT;
                          insightHeightPx = Math.max(
                            38,
                            ((eMin - sMin) / 60) * HOUR_HEIGHT
                          );
                        }

                        return (
                          <div
                            key={dKey}
                            style={{ height: totalWeekGridHeight }}
                            className={`relative border-r last:border-r-0 border-white/[0.08] ${
                              isToday
                                ? 'bg-sky-500/[0.04] ring-1 ring-inset ring-sky-400/40 shadow-[inset_0_0_24px_rgba(56,189,248,0.1)]'
                                : ''
                            }`}
                          >
                            {/* Clickable Hour Slots */}
                            {hourList.map((h) => (
                              <div
                                key={h}
                                style={{ height: HOUR_HEIGHT }}
                                onClick={() => openNewBookingModal(dKey, h)}
                                title={`Book slot on ${dKey} at ${formatHourLabel(
                                  h
                                )}`}
                                className="border-b border-white/[0.06] hover:bg-sky-500/[0.07] cursor-pointer relative transition-colors"
                              >
                                <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-white/[0.04] pointer-events-none" />
                              </div>
                            ))}

                            {/* Google Calendar Busy Windows */}
                            {dayBusy.map((w, idx) => {
                              const ws = new Date(w.start);
                              const we = new Date(w.end);
                              const sMin = Math.max(
                                gridStartHour * 60,
                                ws.getHours() * 60 + ws.getMinutes()
                              );
                              const eMin = Math.min(
                                (gridEndHour + 1) * 60,
                                we.getHours() * 60 + we.getMinutes()
                              );
                              if (eMin <= sMin) return null;
                              const top =
                                ((sMin - gridStartHour * 60) / 60) *
                                HOUR_HEIGHT;
                              const height = Math.max(
                                24,
                                ((eMin - sMin) / 60) * HOUR_HEIGHT
                              );
                              return (
                                <div
                                  key={`${dKey}-busy-${idx}`}
                                  style={{
                                    top,
                                    height,
                                    background: BUSY_STRIPE_BG,
                                  }}
                                  className="absolute inset-x-1 z-[4] rounded-lg border border-slate-600/30 bg-slate-800/45 px-2 py-1 pointer-events-none opacity-75"
                                >
                                  <p className="text-[10px] font-medium text-slate-400 truncate">
                                    Busy
                                  </p>
                                </div>
                              );
                            })}

                            {/* Suggested AI Reschedule Preview Block */}
                            {insightOnThisDay &&
                              insightTopPx >= 0 &&
                              insightTopPx < totalWeekGridHeight && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAcceptSchedulerInsight();
                                  }}
                                  style={{
                                    top: insightTopPx + 1,
                                    height: insightHeightPx - 2,
                                  }}
                                  className="absolute inset-x-1 z-10 rounded-xl border border-dashed border-emerald-400/70 bg-emerald-500/10 hover:bg-emerald-500/20 px-2 py-1 text-left cursor-pointer transition-colors"
                                >
                                  <p className="text-[9px] font-mono-num font-bold uppercase text-emerald-300 truncate">
                                    AI Suggested Slot
                                  </p>
                                  <p className="text-[10px] text-emerald-100 truncate">
                                    Move {insightOnThisDay.appointment.customerName}
                                  </p>
                                </button>
                              )}

                            {/* Duration-Scaled Event Cards + Tags + Buffer Strip */}
                            {positioned.map(
                              ({ apt, startMin, endMin, colIdx, totalCols }) => {
                                const top =
                                  ((startMin - gridStartHour * 60) / 60) *
                                  HOUR_HEIGHT;
                                const height = Math.max(
                                  38,
                                  ((endMin - startMin) / 60) * HOUR_HEIGHT
                                );
                                const bufferHeight =
                                  rule.bufferMins > 0
                                    ? (rule.bufferMins / 60) * HOUR_HEIGHT
                                    : 0;
                                const widthPct = 100 / totalCols;
                                const leftPct = colIdx * widthPct;
                                const prepReady = isAppointmentPrepReady(apt);

                                return (
                                  <React.Fragment key={apt.id}>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedAptId(apt.id);
                                        setDrawerAptId(apt.id);
                                      }}
                                      style={{
                                        top: top + 1,
                                        height: height - 2,
                                        left: `calc(${leftPct}% + 3px)`,
                                        width: `calc(${widthPct}% - 6px)`,
                                      }}
                                      className={`absolute z-10 rounded-xl border px-2 py-1 text-left overflow-hidden flex flex-col justify-between cursor-pointer hover:brightness-115 hover:-translate-y-px transition-all shadow-md ${statusPillClasses(
                                        apt.status
                                      )}`}
                                    >
                                      <div className="min-w-0">
                                        <div className="flex items-center justify-between gap-1">
                                          <span className="font-mono-num text-[10px] font-bold tabular-nums">
                                            {new Date(
                                              apt.startsAt
                                            ).toLocaleTimeString([], {
                                              hour: 'numeric',
                                              minute: '2-digit',
                                            })}
                                          </span>
                                          {apt.meetLink && (
                                            <Video className="w-3 h-3 shrink-0" />
                                          )}
                                        </div>
                                        <p className="text-[11px] font-semibold truncate">
                                          {apt.customerName}
                                        </p>
                                        {height >= 54 && (
                                          <p className="text-[10px] opacity-80 truncate">
                                            {apt.serviceName}
                                          </p>
                                        )}
                                      </div>

                                      {height >= 72 && (
                                        <div className="flex items-center gap-1 pt-0.5 overflow-hidden">
                                          <span
                                            className={`text-[8px] font-mono-num uppercase px-1.5 py-0.5 rounded border truncate ${
                                              prepReady
                                                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                                                : 'bg-sky-500/20 border-sky-400/40 text-sky-200'
                                            }`}
                                          >
                                            {prepReady
                                              ? 'Prep Ready'
                                              : 'Needs Prep'}
                                          </span>
                                        </div>
                                      )}
                                    </button>

                                    {bufferHeight > 0 && (
                                      <div
                                        style={{
                                          top: top + height,
                                          height: bufferHeight,
                                          left: `calc(${leftPct}% + 6px)`,
                                          width: `calc(${widthPct}% - 12px)`,
                                        }}
                                        className="absolute z-[5] rounded-b-md bg-white/[0.04] border-x border-b border-dashed border-white/10 px-1.5 flex items-center pointer-events-none"
                                      >
                                        <span className="text-[8px] font-mono-num text-slate-500 truncate">
                                          +{rule.bufferMins}m buffer
                                        </span>
                                      </div>
                                    )}
                                  </React.Fragment>
                                );
                              }
                            )}

                            {/* Pulsing Sky/Emerald leading dot on today's column */}
                            {isToday && showNowLineInGrid && (
                              <span
                                style={{ top: nowTopPx - 5 }}
                                className="absolute -left-1.5 flex h-2.5 w-2.5 z-30 pointer-events-none"
                              >
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.95)] ring-2 ring-[#07080D]" />
                              </span>
                            )}
                          </div>
                        );
                      })}

                      {/* Full-Width Glowing Sky/Emerald 'Current Time' Line */}
                      {weekHasToday && showNowLineInGrid && (
                        <div
                          style={{ top: nowTopPx }}
                          className="absolute left-[62px] right-0 z-30 pointer-events-none flex items-center"
                        >
                          <div className="flex-1 h-[2px] bg-gradient-to-r from-sky-400 via-sky-400/90 to-emerald-400/90 shadow-[0_0_10px_rgba(56,189,248,0.75)]" />
                          <div className="px-2 py-0.5 rounded-l-md bg-gradient-to-r from-sky-500 to-emerald-500 text-slate-950 font-mono-num text-[9px] font-bold tracking-wider uppercase shadow-lg shadow-sky-500/35 shrink-0 tabular-nums">
                            Now · {formatMinutesAsTime(nowMinutes)}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ======================== DAY VIEW ======================== */}
              {viewMode === 'day' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 items-start">
                  {/* Left: Detailed Hourly Timeline */}
                  <div className="lg:col-span-8 rounded-2xl bg-[#0B0D14]/75 border border-white/[0.08] overflow-hidden">
                    <div className="px-4 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-100">
                          {cursorDate.toLocaleDateString([], {
                            weekday: 'long',
                            month: 'long',
                            day: 'numeric',
                          })}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {dayAppointments.length} booking
                          {dayAppointments.length === 1 ? '' : 's'} ·{' '}
                          {rule.bufferMins}m prep/travel buffer · Click any open
                          hour to book
                        </p>
                      </div>
                      {hydrated && cursorDateKey === todayKey && (
                        <span className="px-2 py-0.5 rounded-md bg-sky-500/18 border border-sky-400/35 font-mono-num text-[10px] font-bold text-sky-200 inline-flex items-center gap-1.5 tabular-nums">
                          <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                          NOW · {formatMinutesAsTime(nowMinutes)}
                        </span>
                      )}
                    </div>

                    <div className="divide-y divide-white/[0.06] max-h-[600px] overflow-y-auto">
                      {hourList.map((h) => {
                        const hourApts = dayAppointments.filter(
                          (a) => new Date(a.startsAt).getHours() === h
                        );
                        const hourBusy = (
                          busyByDateKey.get(cursorDateKey) || []
                        ).filter((w) => {
                          const ws = new Date(w.start).getHours();
                          const weDate = new Date(w.end);
                          const we =
                            weDate.getHours() +
                            (weDate.getMinutes() > 0 ? 1 : 0);
                          return h >= ws && h < we;
                        });
                        const isCurrentHour =
                          hydrated &&
                          cursorDateKey === todayKey &&
                          Math.floor(nowMinutes / 60) === h;

                        return (
                          <div
                            key={h}
                            className={`relative flex gap-3 px-4 py-3 transition-colors ${
                              isCurrentHour ? 'bg-sky-500/[0.05]' : ''
                            }`}
                          >
                            {/* Glowing Sky/Emerald Current Time bar */}
                            {isCurrentHour && (
                              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-sky-400 to-emerald-400 shadow-[0_0_8px_rgba(56,189,248,0.6)] flex items-center justify-end pointer-events-none">
                                <span className="px-1.5 py-0.5 rounded-b bg-gradient-to-r from-sky-500 to-emerald-500 text-slate-950 font-mono-num text-[9px] font-bold uppercase tabular-nums">
                                  Now · {formatMinutesAsTime(nowMinutes)}
                                </span>
                              </div>
                            )}

                            <div className="w-20 shrink-0 pt-1">
                              <span
                                className={`font-mono-num text-xs tabular-nums ${
                                  isCurrentHour
                                    ? 'text-sky-300 font-bold'
                                    : 'text-slate-400'
                                }`}
                              >
                                {formatHourLabel(h)}
                              </span>
                            </div>

                            <div className="flex-1 space-y-2 min-w-0">
                              {hourBusy.map((w, idx) => (
                                <div
                                  key={idx}
                                  style={{ background: BUSY_STRIPE_BG }}
                                  className="rounded-xl border border-slate-500/35 px-3.5 py-2.5 flex items-center justify-between gap-2"
                                >
                                  <span className="text-xs font-semibold text-slate-200">
                                    {w.summary || 'Busy'}
                                  </span>
                                  <span className="font-mono-num text-[10px] uppercase px-2 py-0.5 rounded bg-slate-700/60 text-slate-300">
                                    Busy
                                  </span>
                                </div>
                              ))}

                              {hourApts.length > 0 ? (
                                hourApts.map((apt) => {
                                  const isSelected =
                                    selectedDayAppointment?.id === apt.id;
                                  const prepReady =
                                    isAppointmentPrepReady(apt);
                                  return (
                                    <div
                                      key={apt.id}
                                      onClick={() => setSelectedAptId(apt.id)}
                                      className={`rounded-2xl border p-3.5 cursor-pointer transition-all ${
                                        isSelected
                                          ? 'bg-sky-500/14 border-sky-400/55 shadow-[0_0_20px_-8px_rgba(56,189,248,0.45)]'
                                          : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/[0.08]'
                                      }`}
                                    >
                                      <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0">
                                          <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-sm font-bold text-slate-100">
                                              {apt.customerName}
                                            </span>
                                            <span
                                              className={`text-[10px] px-2 py-0.5 rounded-full border capitalize ${statusPillClasses(
                                                apt.status
                                              )}`}
                                            >
                                              {apt.status.replace('_', ' ')}
                                            </span>
                                            <span
                                              className={`text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded border ${
                                                prepReady
                                                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                                  : 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                                              }`}
                                            >
                                              {prepReady
                                                ? 'Prep Ready'
                                                : 'Needs Prep'}
                                            </span>
                                          </div>
                                          <p className="text-xs text-slate-300 mt-0.5">
                                            {apt.serviceName}
                                          </p>
                                          <div className="flex flex-wrap items-center gap-3 mt-1.5 font-mono-num text-[11px] text-slate-400 tabular-nums">
                                            <span className="inline-flex items-center gap-1">
                                              <Clock className="w-3 h-3 text-sky-400" />
                                              {new Date(
                                                apt.startsAt
                                              ).toLocaleTimeString([], {
                                                hour: 'numeric',
                                                minute: '2-digit',
                                              })}{' '}
                                              –{' '}
                                              {new Date(
                                                apt.endsAt
                                              ).toLocaleTimeString([], {
                                                hour: 'numeric',
                                                minute: '2-digit',
                                              })}
                                            </span>
                                            <span className="inline-flex items-center gap-1">
                                              <Phone className="w-3 h-3" />
                                              {apt.customerPhone}
                                            </span>
                                            <span className="text-emerald-400 font-semibold">
                                              ${apt.price}
                                              {apt.depositPaid
                                                ? ` ($${apt.depositPaid} deposit)`
                                                : ''}
                                            </span>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                          {apt.meetLink && (
                                            <a
                                              href={apt.meetLink}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              onClick={(e) =>
                                                e.stopPropagation()
                                              }
                                              className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                                            >
                                              <Video className="w-3.5 h-3.5" />
                                              Join Meet
                                            </a>
                                          )}
                                        </div>
                                      </div>
                                      {rule.bufferMins > 0 && (
                                        <p className="mt-2 pt-1.5 border-t border-white/[0.08] text-[10px] font-mono-num text-slate-500">
                                          Includes +{rule.bufferMins} min prep
                                          &amp; travel buffer
                                        </p>
                                      )}
                                    </div>
                                  );
                                })
                              ) : hourBusy.length === 0 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openNewBookingModal(cursorDateKey, h)
                                  }
                                  className="w-full text-left rounded-xl border border-dashed border-white/[0.1] hover:border-sky-400/50 hover:bg-sky-500/[0.06] px-3.5 py-2.5 text-xs text-slate-500 hover:text-sky-200 flex items-center justify-between cursor-pointer transition-colors"
                                >
                                  <span>
                                    Open slot — {formatHourLabel(h)}
                                  </span>
                                  <span className="text-[11px] font-medium inline-flex items-center gap-1">
                                    <Plus className="w-3 h-3" />
                                    Book
                                  </span>
                                </button>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: Mini Month Picker + Selected Appointment Inspector */}
                  <div className="lg:col-span-4 space-y-4">
                    <div className="rounded-2xl bg-[#0B0D14]/75 border border-white/[0.08] p-3.5">
                      <div className="flex items-center justify-between mb-2.5">
                        <p className="font-display text-xs font-bold text-slate-100">
                          {cursorDate.toLocaleDateString([], {
                            month: 'long',
                            year: 'numeric',
                          })}
                        </p>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setCursorDate(
                                new Date(
                                  cursorDate.getFullYear(),
                                  cursorDate.getMonth() - 1,
                                  1,
                                  12
                                )
                              )
                            }
                            aria-label="Mini calendar previous month"
                            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setCursorDate(
                                new Date(
                                  cursorDate.getFullYear(),
                                  cursorDate.getMonth() + 1,
                                  1,
                                  12
                                )
                              )
                            }
                            aria-label="Mini calendar next month"
                            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center mb-1">
                        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
                          <span
                            key={idx}
                            className="text-[10px] font-mono-num text-slate-500"
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {monthCells.map((cell) => {
                          const hasEvents =
                            (appointmentsByDateKey.get(cell.dateKey) || [])
                              .length > 0;
                          const isSelected = cell.dateKey === cursorDateKey;
                          const isToday = hydrated && cell.dateKey === todayKey;
                          return (
                            <button
                              key={cell.dateKey}
                              type="button"
                              onClick={() => setCursorDate(cell.date)}
                              className={`h-7 rounded-lg font-mono-num text-[11px] flex flex-col items-center justify-center relative cursor-pointer tabular-nums ${
                                isSelected
                                  ? 'bg-gradient-to-b from-sky-500 to-blue-600 text-white font-bold shadow-[0_2px_10px_-2px_rgba(37,99,235,0.5)]'
                                  : isToday
                                  ? 'bg-sky-500/18 text-sky-200 border border-sky-400/40'
                                  : cell.inCurrentMonth
                                  ? 'text-slate-200 hover:bg-white/[0.06]'
                                  : 'text-slate-600'
                              }`}
                            >
                              <span>{cell.date.getDate()}</span>
                              {hasEvents && (
                                <span
                                  className={`w-1 h-1 rounded-full ${
                                    isSelected ? 'bg-white' : 'bg-emerald-400'
                                  }`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {selectedDayAppointment ? (
                      <AppointmentInspectorCard
                        tenant={tenant}
                        appointment={selectedDayAppointment}
                        gmailConnected={integration.gmail.connected}
                        gmailEmail={integration.gmail.connectedEmail}
                        gmailFromName={integration.gmail.fromName}
                        onChangeStatus={(status) =>
                          handleChangeAppointmentStatus(
                            selectedDayAppointment,
                            status
                          )
                        }
                        onOpenChat={() => {
                          if (selectedDayAppointment.conversationId) {
                            onNavigate?.(
                              'inbox',
                              selectedDayAppointment.conversationId
                            );
                          } else {
                            onNavigate?.('inbox');
                          }
                        }}
                        onOpenPrep={
                          onNavigate
                            ? () => onNavigate('booking_hub')
                            : undefined
                        }
                      />
                    ) : (
                      <div className="rounded-2xl bg-[#0B0D14]/75 border border-white/[0.08] p-5 space-y-3 text-center">
                        <CalendarClock className="w-6 h-6 text-sky-400 mx-auto" />
                        <div>
                          <p className="text-sm font-bold text-slate-100">
                            Open Day Schedule
                          </p>
                          <p className="text-xs text-slate-400 mt-1">
                            No {statusFilter !== 'all' ? statusFilter : ''}{' '}
                            bookings on{' '}
                            {cursorDate.toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                            })}
                            . Tap any open hour or book below.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openNewBookingModal(cursorDateKey, 10)}
                          className="w-full py-2.5 rounded-xl os-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Book on This Date
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ======================== MONTH VIEW ======================== */}
              {viewMode === 'month' && (
                <div>
                  {/* Desktop 7-Column Full Month Grid */}
                  <div className="hidden md:block">
                    <div className="grid grid-cols-7 border-b border-white/[0.08] bg-[#0B0D14]/90">
                      {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(
                        (d) => (
                          <div
                            key={d}
                            className="px-3 py-2 text-[11px] font-mono-num uppercase tracking-wider text-slate-400 border-r last:border-r-0 border-white/[0.08]"
                          >
                            {d}
                          </div>
                        )
                      )}
                    </div>

                    <div className="grid grid-cols-7">
                      {monthCells.map((cell) => {
                        const cellApts =
                          appointmentsByDateKey.get(cell.dateKey) || [];
                        const cellBusy = busyByDateKey.get(cell.dateKey) || [];
                        const isToday = hydrated && cell.dateKey === todayKey;
                        const overflowCount = Math.max(0, cellApts.length - 3);

                        return (
                          <div
                            key={cell.dateKey}
                            onClick={(e) => {
                              if (e.target === e.currentTarget) {
                                openNewBookingModal(cell.dateKey, 10);
                              }
                            }}
                            className={`min-h-[116px] p-2 border-r border-b border-white/[0.07] [&:nth-child(7n)]:border-r-0 transition-colors cursor-pointer flex flex-col gap-1 ${
                              isToday
                                ? 'bg-sky-500/[0.05] ring-1 ring-inset ring-sky-400/50'
                                : cell.inCurrentMonth
                                ? 'bg-transparent hover:bg-white/[0.02]'
                                : 'bg-white/[0.015] opacity-45'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <button
                                type="button"
                                onClick={() => {
                                  setCursorDate(cell.date);
                                  setViewMode('day');
                                }}
                                title="Jump to Day View"
                                className={`w-6 h-6 rounded-full font-mono-num text-xs font-semibold flex items-center justify-center cursor-pointer transition-colors tabular-nums ${
                                  isToday
                                    ? 'bg-gradient-to-b from-sky-400 to-blue-600 text-white shadow-md shadow-sky-500/35'
                                    : 'text-slate-300 hover:bg-white/10'
                                }`}
                              >
                                {cell.date.getDate()}
                              </button>

                              {cellBusy.length > 0 && (
                                <span
                                  title="Personal Google Calendar busy time — not an appointment"
                                  className="text-[9px] font-mono-num px-1.5 py-0.5 rounded bg-slate-500/15 border border-slate-500/25 text-slate-400"
                                >
                                  {cellBusy.length} Busy
                                </span>
                              )}
                            </div>

                            <div className="space-y-1 flex-1">
                              {cellBusy.slice(0, 2).map((w, bIdx) => (
                                <div
                                  key={`${cell.dateKey}-mbusy-${bIdx}`}
                                  title="Personal calendar block (Busy)"
                                  className="w-full text-left px-1.5 py-0.5 rounded-lg border border-slate-600/25 bg-slate-800/45 text-[9px] text-slate-400 opacity-70 flex items-center gap-1 pointer-events-none"
                                >
                                  <span className="font-mono-num shrink-0 tabular-nums">
                                    {new Date(w.start).toLocaleTimeString([], {
                                      hour: 'numeric',
                                      minute: '2-digit',
                                    })}
                                  </span>
                                  <span className="truncate font-medium">
                                    Busy
                                  </span>
                                </div>
                              ))}
                              {cellApts.slice(0, 3).map((apt) => (
                                <button
                                  key={apt.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedAptId(apt.id);
                                    setDrawerAptId(apt.id);
                                  }}
                                  className={`w-full text-left px-1.5 py-1 rounded-lg border text-[10px] flex items-center gap-1 cursor-pointer hover:brightness-115 transition-all ${statusPillClasses(
                                    apt.status
                                  )}`}
                                >
                                  <span className="font-mono-num text-[9px] shrink-0 tabular-nums">
                                    {new Date(apt.startsAt).toLocaleTimeString(
                                      [],
                                      {
                                        hour: 'numeric',
                                        minute: '2-digit',
                                      }
                                    )}
                                  </span>
                                  <span className="truncate font-medium flex-1">
                                    {apt.customerName}
                                  </span>
                                  {apt.meetLink && (
                                    <Video className="w-2.5 h-2.5 shrink-0 opacity-90" />
                                  )}
                                </button>
                              ))}

                              {overflowCount > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setMorePopoverDateKey(cell.dateKey)
                                  }
                                  className="w-full text-left px-1.5 py-0.5 rounded-md text-[10px] font-mono-num font-semibold text-sky-300 hover:bg-sky-500/15 cursor-pointer"
                                >
                                  +{overflowCount} more
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mobile Compact Month Grid + Selected Day List */}
                  <div className="md:hidden p-3 space-y-3">
                    <div>
                      <div className="grid grid-cols-7 mb-2 text-center">
                        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                          <span
                            key={i}
                            className="text-[10px] font-mono-num text-slate-500"
                          >
                            {d}
                          </span>
                        ))}
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {monthCells.map((cell) => {
                          const cellApts =
                            appointmentsByDateKey.get(cell.dateKey) || [];
                          const isToday = hydrated && cell.dateKey === todayKey;
                          const isSelected = cell.dateKey === cursorDateKey;
                          return (
                            <button
                              key={cell.dateKey}
                              type="button"
                              onClick={() => setCursorDate(cell.date)}
                              className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 border cursor-pointer ${
                                isSelected
                                  ? 'bg-sky-500/20 border-sky-400/55 text-white'
                                  : isToday
                                  ? 'bg-sky-500/10 border-sky-400/35 text-sky-200'
                                  : cell.inCurrentMonth
                                  ? 'bg-white/[0.02] border-transparent text-slate-200'
                                  : 'bg-transparent border-transparent text-slate-600'
                              }`}
                            >
                              <span className="font-mono-num text-xs font-semibold tabular-nums">
                                {cell.date.getDate()}
                              </span>
                              <div className="flex items-center gap-0.5 h-1.5">
                                {cellApts.slice(0, 3).map((apt) => (
                                  <span
                                    key={apt.id}
                                    className={`w-1.5 h-1.5 rounded-full ${statusDotClass(
                                      apt.status
                                    )}`}
                                  />
                                ))}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#0B0D14]/80 border border-white/[0.08] p-3.5 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-100">
                            {cursorDate.toLocaleDateString([], {
                              weekday: 'long',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {dayAppointments.length} booking
                            {dayAppointments.length === 1 ? '' : 's'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setViewMode('day')}
                            className="px-2.5 py-1.5 rounded-lg pd-btn-secondary text-[11px] text-slate-200 cursor-pointer"
                          >
                            Day View
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openNewBookingModal(cursorDateKey, 10)
                            }
                            className="px-2.5 py-1.5 rounded-lg os-btn-primary text-[11px] font-semibold cursor-pointer"
                          >
                            + Book
                          </button>
                        </div>
                      </div>

                      {dayAppointments.length === 0 ? (
                        <p className="text-xs text-slate-500 py-3 text-center">
                          No bookings scheduled for this day.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {dayAppointments.map((apt) => (
                            <button
                              key={apt.id}
                              type="button"
                              onClick={() => {
                                setSelectedAptId(apt.id);
                                setDrawerAptId(apt.id);
                              }}
                              className="w-full text-left rounded-xl bg-white/[0.04] border border-white/[0.08] p-3 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-100 truncate">
                                  {apt.customerName} — {apt.serviceName}
                                </p>
                                <p className="font-mono-num text-[11px] text-slate-400 tabular-nums">
                                  {new Date(apt.startsAt).toLocaleTimeString(
                                    [],
                                    {
                                      hour: 'numeric',
                                      minute: '2-digit',
                                    }
                                  )}{' '}
                                  · ${apt.price}
                                </p>
                              </div>
                              {apt.meetLink && (
                                <Video className="w-4 h-4 text-emerald-400 shrink-0" />
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ======================== AGENDA VIEW ======================== */}
              {viewMode === 'agenda' && (
                <AgendaView
                  appointments={filteredAppointments}
                  busyWindows={busyWindows}
                  cursorDate={cursorDate}
                  todayKey={todayKey}
                  hydrated={hydrated}
                  isHQ={isHQ}
                  onSelectAppointment={(apt) => {
                    setSelectedAptId(apt.id);
                    setDrawerAptId(apt.id);
                  }}
                  onBookNew={(dateKey) => openNewBookingModal(dateKey, 10)}
                />
              )}
            </motion.div>
          </AnimatePresence>

          {/* BOTTOM BAR: AI SCHEDULER INSIGHT (ONLY WHEN REAL SUGGESTION EXISTS) */}
          <AnimatePresence>
            {schedulerInsight && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="px-4 py-3 border-t border-emerald-500/30 bg-gradient-to-r from-sky-950/45 via-[#11131D]/90 to-emerald-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shrink-0">
                    <Zap className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <p className="text-xs text-slate-200 leading-snug">
                    <span className="font-mono-num font-bold uppercase text-emerald-300 mr-1.5">
                      AI Scheduler Insight:
                    </span>
                    Move{' '}
                    <strong className="text-white">
                      {schedulerInsight.appointment.customerName}
                    </strong>{' '}
                    ({schedulerInsight.reason}) to{' '}
                    <strong className="text-emerald-200">
                      {schedulerInsight.suggestedLabel}
                    </strong>
                    ?
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={handleAcceptSchedulerInsight}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={handleDeclineSchedulerInsight}
                    className="px-3 py-1.5 rounded-lg pd-btn-secondary text-xs font-medium text-slate-300 cursor-pointer transition-colors"
                  >
                    Decline
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* RIGHT RAIL: TASK INTELLIGENCE */}
        <div className="xl:col-span-4 2xl:col-span-3">
          <TaskIntelligenceRail
            tenant={tenant}
            tasks={tasks}
            conversations={conversations}
            workflows={workflows}
            gcalSyncActive={gcalSyncActive}
            onCreateTask={openNewTaskModal}
            onNavigate={onNavigate}
          />
        </div>
      </div>

      {/* ================= MODALS & DRAWERS ================= */}

      {/* MONTH "+N MORE" POPOVER MODAL */}
      <AnimatePresence>
        {morePopoverDateKey && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-[85] bg-black/70 backdrop-blur-md flex items-center justify-center p-4"
            onClick={(e) => {
              if (e.target === e.currentTarget) setMorePopoverDateKey(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="w-full max-w-md rounded-2xl bg-[#11131D]/92 backdrop-blur-2xl border border-white/[0.12] p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_28px_80px_-20px_rgba(0,0,0,0.85)] space-y-3"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-50">
                    All Bookings — {morePopoverDateKey}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {morePopoverAppointments.length} total scheduled
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMorePopoverDateKey(null)}
                  className="p-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="max-h-[340px] overflow-y-auto space-y-2">
                {morePopoverAppointments.map((apt) => (
                  <button
                    key={apt.id}
                    type="button"
                    onClick={() => {
                      setMorePopoverDateKey(null);
                      setSelectedAptId(apt.id);
                      setDrawerAptId(apt.id);
                    }}
                    className={`w-full text-left rounded-xl border p-3 flex items-center justify-between gap-2 cursor-pointer ${statusPillClasses(
                      apt.status
                    )}`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">
                        {apt.customerName}
                      </p>
                      <p className="text-[11px] opacity-85 truncate">
                        {apt.serviceName}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {apt.meetLink && <Video className="w-3.5 h-3.5" />}
                      <span className="font-mono-num text-[11px] tabular-nums">
                        {new Date(apt.startsAt).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* APPOINTMENT DETAIL SLIDE-OVER DRAWER */}
      <AnimatePresence>
        {drawerAppointment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-[85] bg-black/60 backdrop-blur-md flex justify-end"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrawerAptId(null);
            }}
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="w-full max-w-md bg-[#11131D]/92 backdrop-blur-2xl border-l border-white/[0.12] shadow-[inset_1px_0_0_rgba(255,255,255,0.08),-24px_0_64px_-20px_rgba(0,0,0,0.8)] h-full p-5 overflow-y-auto space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
                <h3 className="font-display text-base font-bold tracking-tight text-slate-50">
                  Booking Details &amp; Actions
                </h3>
                <button
                  type="button"
                  onClick={() => setDrawerAptId(null)}
                  className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <AppointmentInspectorCard
                tenant={tenant}
                appointment={drawerAppointment}
                gmailConnected={integration.gmail.connected}
                gmailEmail={integration.gmail.connectedEmail}
                gmailFromName={integration.gmail.fromName}
                onChangeStatus={(status) =>
                  handleChangeAppointmentStatus(drawerAppointment, status)
                }
                onOpenChat={() => {
                  setDrawerAptId(null);
                  if (drawerAppointment.conversationId) {
                    onNavigate?.('inbox', drawerAppointment.conversationId);
                  } else {
                    onNavigate?.('inbox');
                  }
                }}
                onOpenPrep={
                  onNavigate
                    ? () => {
                        setDrawerAptId(null);
                        onNavigate('booking_hub');
                      }
                    : undefined
                }
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* UNIFIED CREATE EVENT / TASK MODAL */}
      <CreateEventTaskModal
        open={createModalOpen}
        initial={createModalInitial}
        tenant={tenant}
        rule={rule}
        integration={integration}
        conversations={conversations}
        onClose={() => setCreateModalOpen(false)}
        onBookingCreated={(appointmentId, startsAt) => {
          setCursorDate(startsAt);
          setSelectedAptId(appointmentId);
        }}
      />

      {/* IN-APP PUBLIC BOOKING PREVIEW MODAL */}
      {previewOpen && (
        <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl relative my-6">
            <div className="flex items-center justify-between mb-2 px-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const url = buildSiteUrl(`/book/${bookingSlug}`);
                    navigator.clipboard?.writeText(url);
                    setCopiedLink(true);
                    pushToast({ title: 'Public booking link copied' });
                    window.setTimeout(() => setCopiedLink(false), 1800);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#171A27]/95 border border-white/15 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy /book/{bookingSlug}
                </button>
                <Link
                  href={`/book/${bookingSlug}`}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-xs text-emerald-200 inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Page
                </Link>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                aria-label="Close booking preview"
                className="w-9 h-9 rounded-full bg-[#171A27] border border-white/20 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer shadow-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <PublicBookingFlow slug={bookingSlug} embedded />
          </div>
        </div>
      )}

      {/* 1-Click Weather Rainout Rescheduler Modal */}
      {rainoutOpen && (
        <div className="fixed inset-0 z-[92] bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-[#11131D]/95 backdrop-blur-2xl border border-amber-500/35 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
                  <CloudRain className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-slate-50">
                    Weather Rainout Rescheduler
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Queue polite reschedule SMS links with each customer’s /portal link.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRainoutOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close rainout modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="text-xs text-slate-300">Affected Date</label>
              <input
                type="date"
                value={rainoutDate}
                onChange={(e) => {
                  setRainoutDate(e.target.value);
                  setRainoutExcludedIds(new Set());
                }}
                className="os-input rounded-xl px-3 py-1.5 font-mono-num text-xs"
              />
            </div>

            {(() => {
              const affectedJobs = appointments.filter((a) => {
                if (a.status === 'cancelled' || a.status === 'completed') return false;
                const dStr = new Date(a.startsAt).toISOString().split('T')[0];
                if (dStr !== rainoutDate) return false;
                // Include explicitly outdoor jobs, or all scheduled jobs for outdoor verticals
                return (
                  Boolean(a.isOutdoor) ||
                  tenant.vertical === 'landscaping' ||
                  tenant.vertical === 'detailing' ||
                  tenant.vertical === 'trades'
                );
              });
              const selectedJobs = affectedJobs.filter(
                (j) => !rainoutExcludedIds.has(j.id)
              );

              if (affectedJobs.length === 0) {
                return (
                  <div className="rounded-2xl bg-[#07080C]/70 border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                    No active outdoor booked jobs scheduled on {rainoutDate}.
                  </div>
                );
              }

              return (
                <>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {affectedJobs.map((job) => {
                      const included = !rainoutExcludedIds.has(job.id);
                      return (
                        <button
                          key={job.id}
                          type="button"
                          onClick={() => {
                            setRainoutExcludedIds((prev) => {
                              const next = new Set(prev);
                              if (included) next.add(job.id);
                              else next.delete(job.id);
                              return next;
                            });
                          }}
                          className={`w-full text-left flex items-center justify-between gap-3 rounded-xl border p-3 text-xs cursor-pointer transition-colors ${
                            included
                              ? 'bg-amber-500/10 border-amber-500/30 text-slate-100'
                              : 'bg-[#07080C]/60 border-white/10 text-slate-400'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold truncate">
                              {job.customerName} · {job.serviceName}
                            </p>
                            <p className="font-mono-num text-[11px] text-slate-400 tabular-nums">
                              {new Date(job.startsAt).toLocaleTimeString([], {
                                hour: 'numeric',
                                minute: '2-digit',
                              })}{' '}
                              · {job.customerPhone}
                            </p>
                          </div>
                          <span
                            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors ${
                              included
                                ? 'bg-amber-500 border-amber-400/50'
                                : 'bg-white/10 border-white/10'
                            }`}
                          >
                            <motion.span
                              layout
                              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                              className={`pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow my-auto ${
                                included ? 'ml-[18px]' : 'ml-[2px]'
                              }`}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => setRainoutOpen(false)}
                      className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs text-slate-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={selectedJobs.length === 0}
                      onClick={() => {
                        const queue = selectedJobs.map((job) => {
                          const tok =
                            job.portalToken ||
                            dataService.ensureAppointmentPortalToken(job.id);
                          const link = tok
                            ? buildPortalUrl(tok)
                            : buildSiteUrl(`/book/${bookingSlug}`);
                          return {
                            appointmentId: job.id,
                            message: `Hi ${job.customerName.split(' ')[0]}, weather rolled in on ${rainoutDate} so we want to keep your ${job.serviceName} top-quality. Pick a fresh dry window in 1 tap here: ${link}`,
                          };
                        });
                        const res = dataService.logRainoutSmsQueue(tenant.id, queue);
                        setRainoutOpen(false);
                        pushToast({
                          title: `Queued ${selectedJobs.length} Rainout Reschedule SMS`,
                          description: 'Each text includes the customer portal reschedule link.',
                          action: {
                            label: 'Undo',
                            onClick: () => {
                              dataService.revertRainoutSmsQueue(res.createdMessageIds);
                              pushToast({ title: 'Rainout SMS queue undone' });
                            },
                          },
                        });
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <CloudRain className="w-3.5 h-3.5" />
                      Queue Reschedule SMS ({selectedJobs.length})
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
