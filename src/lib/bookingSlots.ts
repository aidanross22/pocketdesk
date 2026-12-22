import {
  Appointment,
  AvailabilityRule,
  DayOfWeek,
  GoogleCalendarBusyWindow,
} from '@/types/pocketdesk';

export function computeConflictFreeSlots(
  rule: AvailabilityRule,
  existingAppointments: Appointment[],
  dateStr: string,
  durationOverride?: number,
  busyWindows: GoogleCalendarBusyWindow[] = []
): { startsAt: string; endsAt: string; label: string }[] {
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return [];

  const dateObj = new Date(year, month - 1, day, 0, 0, 0, 0);
  const dayMap: DayOfWeek[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const dayRule = rule.weeklyHours[dayMap[dateObj.getDay()]];
  if (!dayRule?.enabled) return [];

  const [startH, startM] = dayRule.start.split(':').map(Number);
  const [endH, endM] = dayRule.end.split(':').map(Number);
  const slotDuration = durationOverride || rule.slotDurationMins || 60;
  const buffer = rule.bufferMins || 0;

  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;
  const activeAppointments = existingAppointments.filter(
    (a) => a.status !== 'cancelled'
  );
  const slots: { startsAt: string; endsAt: string; label: string }[] = [];

  for (
    let m = startMinutes;
    m + slotDuration <= endMinutes;
    m += slotDuration + buffer
  ) {
    const s = new Date(year, month - 1, day, Math.floor(m / 60), m % 60, 0, 0);
    const e = new Date(s.getTime() + slotDuration * 60 * 1000);
    const bufStart = s.getTime() - buffer * 60 * 1000;
    const bufEnd = e.getTime() + buffer * 60 * 1000;

    const hasAppointmentConflict = activeAppointments.some((apt) => {
      const aStart = new Date(apt.startsAt).getTime();
      const aEnd = new Date(apt.endsAt).getTime();
      return aStart < bufEnd && aEnd > bufStart;
    });

    const hasGoogleCalendarBusy = busyWindows.some((w) => {
      const wStart = new Date(w.start).getTime();
      const wEnd = new Date(w.end).getTime();
      return wStart < e.getTime() && wEnd > s.getTime();
    });

    if (!hasAppointmentConflict && !hasGoogleCalendarBusy) {
      slots.push({
        startsAt: s.toISOString(),
        endsAt: e.toISOString(),
        label: s.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      });
    }
  }

  return slots;
}

export function extractPostalPrefix(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleaned) return '';
  // Canadian FSA (e.g. T2P) or US 3/5-digit ZIP prefix
  if (/^[A-Z]\d[A-Z]/.test(cleaned)) return cleaned.slice(0, 3);
  if (/^\d{3,}/.test(cleaned)) return cleaned.slice(0, 3);
  return cleaned.slice(0, 3);
}

export function evaluateServiceArea(
  rule: AvailabilityRule,
  postalOrAddress?: string
): {
  allowed: boolean;
  behavior: 'ok' | 'block' | 'travel_fee' | 'waitlist';
  travelFeeAmount: number;
  matchedPrefix?: string;
  message?: string;
} {
  const prefixes = (rule.serviceAreaPrefixes || [])
    .map((p) => p.trim().toUpperCase().replace(/\s+/g, ''))
    .filter(Boolean);

  if (prefixes.length === 0) {
    return { allowed: true, behavior: 'ok', travelFeeAmount: 0 };
  }

  const normalizedInput = (postalOrAddress || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!normalizedInput) {
    return {
      allowed: true,
      behavior: 'ok',
      travelFeeAmount: 0,
    };
  }

  const match = prefixes.find(
    (prefix) =>
      normalizedInput.startsWith(prefix) || normalizedInput.includes(prefix)
  );
  if (match) {
    return {
      allowed: true,
      behavior: 'ok',
      travelFeeAmount: 0,
      matchedPrefix: match,
    };
  }

  const behavior = rule.outOfAreaBehavior || 'travel_fee';
  const fee = Math.max(0, rule.travelFeeAmount ?? 35);
  if (behavior === 'block') {
    return {
      allowed: false,
      behavior: 'block',
      travelFeeAmount: 0,
      message: `Outside our current service zone (${prefixes.join(', ')}).`,
    };
  }
  if (behavior === 'waitlist') {
    return {
      allowed: true,
      behavior: 'waitlist',
      travelFeeAmount: 0,
      message: `Outside our core zone — we can add you to the priority waitlist for this neighborhood.`,
    };
  }
  return {
    allowed: true,
    behavior: 'travel_fee',
    travelFeeAmount: fee,
    message: `Outside core service zone — a $${fee} travel fee applies.`,
  };
}

export function dateHasClusterMatch(
  existingAppointments: Appointment[],
  dateStr: string,
  customerPostalOrAddress?: string
): boolean {
  const targetPrefix = extractPostalPrefix(customerPostalOrAddress);
  if (!targetPrefix) return false;
  return existingAppointments.some((apt) => {
    if (apt.status === 'cancelled') return false;
    const aptDate = new Date(apt.startsAt).toISOString().split('T')[0];
    if (aptDate !== dateStr) return false;
    const aptPrefix = extractPostalPrefix(apt.postalCode || apt.location);
    return Boolean(aptPrefix && aptPrefix === targetPrefix);
  });
}
