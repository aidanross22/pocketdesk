import { NextRequest, NextResponse } from 'next/server';
import { createEmptyProductionDatabase } from '@/services/seedData';
import { computeConflictFreeSlots } from '@/lib/bookingSlots';
import firebaseConfig from '../../../../firebase-applet-config.json';

export interface ServerPublicBooking {
  id: string;
  tenantId: string;
  slug: string;
  kind: 'booking';
  serviceId: string;
  serviceName: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  startsAt: string;
  endsAt: string;
  status: 'confirmed' | 'pending';
  price: number;
  depositPaid?: number;
  location?: string;
  postalCode?: string;
  notes?: string;
  portalToken?: string;
  meetLink?: string;
  googleEventId?: string;
  createdAt: string;
}

export interface ServerDemoLead {
  id: string;
  tenantId: string;
  slug: string;
  kind: 'demo_lead';
  businessName: string;
  city: string;
  vertical: string;
  contactPhone: string;
  magicLinkUrl: string;
  smsConsent: boolean;
  createdAt: string;
}

interface BookingRequestBody {
  kind?: 'booking' | 'demo_lead';
  tenantId?: string;
  slug?: string;
  serviceId?: string;
  serviceName?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  startsAt?: string;
  endsAt?: string;
  status?: 'confirmed' | 'pending';
  price?: number;
  depositPaid?: number;
  location?: string;
  postalCode?: string;
  notes?: string;
  portalToken?: string;
  meetLink?: string;
  googleEventId?: string;
  // demo_lead fields
  businessName?: string;
  city?: string;
  vertical?: string;
  magicLinkUrl?: string;
  smsConsent?: boolean;
}

interface GlobalStore {
  __pdBookingsStore?: ServerPublicBooking[];
  __pdDemoLeadsStore?: ServerDemoLead[];
}

const g = globalThis as unknown as GlobalStore;
if (!g.__pdBookingsStore) g.__pdBookingsStore = [];
if (!g.__pdDemoLeadsStore) g.__pdDemoLeadsStore = [];

function normalizeSlug(raw?: string | null, tenantId?: string | null): string {
  const cleaned = (raw || '').trim().toLowerCase();
  if (cleaned) return cleaned;
  if (tenantId === 'hq' || !tenantId) return 'pocket-desk';
  return tenantId.trim().toLowerCase();
}

function slugToTenantId(slug: string): string {
  if (slug === 'pocket-desk' || slug === 'hq') return 'hq';
  return slug;
}

function getSupabaseCreds(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ''), key };
}

