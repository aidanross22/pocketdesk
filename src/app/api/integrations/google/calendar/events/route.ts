import { NextRequest, NextResponse } from 'next/server';
import { getValidAccessToken } from '@/lib/googleOAuth';

interface CalendarEventsRequest {
  action?:
    | 'freeBusy'
    | 'sync'
    | 'listCalendars'
    | 'createCalendar'
    | 'createEvent'
    | 'updateEvent'
    | 'deleteEvent';
  tenantId: string;
  calendarId?: string;
  busyCalendarIds?: string[];
  timeZone?: string;
  eventId?: string;
  timeMin?: string;
  timeMax?: string;
  summary?: string;
  description?: string;
  location?: string;
  startsAt?: string;
  endsAt?: string;
  attendeeEmail?: string;
  createMeet?: boolean;
}

export interface RemoteGoogleCalendarEvent {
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

interface RawGoogleEvent {
  id?: string;
  summary?: string;
  description?: string;
  location?: string;
  status?: string;
  updated?: string;
  hangoutLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  attendees?: { displayName?: string; email?: string; self?: boolean }[];
  conferenceData?: {
    entryPoints?: { entryPointType?: string; uri?: string }[];
  };
}

function normalizeCalendarId(raw?: string): string {
  if (!raw || raw.trim() === '' || raw.trim().toLowerCase() === 'primary') {
    return 'primary';
  }
  return raw.trim();
}

function mapRawGoogleEvent(ev: RawGoogleEvent): RemoteGoogleCalendarEvent | null {
  if (!ev.id) return null;
  const status: RemoteGoogleCalendarEvent['status'] =
    ev.status === 'cancelled'
      ? 'cancelled'
      : ev.status === 'tentative'
      ? 'tentative'
      : 'confirmed';

  const meetLink =
    ev.hangoutLink ||
    ev.conferenceData?.entryPoints?.find((ep) => ep.entryPointType === 'video')
      ?.uri;

  const externalAttendee = ev.attendees?.find((a) => !a.self) || ev.attendees?.[0];

  return {
    id: ev.id,
    summary: ev.summary?.trim() || 'Google Calendar Event',
    description: ev.description?.trim() || undefined,
    location: ev.location?.trim() || undefined,
    startsAt: ev.start?.dateTime,
    endsAt: ev.end?.dateTime,
    status,
    meetLink: meetLink || undefined,
    attendeeName: externalAttendee?.displayName?.trim() || undefined,
    attendeeEmail: externalAttendee?.email?.trim() || undefined,
    updated: ev.updated,
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as CalendarEventsRequest;
    const tenantId = body.tenantId || 'hq';
    const calendarId = normalizeCalendarId(body.calendarId);
    const action = body.action || 'createEvent';

    const token = await getValidAccessToken(request, tenantId);
    if (!token) {
      return NextResponse.json(
        {
          needsReconnect: true,
          error:
            'Google Calendar session is missing or expired. Reconnect Google Calendar in Settings to keep 2-way sync running.',
        },
        { status: 401 }
      );
    }

    const authHeaders = {
      Authorization: `Bearer ${token.accessToken}`,
      'Content-Type': 'application/json',
    };

    if (action === 'listCalendars') {
      const calRes = await fetch(
        'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=50',
        { headers: { Authorization: `Bearer ${token.accessToken}` } }
      );
      if (!calRes.ok) {
        return NextResponse.json(
          { error: 'Unable to fetch Google Calendar list.' },
          { status: 502 }
        );
      }
      const calJson = (await calRes.json()) as {
        items?: { id?: string; summary?: string; primary?: boolean }[];
      };
      const calendars = (calJson.items || [])
        .filter((c): c is { id: string; summary?: string; primary?: boolean } =>
          Boolean(c.id)
        )
        .map((c) => ({
          id: c.primary ? 'primary' : c.id,
          label: c.primary ? 'Primary' : c.summary || c.id,
          primary: Boolean(c.primary),
        }));
      return NextResponse.json({ ok: true, mode: 'oauth', calendars });
    }

    if (action === 'createCalendar') {
      const desiredSummary = (body.summary || 'Pocket Desk Appointments').trim();
      // Idempotent check: reuse existing calendar with matching name
      const listRes = await fetch(
        'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=50',
        { headers: { Authorization: `Bearer ${token.accessToken}` } }
      );
      if (listRes.ok) {
        const listJson = (await listRes.json()) as {
          items?: { id?: string; summary?: string; primary?: boolean }[];
        };
        const existing = (listJson.items || []).find(
          (c) =>
            c.id &&
            !c.primary &&
            (c.summary || '').trim().toLowerCase() === desiredSummary.toLowerCase()
        );
        if (existing?.id) {
          return NextResponse.json({
            ok: true,
            mode: 'oauth',
            reused: true,
            calendar: {
              id: existing.id,
              label: existing.summary || desiredSummary,
              primary: false,
            },
          });
        }
      }

      const createRes = await fetch(
        'https://www.googleapis.com/calendar/v3/calendars',
        {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            summary: desiredSummary,
            description:
              'Dedicated calendar for appointments booked through Pocket Desk. Personal calendar events remain greyed out as Busy.',
            ...(body.timeZone ? { timeZone: body.timeZone } : {}),
          }),
        }
      );

      if (createRes.status === 401 || createRes.status === 403) {
        return NextResponse.json(
          {
            needsReconnect: true,
            error:
              'Reconnect Google Calendar in Settings to grant permission to create a separate Appointments calendar.',
          },
          { status: createRes.status }
        );
      }
      if (!createRes.ok) {
        return NextResponse.json(
          { error: 'Google Calendar refused to create a dedicated calendar.' },
          { status: 502 }
        );
      }
      const created = (await createRes.json()) as {
        id?: string;
        summary?: string;
      };
      if (!created.id) {
        return NextResponse.json(
          { error: 'Created calendar missing ID.' },
          { status: 502 }
        );
      }
      return NextResponse.json({
        ok: true,
        mode: 'oauth',
        calendar: {
          id: created.id,
          label: created.summary || desiredSummary,
          primary: false,
        },
      });
    }

