import {
  Appointment,
  AvailabilityRule,
  Conversation,
  DayOfWeek,
  GoogleCalendarBusyWindow,
  ServiceOffering,
  TaskItem,
} from '@/types/pocketdesk';

export type CalendarViewMode = 'month' | 'week' | 'day' | 'agenda';

export const HOUR_HEIGHT = 64;
export const BUSY_STRIPE_BG =
  'repeating-linear-gradient(-45deg, rgba(148,163,184,0.14), rgba(148,163,184,0.14) 6px, rgba(15,23,42,0.55) 6px, rgba(15,23,42,0.55) 12px)';

// External localStorage store for persisted Calendar view mode per workspace
const viewStoreListeners = new Set<() => void>();

export function subscribeViewStore(listener: () => void): () => void {
  viewStoreListeners.add(listener);
  return () => {
    viewStoreListeners.delete(listener);
  };
}

export function readCalendarViewMode(tenantId: string): CalendarViewMode {
  if (typeof window === 'undefined') return 'week';
  try {
    const val = window.localStorage.getItem(`pocketdesk_cal_view_${tenantId}`);
    if (val === 'month' || val === 'week' || val === 'day' || val === 'agenda') {
      return val;
    }
  } catch {
    // ignore storage errors
  }
  return 'week';
}

export function writeCalendarViewMode(
  tenantId: string,
  mode: CalendarViewMode
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`pocketdesk_cal_view_${tenantId}`, mode);
  } catch {
    // ignore storage errors
  }
  viewStoreListeners.forEach((fn) => fn());
}

export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function startOfDayLocal(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

export function addDaysLocal(d: Date, delta: number): Date {
  return new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + delta,
    12,
    0,
    0,
    0
  );
}

export function startOfWeekSun(d: Date): Date {
  const diff = d.getDay();
  return addDaysLocal(d, -diff);
}

export function formatHourLabel(hour24: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${h12}:00 ${period}`;
}

export function formatHourShort(hour24: number): string {
  const period = hour24 >= 12 ? 'p' : 'a';
  const h12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${h12}${period}`;
}

export function formatMinutesAsTime(totalMins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.floor(totalMins)));
  const h24 = Math.floor(clamped / 60);
  const mins = clamped % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

export function statusPillClasses(status: Appointment['status']): string {
  switch (status) {
    case 'confirmed':
      return 'bg-emerald-500/12 border-emerald-400/25 border-l-2 border-l-emerald-400 text-emerald-100 backdrop-blur-sm';
    case 'pending':
      return 'bg-amber-500/12 border-amber-400/25 border-l-2 border-l-amber-400 text-amber-100 backdrop-blur-sm';
    case 'on_my_way':
      return 'bg-sky-500/14 border-sky-400/30 border-l-2 border-l-sky-400 text-sky-100 backdrop-blur-sm';
    case 'in_progress':
      return 'bg-sky-500/12 border-sky-400/25 border-l-2 border-l-sky-400 text-sky-100 backdrop-blur-sm';
    case 'completed':
      return 'bg-sky-500/10 border-sky-400/20 border-l-2 border-l-sky-300 text-sky-100/90 backdrop-blur-sm';
    case 'no_show':
      return 'bg-rose-500/12 border-rose-400/25 border-l-2 border-l-rose-400 text-rose-100 backdrop-blur-sm';
    default:
      return 'bg-slate-500/12 border-slate-500/25 border-l-2 border-l-slate-400 text-slate-300 backdrop-blur-sm';
  }
}

export function statusDotClass(status: Appointment['status']): string {
  switch (status) {
    case 'confirmed':
      return 'bg-emerald-400';
    case 'pending':
      return 'bg-amber-400';
    case 'on_my_way':
    case 'in_progress':
    case 'completed':
      return 'bg-sky-400';
    case 'no_show':
      return 'bg-rose-400';
    default:
      return 'bg-slate-400';
  }
}

export interface PositionedEvent {
  apt: Appointment;
  startMin: number;
  endMin: number;
  colIdx: number;
  totalCols: number;
}

