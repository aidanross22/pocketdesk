import { dataService } from '@/services/dataService';
import {
  Appointment,
  GoogleCalendarBusyWindow,
} from '@/types/pocketdesk';

export interface SyncedRemoteEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  startsAt?: string;
  endsAt?: string;
  status: 'confirmed' | 'tentative' | 'cancelled';
  meetLink?: string;
  attendeeName?: string;
  attendeeEmail?: string;
  updated?: string;
}

export interface PullCalendarSyncResult {
  ok: boolean;
  needsReconnect?: boolean;
  error?: string;
  imported: number;
  updated: number;
  cancelled: number;
  busyCount: number;
  calendars?: { id: string; label: string; primary: boolean }[];
}

export async function pullTwoWayGoogleCalendar(
  tenantId: string,
  calendarId?: string
): Promise<PullCalendarSyncResult> {
  try {
    const res = await fetch('/api/integrations/google/calendar/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'sync',
        tenantId,
        calendarId: calendarId || 'primary',
      }),
    });

    const json = (await res.json()) as {
      ok?: boolean;
      error?: string;
      needsReconnect?: boolean;
      events?: SyncedRemoteEvent[];
      busyWindows?: GoogleCalendarBusyWindow[];
      calendars?: { id: string; label: string; primary: boolean }[];
    };

    if (!res.ok || !json.ok) {
      return {
        ok: false,
        needsReconnect: Boolean(json.needsReconnect || res.status === 401),
        error: json.error || 'Google Calendar 2-way sync failed.',
        imported: 0,
        updated: 0,
        cancelled: 0,
        busyCount: 0,
      };
    }

    const stats = dataService.reconcileGoogleCalendarSync(
      tenantId,
      json.events || [],
      json.busyWindows || [],
      json.calendars?.map((c) => c.id)
    );

    return {
      ok: true,
      imported: stats.imported,
      updated: stats.updated,
      cancelled: stats.cancelled,
      busyCount: stats.busyCount,
      calendars: json.calendars,
    };
  } catch {
    return {
      ok: false,
      error: 'Network error while syncing Google Calendar.',
      imported: 0,
      updated: 0,
      cancelled: 0,
      busyCount: 0,
    };
  }
}

export async function pushCalendarUpdate(
  tenantId: string,
  appointment: Pick<
    Appointment,
    | 'googleEventId'
    | 'title'
    | 'serviceName'
    | 'customerName'
    | 'customerEmail'
    | 'startsAt'
    | 'endsAt'
    | 'location'
    | 'notes'
  >,
  calendarId?: string
): Promise<boolean> {
  if (!appointment.googleEventId) return false;
  try {
    const res = await fetch('/api/integrations/google/calendar/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'updateEvent',
        tenantId,
        calendarId: calendarId || 'primary',
        eventId: appointment.googleEventId,
        summary:
          appointment.title ||
          `${appointment.serviceName} — ${appointment.customerName}`,
        description: appointment.notes || 'Synced with Pocket Desk',
        location: appointment.location,
        startsAt: appointment.startsAt,
        endsAt: appointment.endsAt,
        attendeeEmail: appointment.customerEmail || undefined,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pushCalendarDelete(
  tenantId: string,
  googleEventId?: string,
  calendarId?: string
): Promise<boolean> {
  if (!googleEventId) return false;
  try {
    const res = await fetch('/api/integrations/google/calendar/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'deleteEvent',
        tenantId,
        calendarId: calendarId || 'primary',
        eventId: googleEventId,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function pushCalendarCreate(
  tenantId: string,
  input: {
    summary: string;
    description?: string;
    location?: string;
    startsAt: string;
    endsAt: string;
    attendeeEmail?: string;
    createMeet?: boolean;
    calendarId?: string;
  }
): Promise<{ googleEventId?: string; meetLink?: string }> {
  try {
    const res = await fetch('/api/integrations/google/calendar/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'createEvent',
        tenantId,
        calendarId: input.calendarId || 'primary',
        summary: input.summary,
        description: input.description || 'Booked via Pocket Desk',
        location: input.location,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        attendeeEmail: input.attendeeEmail || undefined,
        createMeet: Boolean(input.createMeet),
      }),
    });
    if (!res.ok) return {};
    const json = (await res.json()) as {
      googleEventId?: string;
      meetLink?: string;
    };
    return {
      googleEventId: json.googleEventId,
      meetLink: json.meetLink,
    };
  } catch {
    return {};
  }
}