    const now = Date.now();
    const defaultMin = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
    const defaultMax = new Date(now + 60 * 24 * 60 * 60 * 1000).toISOString();

    const busyIds = Array.from(
      new Set(
        [
          calendarId,
          ...(body.busyCalendarIds || []).map(normalizeCalendarId),
          ...(calendarId !== 'primary' ? ['primary'] : []),
        ].filter(Boolean)
      )
    );

    if (action === 'freeBusy') {
      const timeMin = body.timeMin || defaultMin;
      const timeMax = body.timeMax || defaultMax;

      const fbRes = await fetch(
        'https://www.googleapis.com/calendar/v3/freeBusy',
        {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            timeMin,
            timeMax,
            items: busyIds.map((id) => ({ id })),
          }),
        }
      );

      if (!fbRes.ok) {
        return NextResponse.json(
          { error: 'Google Calendar freeBusy query failed.' },
          { status: 502 }
        );
      }

      const fbData = (await fbRes.json()) as {
        calendars?: Record<
          string,
          { busy?: { start: string; end: string }[] }
        >;
      };
      const busyWindows: {
        start: string;
        end: string;
        summary: string;
        sourceCalendarId: string;
      }[] = [];
      for (const cid of busyIds) {
        const list = fbData.calendars?.[cid]?.busy || [];
        for (const b of list) {
          busyWindows.push({
            start: b.start,
            end: b.end,
            summary: 'Busy',
            sourceCalendarId: cid,
          });
        }
      }
      return NextResponse.json({
        ok: true,
        mode: 'oauth',
        busyWindows,
      });
    }

    if (action === 'sync') {
      const timeMin = body.timeMin || defaultMin;
      const timeMax = body.timeMax || defaultMax;

      const eventsUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events?singleEvents=true&showDeleted=true&orderBy=startTime&maxResults=250&timeMin=${encodeURIComponent(
        timeMin
      )}&timeMax=${encodeURIComponent(timeMax)}`;

      const [evRes, fbRes, calRes] = await Promise.all([
        fetch(eventsUrl, {
          headers: { Authorization: `Bearer ${token.accessToken}` },
        }),
        fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            timeMin,
            timeMax,
            items: busyIds.map((id) => ({ id })),
          }),
        }),
        fetch(
          'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=50',
          {
            headers: { Authorization: `Bearer ${token.accessToken}` },
          }
        ).catch(() => null),
      ]);

      if (!evRes.ok) {
        return NextResponse.json(
          {
            error:
              evRes.status === 401
                ? 'Google Calendar token expired. Reconnect in Settings.'
                : 'Google Calendar events fetch failed.',
            needsReconnect: evRes.status === 401,
          },
          { status: evRes.status === 401 ? 401 : 502 }
        );
      }

      const evData = (await evRes.json()) as { items?: RawGoogleEvent[] };
      const events = (evData.items || [])
        .map(mapRawGoogleEvent)
        .filter((e): e is RemoteGoogleCalendarEvent => Boolean(e));

      let calendars: { id: string; label: string; primary: boolean }[] | undefined;
      if (calRes && calRes.ok) {
        const calJson = (await calRes.json()) as {
          items?: { id?: string; summary?: string; primary?: boolean }[];
        };
        calendars = (calJson.items || [])
          .filter((c): c is { id: string; summary?: string; primary?: boolean } =>
            Boolean(c.id)
          )
          .map((c) => ({
            id: c.primary ? 'primary' : c.id,
            label: c.primary ? 'Primary' : c.summary || c.id,
            primary: Boolean(c.primary),
          }));
      }

      const busyWindows: {
        start: string;
        end: string;
        summary: string;
        sourceCalendarId: string;
        calendarLabel?: string;
      }[] = [];
      if (fbRes.ok) {
        const fbData = (await fbRes.json()) as {
          calendars?: Record<
            string,
            { busy?: { start: string; end: string }[] }
          >;
        };
        for (const cid of busyIds) {
          const list = fbData.calendars?.[cid]?.busy || [];
          const calLabel = calendars?.find((c) => c.id === cid)?.label;
          for (const b of list) {
            busyWindows.push({
              start: b.start,
              end: b.end,
              summary: 'Busy',
              sourceCalendarId: cid,
              calendarLabel: calLabel,
            });
          }
        }
      }

      return NextResponse.json({
        ok: true,
        mode: 'oauth',
        events,
        busyWindows,
        calendars,
        syncedAt: new Date().toISOString(),
      });
    }

    if (action === 'updateEvent') {
      if (!body.eventId) {
        return NextResponse.json(
          { error: 'Missing eventId for updateEvent' },
          { status: 400 }
        );
      }
      const patchBody: Record<string, unknown> = {};
      if (body.summary !== undefined) patchBody.summary = body.summary;
      if (body.description !== undefined) patchBody.description = body.description;
      if (body.location !== undefined) patchBody.location = body.location;
      if (body.startsAt) patchBody.start = { dateTime: body.startsAt };
      if (body.endsAt) patchBody.end = { dateTime: body.endsAt };
      if (body.attendeeEmail) {
        patchBody.attendees = [{ email: body.attendeeEmail }];
      }

      const patchRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          calendarId
        )}/events/${encodeURIComponent(body.eventId)}`,
        {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify(patchBody),
        }
      );

      if (!patchRes.ok && patchRes.status !== 404 && patchRes.status !== 410) {
        return NextResponse.json(
          { error: 'Google Calendar API failed to update event.' },
          { status: 502 }
        );
      }

      const updated = patchRes.ok
        ? ((await patchRes.json()) as RawGoogleEvent)
        : null;
      return NextResponse.json({
        ok: true,
        mode: 'oauth',
        googleEventId: updated?.id || body.eventId,
        deletedRemotely: patchRes.status === 404 || patchRes.status === 410,
      });
    }

    if (action === 'deleteEvent') {
      if (!body.eventId) {
        return NextResponse.json(
          { error: 'Missing eventId for deleteEvent' },
          { status: 400 }
        );
      }

      const delRes = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
          calendarId
        )}/events/${encodeURIComponent(body.eventId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token.accessToken}` },
        }
      );

      if (!delRes.ok && delRes.status !== 404 && delRes.status !== 410) {
        return NextResponse.json(
          { error: 'Google Calendar API failed to delete event.' },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        mode: 'oauth',
        deletedEventId: body.eventId,
      });
    }

    // Default: createEvent
    if (!body.startsAt || !body.endsAt || !body.summary) {
      return NextResponse.json(
        { error: 'Missing summary, startsAt, or endsAt' },
        { status: 400 }
      );
    }

    const requestId = `pd-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}`;
    const eventBody: Record<string, unknown> = {
      summary: body.summary,
      description: body.description || 'Booked via Pocket Desk',
      ...(body.location ? { location: body.location } : {}),
      start: { dateTime: body.startsAt },
      end: { dateTime: body.endsAt },
      ...(body.attendeeEmail
        ? { attendees: [{ email: body.attendeeEmail }] }
        : {}),
      ...(body.createMeet
        ? {
            conferenceData: {
              createRequest: {
                requestId,
                conferenceSolutionKey: { type: 'hangoutsMeet' },
              },
            },
          }
        : {}),
    };

    const gRes = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events?conferenceDataVersion=1`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(eventBody),
      }
    );

    if (!gRes.ok) {
      return NextResponse.json(
        { error: 'Google Calendar API failed to create event.' },
        { status: 502 }
      );
    }

    const created = (await gRes.json()) as RawGoogleEvent;
    const meetLink =
      created.hangoutLink ||
      created.conferenceData?.entryPoints?.find(
        (ep) => ep.entryPointType === 'video'
      )?.uri;

    return NextResponse.json({
      ok: true,
      mode: 'oauth',
      googleEventId: created.id,
      meetLink: body.createMeet ? meetLink : undefined,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to process Google Calendar event' },
      { status: 500 }
    );
  }
}