export function layoutOverlappingDayEvents(
  dayApts: Appointment[],
  gridStartHour: number,
  gridEndHour: number
): PositionedEvent[] {
  const minBound = gridStartHour * 60;
  const maxBound = (gridEndHour + 1) * 60;

  const sorted = dayApts
    .map((apt) => {
      const s = new Date(apt.startsAt);
      const e = new Date(apt.endsAt);
      const rawStart = s.getHours() * 60 + s.getMinutes();
      const rawEnd = Math.max(
        rawStart + 30,
        e.getHours() * 60 + e.getMinutes()
      );
      return {
        apt,
        startMin: Math.max(minBound, rawStart),
        endMin: Math.min(maxBound, rawEnd),
      };
    })
    .filter((item) => item.endMin > minBound && item.startMin < maxBound)
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  if (sorted.length === 0) return [];

  const clusters: (typeof sorted)[] = [];
  let currentCluster: typeof sorted = [];
  let clusterEnd = -1;

  for (const ev of sorted) {
    if (currentCluster.length === 0 || ev.startMin < clusterEnd) {
      currentCluster.push(ev);
      clusterEnd = Math.max(clusterEnd, ev.endMin);
    } else {
      clusters.push(currentCluster);
      currentCluster = [ev];
      clusterEnd = ev.endMin;
    }
  }
  if (currentCluster.length > 0) clusters.push(currentCluster);

  const positioned: PositionedEvent[] = [];
  for (const cluster of clusters) {
    const colEndTimes: number[] = [];
    const assigned: { ev: (typeof sorted)[number]; col: number }[] = [];

    for (const ev of cluster) {
      let col = colEndTimes.findIndex((endT) => endT <= ev.startMin);
      if (col === -1) {
        col = colEndTimes.length;
        colEndTimes.push(ev.endMin);
      } else {
        colEndTimes[col] = ev.endMin;
      }
      assigned.push({ ev, col });
    }

    const totalCols = Math.max(1, colEndTimes.length);
    for (const item of assigned) {
      positioned.push({
        apt: item.ev.apt,
        startMin: item.ev.startMin,
        endMin: item.ev.endMin,
        colIdx: item.col,
        totalCols,
      });
    }
  }

  return positioned;
}

export function getAppointmentDurationMins(apt: Appointment): number {
  return Math.max(
    15,
    Math.round(
      (new Date(apt.endsAt).getTime() - new Date(apt.startsAt).getTime()) /
        60_000
    )
  );
}

export function isAppointmentPrepReady(apt: Appointment): boolean {
  const hasBrief = Boolean(apt.prepBrief && apt.prepBrief.trim().length > 0);
  const checklist = apt.prepChecklist || [];
  if (checklist.length > 0) {
    return checklist.every((item) => item.done) && hasBrief;
  }
  return hasBrief;
}

export interface ConflictDetectionResult {
  conflictCount: number;
  conflictingPairs: {
    primary: Appointment;
    secondary: Appointment;
    kind: 'overlap' | 'buffer';
  }[];
  busyConflicts: {
    appointment: Appointment;
    busySummary: string;
  }[];
}