async function getGcpAccessToken(): Promise<string | null> {
  if (process.env.FIRESTORE_ACCESS_TOKEN?.trim()) {
    return process.env.FIRESTORE_ACCESS_TOKEN.trim();
  }
  if (!process.env.K_SERVICE) {
    return null;
  }
  try {
    const res = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      {
        headers: { 'Metadata-Flavor': 'Google' },
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { access_token?: string };
    return json.access_token || null;
  } catch {
    return null;
  }
}

function firestoreDocUrl(docId?: string): string {
  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId
  )}/databases/${encodeURIComponent(
    firebaseConfig.firestoreDatabaseId
  )}/documents/public_bookings`;
  return docId ? `${base}/${encodeURIComponent(docId)}` : base;
}

async function writeToFirestorePublicBookings(
  id: string,
  slug: string,
  kind: 'booking' | 'demo_lead',
  payload: ServerPublicBooking | ServerDemoLead
): Promise<boolean> {
  const token = await getGcpAccessToken();
  if (!token) return false;
  try {
    const res = await fetch(firestoreDocUrl(id), {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        fields: {
          slug: { stringValue: slug },
          kind: { stringValue: kind },
          tenantId: { stringValue: payload.tenantId },
          createdAt: { stringValue: payload.createdAt },
          payloadJson: { stringValue: JSON.stringify(payload) },
        },
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function listFromFirestorePublicBookings(
  slug: string
): Promise<{ ok: boolean; bookings: ServerPublicBooking[]; leads: ServerDemoLead[] }> {
  const token = await getGcpAccessToken();
  if (!token) return { ok: false, bookings: [], leads: [] };
  try {
    const res = await fetch(`${firestoreDocUrl()}?pageSize=200`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) return { ok: false, bookings: [], leads: [] };
    const json = (await res.json()) as {
      documents?: {
        fields?: {
          slug?: { stringValue?: string };
          kind?: { stringValue?: string };
          payloadJson?: { stringValue?: string };
        };
      }[];
    };
    const bookings: ServerPublicBooking[] = [];
    const leads: ServerDemoLead[] = [];
    for (const doc of json.documents || []) {
      const docSlug = doc.fields?.slug?.stringValue || '';
      const docKind = doc.fields?.kind?.stringValue || 'booking';
      const rawJson = doc.fields?.payloadJson?.stringValue;
      if (!rawJson) continue;
      if (slug && docSlug !== slug && !(slug === 'hq' && docSlug === 'pocket-desk') && !(slug === 'pocket-desk' && docSlug === 'hq')) {
        continue;
      }
      try {
        const parsed = JSON.parse(rawJson) as ServerPublicBooking | ServerDemoLead;
        if (docKind === 'demo_lead') {
          leads.push(parsed as ServerDemoLead);
        } else {
          bookings.push(parsed as ServerPublicBooking);
        }
      } catch {
        // skip malformed entry
      }
    }
    return { ok: true, bookings, leads };
  } catch {
    return { ok: false, bookings: [], leads: [] };
  }
}

async function writeBookingToSupabase(booking: ServerPublicBooking): Promise<boolean> {
  const supa = getSupabaseCreds();
  if (!supa) return false;
  try {
    const headers = {
      apikey: supa.key,
      Authorization: `Bearer ${supa.key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    };
    const aptRes = await fetch(`${supa.url}/rest/v1/appointments`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tenant_id: booking.tenantId,
        title: `${booking.serviceName} — ${booking.customerName}`,
        service_id: booking.serviceId,
        service_name: booking.serviceName,
        customer_name: booking.customerName,
        customer_phone: booking.customerPhone,
        customer_email: booking.customerEmail || null,
        starts_at: booking.startsAt,
        ends_at: booking.endsAt,
        status: booking.status,
        price: booking.price,
        deposit_paid: booking.depositPaid ?? null,
        location: booking.location || null,
        notes: booking.notes || null,
      }),
    });
    if (!aptRes.ok) return false;

    // Best-effort notification insert
    await fetch(`${supa.url}/rest/v1/notifications`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tenant_id: booking.tenantId,
        category: 'booking',
        title: `New Online Booking: ${booking.customerName}`,
        body: `${booking.serviceName} (${new Date(booking.startsAt).toLocaleString('en-CA')})`,
        target_view: 'calendar',
      }),
    }).catch(() => undefined);

    return true;
  } catch {
    return false;
  }
}