export function detectScheduleConflicts(
  appointments: Appointment[],
  busyWindows: GoogleCalendarBusyWindow[],
  bufferMins: number
): ConflictDetectionResult {
  const active = appointments
    .filter((a) => a.status !== 'cancelled' && a.status !== 'no_show')
    .sort(
      (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
    );

  const conflictingPairs: ConflictDetectionResult['conflictingPairs'] = [];
  const busyConflicts: ConflictDetectionResult['busyConflicts'] = [];

  for (let i = 0; i < active.length; i++) {
    const a = active[i];
    const aStart = new Date(a.startsAt).getTime();
    const aEnd = new Date(a.endsAt).getTime();

    for (let j = i + 1; j < active.length; j++) {
      const b = active[j];
      const bStart = new Date(b.startsAt).getTime();
      const bEnd = new Date(b.endsAt).getTime();
      if (bStart >= aEnd + bufferMins * 60_000) break;

      if (bStart < aEnd && bEnd > aStart) {
        conflictingPairs.push({ primary: a, secondary: b, kind: 'overlap' });
      } else if (bufferMins > 0 && bStart < aEnd + bufferMins * 60_000) {
        conflictingPairs.push({ primary: a, secondary: b, kind: 'buffer' });
      }
    }

    for (const w of busyWindows) {
      const wStart = new Date(w.start).getTime();
      const wEnd = new Date(w.end).getTime();
      if (aStart < wEnd && aEnd > wStart) {
        busyConflicts.push({
          appointment: a,
          busySummary: w.summary || 'Google Calendar busy block',
        });
        break;
      }
    }
  }

  const hardOverlaps = conflictingPairs.filter((p) => p.kind === 'overlap');
  return {
    conflictCount: hardOverlaps.length + busyConflicts.length,
    conflictingPairs,
    busyConflicts,
  };
}

export interface SchedulerInsight {
  id: string;
  appointment: Appointment;
  reason: string;
  suggestedStartsAt: string;
  suggestedEndsAt: string;
  suggestedLabel: string;
  suggestedDateKey: string;
}

export function buildSchedulerInsight(
  appointments: Appointment[],
  busyWindows: GoogleCalendarBusyWindow[],
  bufferMins: number,
  getAvailableSlots: (
    dateStr: string,
    durationMins: number
  ) => { startsAt: string; endsAt: string; label: string }[],
  dismissedIds: Set<string>
): SchedulerInsight | null {
  const conflicts = detectScheduleConflicts(
    appointments,
    busyWindows,
    bufferMins
  );

  // Build candidate appointments to reschedule: hard overlaps first, then GCal busy conflicts, then buffer gaps
  const candidates: { apt: Appointment; reason: string }[] = [];

  for (const pair of conflicts.conflictingPairs) {
    if (pair.kind === 'overlap') {
      candidates.push({
        apt: pair.secondary,
        reason: `Overlaps with ${pair.primary.customerName} (${pair.primary.serviceName})`,
      });
    }
  }
  for (const bc of conflicts.busyConflicts) {
    candidates.push({
      apt: bc.appointment,
      reason: `Conflicts with ${bc.busySummary}`,
    });
  }
  for (const pair of conflicts.conflictingPairs) {
    if (pair.kind === 'buffer') {
      candidates.push({
        apt: pair.secondary,
        reason: `Less than ${bufferMins}m buffer after ${pair.primary.customerName}`,
      });
    }
  }

  for (const cand of candidates) {
    const duration = getAppointmentDurationMins(cand.apt);
    const baseDate = new Date(cand.apt.startsAt);
    const insightId = `${cand.apt.id}-${cand.apt.startsAt}`;
    if (dismissedIds.has(insightId)) continue;

    // Search same day + next 7 days for the earliest conflict-free slot
    for (let offset = 0; offset <= 7; offset++) {
      const checkDate = addDaysLocal(baseDate, offset);
      const dateKey = toDateKey(checkDate);
      const slots = getAvailableSlots(dateKey, duration);
      const validSlot = slots.find(
        (s) => s.startsAt !== cand.apt.startsAt && new Date(s.startsAt).getTime() > Date.now() - 3600_000
      );
      if (validSlot) {
        const slotDateObj = new Date(validSlot.startsAt);
        const dayStr = slotDateObj.toLocaleDateString([], {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });
        return {
          id: insightId,
          appointment: cand.apt,
          reason: cand.reason,
          suggestedStartsAt: validSlot.startsAt,
          suggestedEndsAt: validSlot.endsAt,
          suggestedLabel: `${dayStr} at ${validSlot.label}`,
          suggestedDateKey: dateKey,
        };
      }
    }
  }

  return null;
}

export function computeWeeklyAvailableMinutes(rule: AvailabilityRule): number {
  const days: DayOfWeek[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  let total = 0;
  for (const d of days) {
    const cfg = rule.weeklyHours[d];
    if (!cfg?.enabled) continue;
    const [sh, sm] = cfg.start.split(':').map(Number);
    const [eh, em] = cfg.end.split(':').map(Number);
    const mins = eh * 60 + (em || 0) - (sh * 60 + (sm || 0));
    if (mins > 0) total += mins;
  }
  return total;
}

export function computeTaskPriorityScore(
  task: TaskItem,
  linkedConversation?: Conversation
): number {
  if (task.completed) return 10;
  let score =
    task.priority === 'high' ? 84 : task.priority === 'medium' ? 66 : 48;
  if (task.group === 'due_today' || /today/i.test(task.dueTime)) {
    score += 10;
  }
  if (linkedConversation) {
    score += 4;
    if (linkedConversation.estimatedValue >= 500) score += 1;
  }
  return Math.max(10, Math.min(99, score));
}

export interface ParsedScheduleIntent {
  kind: 'booking' | 'task';
  dateStr: string;
  hour: number;
  serviceId?: string;
  conversationId?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  notes?: string;
  taskTitle?: string;
  taskPriority?: 'high' | 'medium' | 'low';
}

export function parseQuickScheduleIntent(
  rawInput: string,
  services: ServiceOffering[],
  conversations: Conversation[],
  fallbackDateKey: string
): ParsedScheduleIntent {
  const text = rawInput.trim();
  const lower = text.toLowerCase();

  // Detect explicit task intent
  const isTaskIntent =
    /^(task|todo|remind|follow\s*up|call\s+back|draft|review|send)\b/i.test(
      text
    ) && !/\b(book|schedule|appointment|meeting|demo|job|slot)\b/i.test(text);

  // Parse date
  const now = new Date();
  let targetDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  let dateMatched = false;

  if (/\btoday\b/i.test(lower)) {
    dateMatched = true;
  } else if (/\btomorrow\b/i.test(lower)) {
    targetDate = addDaysLocal(now, 1);
    dateMatched = true;
  } else {
    const weekdayNames = [
      'sunday',
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
    ];
    const shortNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    for (let i = 0; i < 7; i++) {
      const re = new RegExp(`\\b(${weekdayNames[i]}|${shortNames[i]})\\b`, 'i');
      if (re.test(lower)) {
        const diff = (i - now.getDay() + 7) % 7 || 7;
        targetDate = addDaysLocal(now, diff);
        dateMatched = true;
        break;
      }
    }
  }

  const dateStr = dateMatched ? toDateKey(targetDate) : fallbackDateKey;

  // Parse hour (e.g. "2pm", "10:30 am", "14:00", "at 3")
  let hour = 10;
  const timeMatch = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
  if (timeMatch) {
    let h = parseInt(timeMatch[1], 10);
    const mer = timeMatch[3];
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    hour = Math.max(6, Math.min(21, h));
  } else {
    const militaryMatch = lower.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
    if (militaryMatch) {
      hour = Math.max(6, Math.min(21, parseInt(militaryMatch[1], 10)));
    } else if (/\bmorning\b/i.test(lower)) {
      hour = 9;
    } else if (/\bafternoon\b/i.test(lower)) {
      hour = 14;
    } else if (/\bevening\b/i.test(lower)) {
      hour = 17;
    }
  }

  // Match existing conversation contact
  const matchedConv = conversations.find((c) => {
    const full = c.contactName.toLowerCase();
    const first = full.split(' ')[0];
    return (
      lower.includes(full) ||
      (first.length >= 3 && new RegExp(`\\b${first}\\b`, 'i').test(lower))
    );
  });

  // Match service
  const matchedService = services.find((s) => {
    const words = s.name
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    return (
      lower.includes(s.name.toLowerCase()) ||
      words.some((w) => lower.includes(w))
    );
  });

  if (isTaskIntent) {
    const priority: 'high' | 'medium' | 'low' = /\b(urgent|asap|high|important)\b/i.test(
      lower
    )
      ? 'high'
      : /\b(low|later)\b/i.test(lower)
      ? 'low'
      : 'medium';
    return {
      kind: 'task',
      dateStr,
      hour,
      conversationId: matchedConv?.id,
      contactName: matchedConv?.contactName,
      taskTitle: text.replace(/^(task|todo)\s*:\s*/i, ''),
      taskPriority: priority,
    };
  }

  // Extract a name after "with" or "for" if no existing conversation matched
  let extractedName = matchedConv?.contactName;
  if (!extractedName) {
    const withMatch = text.match(
      /\b(?:with|for)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/
    );
    if (withMatch) {
      extractedName = withMatch[1];
    }
  }

  return {
    kind: 'booking',
    dateStr,
    hour,
    serviceId: matchedService?.id || services[0]?.id,
    conversationId: matchedConv?.id,
    contactName: extractedName,
    contactPhone: matchedConv?.contactPhone,
    contactEmail: matchedConv?.contactEmail,
    notes: text,
  };
}