async function writeLeadToSupabase(lead: ServerDemoLead): Promise<boolean> {
  const supa = getSupabaseCreds();
  if (!supa) return false;
  try {
    const res = await fetch(`${supa.url}/rest/v1/notifications`, {
      method: 'POST',
      headers: {
        apikey: supa.key,
        Authorization: `Bearer ${supa.key}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        tenant_id: 'hq',
        category: 'reply',
        title: `Demo Link Requested: ${lead.businessName}`,
        body: `${lead.contactPhone} (${lead.city}) · ${lead.magicLinkUrl}`,
        target_view: 'inbox',
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function listBookingsFromSupabase(
  tenantId: string,
  slug: string
): Promise<{ ok: boolean; bookings: ServerPublicBooking[] }> {
  const supa = getSupabaseCreds();
  if (!supa) return { ok: false, bookings: [] };
  try {
    const res = await fetch(
      `${supa.url}/rest/v1/appointments?tenant_id=eq.${encodeURIComponent(
        tenantId
      )}&order=starts_at.desc&limit=100`,
      {
        headers: {
          apikey: supa.key,
          Authorization: `Bearer ${supa.key}`,
        },
        cache: 'no-store',
      }
    );
    if (!res.ok) return { ok: false, bookings: [] };
    const rows = (await res.json()) as {
      id: string;
      tenant_id: string;
      service_id: string;
      service_name: string;
      customer_name: string;
      customer_phone: string;
      customer_email?: string | null;
      starts_at: string;
      ends_at: string;
      status: string;
      price: number;
      deposit_paid?: number | null;
      location?: string | null;
      notes?: string | null;
      created_at: string;
    }[];
    return {
      ok: true,
      bookings: rows.map((r) => ({
        id: r.id,
        tenantId: r.tenant_id,
        slug,
        kind: 'booking',
        serviceId: r.service_id,
        serviceName: r.service_name,
        customerName: r.customer_name,
        customerPhone: r.customer_phone,
        customerEmail: r.customer_email || undefined,
        startsAt: r.starts_at,
        endsAt: r.ends_at,
        status: r.status === 'pending' ? 'pending' : 'confirmed',
        price: Number(r.price) || 0,
        depositPaid: r.deposit_paid ? Number(r.deposit_paid) : undefined,
        location: r.location || undefined,
        notes: r.notes || undefined,
        createdAt: r.created_at,
      })),
    };
  } catch {
    return { ok: false, bookings: [] };
  }
}

async function sendTwilioDemoSms(toPhone: string, body: string): Promise<boolean> {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_DEFAULT_NUMBER?.trim();
  if (!sid || !token || !from) return false;
  try {
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const form = new URLSearchParams({ To: toPhone, From: from, Body: body });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const rawSlug = request.nextUrl.searchParams.get('slug') || 'pocket-desk';
  const slug = normalizeSlug(rawSlug);
  const tenantId = slugToTenantId(slug);

  const supaResult = await listBookingsFromSupabase(tenantId, slug);
  if (supaResult.ok) {
    const memLeads = (g.__pdDemoLeadsStore || []).filter(
      (l) => l.slug === slug || l.tenantId === tenantId
    );
    return NextResponse.json({
      ok: true,
      slug,
      tenantId,
      persistedServerSide: true,
      storageBackend: 'supabase',
      bookings: supaResult.bookings,
      leads: memLeads,
    });
  }

  const fsResult = await listFromFirestorePublicBookings(slug);
  if (fsResult.ok) {
    return NextResponse.json({
      ok: true,
      slug,
      tenantId,
      persistedServerSide: true,
      storageBackend: 'firestore',
      bookings: fsResult.bookings,
      leads: fsResult.leads,
    });
  }

  const memBookings = (g.__pdBookingsStore || []).filter(
    (b) => b.slug === slug || b.tenantId === tenantId
  );
  const memLeads = (g.__pdDemoLeadsStore || []).filter(
    (l) => l.slug === slug || l.tenantId === tenantId
  );

  return NextResponse.json({
    ok: true,
    slug,
    tenantId,
    persistedServerSide: false,
    storageBackend: 'memory',
    bookings: memBookings,
    leads: memLeads,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as BookingRequestBody;

    // 1. Handle "Text this live demo to my phone" lead capture bridge
    if (body.kind === 'demo_lead') {
      const phone = (body.customerPhone || '').trim();
      const businessName = (body.businessName || 'Local Service Business').trim();
      const magicLinkUrl = (body.magicLinkUrl || '').trim();
      if (!phone || !magicLinkUrl) {
        return NextResponse.json(
          { error: 'Phone number and demo link are required' },
          { status: 400 }
        );
      }

      const leadId = `lead-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const lead: ServerDemoLead = {
        id: leadId,
        tenantId: 'hq',
        slug: 'pocket-desk',
        kind: 'demo_lead',
        businessName,
        city: (body.city || 'Canada').trim(),
        vertical: (body.vertical || 'trades').trim(),
        contactPhone: phone,
        magicLinkUrl,
        smsConsent: Boolean(body.smsConsent),
        createdAt: new Date().toISOString(),
      };

      const savedSupa = await writeLeadToSupabase(lead);
      const savedFs = savedSupa
        ? false
        : await writeToFirestorePublicBookings(leadId, 'pocket-desk', 'demo_lead', lead);
      g.__pdDemoLeadsStore = [lead, ...(g.__pdDemoLeadsStore || [])].slice(0, 200);

      let smsDispatched = false;
      if (lead.smsConsent) {
        smsDispatched = await sendTwilioDemoSms(
          phone,
          `Pocket Desk: Here is your live pre-built demo for ${businessName} — ${magicLinkUrl} (Reply STOP to opt out.)`
        );
      }

      return NextResponse.json({
        ok: true,
        leadId,
        persistedServerSide: savedSupa || savedFs,
        storageBackend: savedSupa ? 'supabase' : savedFs ? 'firestore' : 'memory',
        smsDispatched,
        lead,
      });
    }

    // 2. Standard Public Booking Validation & Dual-Domain Persistence
    const tenantId = (body.tenantId || slugToTenantId(body.slug || 'pocket-desk')).trim();
    const slug = normalizeSlug(body.slug, tenantId);
    if (
      !tenantId ||
      !body.serviceName ||
      !body.customerName ||
      !body.customerPhone ||
      !body.startsAt ||
      !body.endsAt
    ) {
      return NextResponse.json(
        { error: 'Missing required booking fields' },
        { status: 400 }
      );
    }

    const startMs = new Date(body.startsAt).getTime();
    const endMs = new Date(body.endsAt).getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      return NextResponse.json(
        { error: 'Invalid appointment time range' },
        { status: 400 }
      );
    }

    const baseDb = createEmptyProductionDatabase();
    const existing = baseDb.appointments.filter(
      (a) => a.tenantId === tenantId && a.status !== 'cancelled'
    );
    const conflict = existing.some((a) => {
      const aStart = new Date(a.startsAt).getTime();
      const aEnd = new Date(a.endsAt).getTime();
      return aStart < endMs && aEnd > startMs;
    });

    if (conflict) {
      return NextResponse.json(
        { error: 'Requested time slot overlaps an existing booking' },
        { status: 409 }
      );
    }

    const bookingId = `apt-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const booking: ServerPublicBooking = {
      id: bookingId,
      tenantId,
      slug,
      kind: 'booking',
      serviceId: body.serviceId || 'svc-1',
      serviceName: body.serviceName,
      customerName: body.customerName,
      customerPhone: body.customerPhone,
      customerEmail: body.customerEmail,
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      status: body.status === 'pending' ? 'pending' : 'confirmed',
      price: Number(body.price) || 0,
      depositPaid: body.depositPaid,
      location: body.location,
      postalCode: body.postalCode,
      notes: body.notes,
      portalToken: body.portalToken,
      meetLink: body.meetLink,
      googleEventId: body.googleEventId,
      createdAt: new Date().toISOString(),
    };

    const savedSupa = await writeBookingToSupabase(booking);
    const savedFs = savedSupa
      ? false
      : await writeToFirestorePublicBookings(bookingId, slug, 'booking', booking);
    g.__pdBookingsStore = [booking, ...(g.__pdBookingsStore || [])].slice(0, 200);

    const rule = baseDb.availabilityRules.find((r) => r.tenantId === tenantId);
    const dateStr = new Date(body.startsAt).toISOString().split('T')[0];
    const openSlots = rule
      ? computeConflictFreeSlots(rule, existing, dateStr)
      : [];

    return NextResponse.json({
      ok: true,
      bookingId,
      persistedServerSide: savedSupa || savedFs,
      storageBackend: savedSupa ? 'supabase' : savedFs ? 'firestore' : 'memory',
      booking,
      remainingSlotsOnDate: openSlots.length,
    });
  } catch {
    return NextResponse.json(
      { error: 'Unable to validate or persist booking request' },
      { status: 500 }
    );
  }
}
