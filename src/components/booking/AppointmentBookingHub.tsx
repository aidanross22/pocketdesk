'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarCheck2,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Flame,
  Link2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { useOptionalWorkspaceRoute } from '@/components/workspace/WorkspaceRouteContext';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import { buildSiteUrl } from '@/lib/domains';
import { pushCalendarDelete } from '@/lib/calendarSync';
import { PublicBookingFlow } from './PublicBookingFlow';
import {
  Appointment,
  AppointmentStatus,
  ServiceOffering,
  Tenant,
  WorkspaceView,
} from '@/types/pocketdesk';

type BookingHubSubPage = 'book' | 'prep' | 'links';

interface SearchableContactOption {
  id: string;
  name: string;
  phone: string;
  email?: string;
  conversationId?: string;
  sourceLabel: string;
}

interface AppointmentBookingHubProps {
  tenant: Tenant;
  onOpenAvailabilityDrawer: () => void;
  onNavigate?: (view: WorkspaceView, targetId?: string) => void;
  initialSubPage?: BookingHubSubPage;
}

const STATUS_STYLE: Record<AppointmentStatus, string> = {
  confirmed: 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300',
  pending: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
  on_my_way: 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200',
  in_progress: 'bg-sky-500/15 border-sky-400/35 text-sky-300',
  completed: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
  no_show: 'bg-red-500/15 border-red-500/35 text-red-300',
  cancelled: 'bg-slate-500/15 border-slate-500/35 text-slate-400',
};

const DURATION_OPTIONS = [15, 30, 45, 60, 90, 120, 180];

export function AppointmentBookingHub({
  tenant,
  onOpenAvailabilityDrawer,
  onNavigate,
  initialSubPage = 'book',
}: AppointmentBookingHubProps) {
  const { db, pushToast } = usePocketDesk();
  const routeCtx = useOptionalWorkspaceRoute();
  const isHQ = tenant.id === 'hq';
  const entityLabel = isHQ ? 'Appointment' : 'Booked Job';
  const entityLabelPlural = isHQ ? 'Appointments' : 'Booked Jobs';

  const [subPage, setSubPage] = useState<BookingHubSubPage>(initialSubPage);

  const integration = useMemo(
    () => dataService.getWorkspaceIntegration(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.workspaceIntegrations, tenant.id]
  );

  const rule = useMemo(
    () => dataService.getAvailabilityRule(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.availabilityRules, tenant.id]
  );

  const lookBusyEnabled = Boolean(rule.lookBusyEnabled);
  const lookBusyVisiblePct = rule.lookBusyVisiblePct ?? 60;

  const conversations = useMemo(
    () => dataService.getConversations(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.conversations, tenant.id]
  );

  const contacts = useMemo(
    () => dataService.getContacts(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.contacts, tenant.id]
  );

  const searchableContacts = useMemo<SearchableContactOption[]>(() => {
    const map = new Map<string, SearchableContactOption>();
    for (const c of contacts) {
      const key = (c.phone || c.name).trim().toLowerCase();
      if (!key) continue;
      map.set(key, {
        id: c.id,
        name: c.name,
        phone: c.phone,
        email: c.email,
        conversationId: c.conversationId,
        sourceLabel: 'Directory',
      });
    }
    for (const conv of conversations) {
      const key = (conv.contactPhone || conv.contactName).trim().toLowerCase();
      if (!key) continue;
      const existing = map.get(key);
      if (existing) {
        if (!existing.conversationId) {
          existing.conversationId = conv.id;
        }
        if (!existing.email && conv.contactEmail) {
          existing.email = conv.contactEmail;
        }
      } else {
        map.set(key, {
          id: conv.id,
          name: conv.contactName,
          phone: conv.contactPhone,
          email: conv.contactEmail,
          conversationId: conv.id,
          sourceLabel: isHQ ? 'Outreach' : 'Inbox',
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [contacts, conversations, isHQ]);

  const appointments = useMemo(
    () => dataService.getAppointments(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.appointments, tenant.id]
  );

  const activeAppointments = useMemo(
    () =>
      appointments.filter(
        (a) => a.status === 'confirmed' || a.status === 'pending'
      ),
    [appointments]
  );

  // --- PAGE 1: GUIDED BOOKING STUDIO STATE ---
  const [contactMode, setContactMode] = useState<'new' | 'existing'>(
    conversations.length > 0 ? 'existing' : 'new'
  );
  const [selectedConvId, setSelectedConvId] = useState(
    conversations[0]?.id || ''
  );
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState(
    tenant.services[0]?.id || '__custom__'
  );
  const [customAptName, setCustomAptName] = useState('');
  const [customAptDuration, setCustomAptDuration] = useState<number>(60);
  const [customAptPrice, setCustomAptPrice] = useState<string>('0');

  const selectedService: ServiceOffering | undefined = useMemo(() => {
    if (selectedServiceId === '__custom__') {
      const priceNum = Math.max(0, Number(customAptPrice) || 0);
      return {
        id: 'custom',
        name: customAptName.trim() || 'Custom Appointment',
        durationMins: Math.max(15, Number(customAptDuration) || 60),
        defaultPrice: priceNum,
        priceRange: priceNum > 0 ? `$${priceNum}` : 'Custom',
      };
    }
    return (
      tenant.services.find((s) => s.id === selectedServiceId) ??
      tenant.services[0]
    );
  }, [
    tenant.services,
    selectedServiceId,
    customAptName,
    customAptDuration,
    customAptPrice,
  ]);

  const dateChoices = useMemo(() => {
    const arr: { dateStr: string; label: string; sub: string }[] = [];
    for (let i = 0; i < 8; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      arr.push({
        dateStr: d.toISOString().split('T')[0],
        label:
          i === 0
            ? 'Today'
            : i === 1
            ? 'Tomorrow'
            : d.toLocaleDateString([], { weekday: 'short' }),
        sub: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      });
    }
    return arr;
  }, []);

  const [bookDate, setBookDate] = useState(dateChoices[0].dateStr);
  const openSlots = useMemo(
    () =>
      dataService.getAvailableSlotsForDate(
        tenant.id,
        bookDate,
        selectedService?.durationMins ?? rule.slotDurationMins
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.appointments, db.availabilityRules, db.workspaceIntegrations, tenant.id, bookDate, selectedService?.durationMins, rule.slotDurationMins]
  );

  const bookDateLookBusyPreview = useMemo(
    () =>
      dataService.previewLookBusySlots(
        tenant.id,
        bookDate,
        openSlots,
        lookBusyEnabled,
        lookBusyVisiblePct
      ),
    [tenant.id, bookDate, openSlots, lookBusyEnabled, lookBusyVisiblePct]
  );

  const sampleDayPreview = useMemo(() => {
    const duration = selectedService?.durationMins ?? rule.slotDurationMins;
    let chosenDate = dateChoices[0];
    let rawSlots: { startsAt: string; endsAt: string; label: string }[] = [];
    for (const d of dateChoices) {
      const s = dataService.getAvailableSlotsForDate(tenant.id, d.dateStr, duration);
      if (s.length > 0) {
        chosenDate = d;
        rawSlots = s;
        break;
      }
    }
    const partitioned = dataService.previewLookBusySlots(
      tenant.id,
      chosenDate.dateStr,
      rawSlots,
      lookBusyEnabled,
      lookBusyVisiblePct
    );
    const hiddenSet = new Set(partitioned.hidden.map((s) => s.startsAt));
    return {
      date: chosenDate,
      rawSlots,
      visibleCount: partitioned.visible.length,
      hiddenCount: partitioned.hidden.length,
      hiddenSet,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    db.appointments,
    db.availabilityRules,
    db.workspaceIntegrations,
    tenant.id,
    dateChoices,
    selectedService?.durationMins,
    rule.slotDurationMins,
    lookBusyEnabled,
    lookBusyVisiblePct,
  ]);

  const [pickedSlot, setPickedSlot] = useState<{
    startsAt: string;
    endsAt: string;
    label: string;
  } | null>(null);
  const [bookNotes, setBookNotes] = useState('');
  const [includeMeet, setIncludeMeet] = useState(true);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookErr, setBookErr] = useState('');
  const [lastBooked, setLastBooked] = useState<Appointment | null>(null);
  const [confirmSmsDraft, setConfirmSmsDraft] = useState('');

  // --- NEW APPOINTMENT MODAL STATE ---
  const [newAptOpen, setNewAptOpen] = useState(false);
  const [modalContactMode, setModalContactMode] = useState<'existing' | 'new'>(
    'existing'
  );
  const [modalContactSearch, setModalContactSearch] = useState('');
  const [modalSelectedContact, setModalSelectedContact] =
    useState<SearchableContactOption | null>(null);
  const [modalName, setModalName] = useState('');
  const [modalPhone, setModalPhone] = useState('');
  const [modalEmail, setModalEmail] = useState('');
  const [modalServiceId, setModalServiceId] = useState(
    tenant.services[0]?.id || '__custom__'
  );
  const [modalCustomName, setModalCustomName] = useState('');
  const [modalCustomPrice, setModalCustomPrice] = useState<string>('0');
  const [modalDate, setModalDate] = useState(dateChoices[0].dateStr);
  const [modalTime, setModalTime] = useState('10:00');
  const [modalDuration, setModalDuration] = useState<number>(
    tenant.services[0]?.durationMins ?? rule.slotDurationMins ?? 60
  );
  const [modalLocation, setModalLocation] = useState('');
  const [modalNotes, setModalNotes] = useState('');
  const [modalStatus, setModalStatus] = useState<'confirmed' | 'pending'>(
    'confirmed'
  );
  const [modalAttachMeet, setModalAttachMeet] = useState(true);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const filteredModalContacts = useMemo(() => {
    const q = modalContactSearch.trim().toLowerCase();
    if (!q) return searchableContacts.slice(0, 8);
    return searchableContacts
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.email && c.email.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [searchableContacts, modalContactSearch]);

  function openNewAppointmentModal() {
    const defaultSvc = selectedService ?? tenant.services[0];
    setModalContactMode(searchableContacts.length > 0 ? 'existing' : 'new');
    setModalContactSearch('');
    setModalSelectedContact(null);
    setModalName('');
    setModalPhone('');
    setModalEmail('');
    setModalServiceId(defaultSvc?.id || '');
    setModalDate(bookDate || dateChoices[0].dateStr);
    setModalTime('10:00');
    setModalDuration(defaultSvc?.durationMins ?? rule.slotDurationMins ?? 60);
    setModalLocation('');
    setModalNotes('');
    setModalStatus('confirmed');
    setModalAttachMeet(integration.googleCalendar.connected);
    setModalError('');
    setNewAptOpen(true);
  }

  function handleToggleLookBusy(enabled: boolean) {
    dataService.updateLookBusySettings(tenant.id, { lookBusyEnabled: enabled });
    pushToast({
      title: enabled ? 'Look Busy Mode Enabled' : 'Look Busy Mode Off',
      description: enabled
        ? `Public booking page now shows ~${lookBusyVisiblePct}% of open slots.`
        : 'Public booking page now shows 100% of open slots.',
    });
  }

  function handleChangeLookBusyPct(pct: number) {
    dataService.updateLookBusySettings(tenant.id, { lookBusyVisiblePct: pct });
  }

  async function handleCreateManualAppointment(e: React.FormEvent) {
    e.preventDefault();
    setModalError('');

    const finalName =
      modalContactMode === 'existing'
        ? modalSelectedContact?.name || ''
        : modalName.trim();
    const finalPhone =
      modalContactMode === 'existing'
        ? modalSelectedContact?.phone || ''
        : modalPhone.trim();
    const finalEmail =
      modalContactMode === 'existing'
        ? modalSelectedContact?.email || ''
        : modalEmail.trim();
    const linkedConvId =
      modalContactMode === 'existing'
        ? modalSelectedContact?.conversationId
        : undefined;

    if (!finalName || !finalPhone) {
      setModalError(
        modalContactMode === 'existing'
          ? 'Select an existing contact or switch to New Contact.'
          : 'Enter a valid customer name and phone number.'
      );
      return;
    }

    const [y, m, d] = modalDate.split('-').map(Number);
    const [hh, mm] = modalTime.split(':').map(Number);
    if (!y || !m || !d || !Number.isFinite(hh) || !Number.isFinite(mm)) {
      setModalError('Choose a valid date and start time.');
      return;
    }

    const startsAtDate = new Date(y, m - 1, d, hh, mm, 0, 0);
    const durationMins = Math.max(15, Number(modalDuration) || 60);
    const endsAtDate = new Date(startsAtDate.getTime() + durationMins * 60 * 1000);
    const startsAt = startsAtDate.toISOString();
    const endsAt = endsAtDate.toISOString();

    const isCustom = modalServiceId === '__custom__';
    if (isCustom && !modalCustomName.trim()) {
      setModalError('Enter a title for the custom appointment.');
      return;
    }

    const svc = isCustom
      ? undefined
      : tenant.services.find((s) => s.id === modalServiceId) ?? tenant.services[0];
    const resolvedServiceId = isCustom ? 'custom' : svc?.id || 'custom-apt';
    const resolvedServiceName = isCustom
      ? modalCustomName.trim()
      : svc?.name || (isHQ ? 'Consultation' : 'Service Job');
    const resolvedPrice = isCustom
      ? Math.max(0, Number(modalCustomPrice) || 0)
      : svc?.defaultPrice ?? 0;

    setModalSubmitting(true);
    let meetLink: string | undefined;
    let googleEventId: string | undefined;

    if (integration.googleCalendar.connected) {
      try {
        const gRes = await fetch('/api/integrations/google/calendar/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'createEvent',
            tenantId: tenant.id,
            calendarId: integration.googleCalendar.selectedCalendarId,
            summary: `${resolvedServiceName} — ${finalName}`,
            description:
              [
                modalLocation.trim() ? `Location: ${modalLocation.trim()}` : '',
                modalNotes.trim(),
              ]
                .filter(Boolean)
                .join('\n') || `Booked via Pocket Desk`,
            startsAt,
            endsAt,
            attendeeEmail: finalEmail || undefined,
            createMeet: modalAttachMeet,
          }),
        });
        if (gRes.ok) {
          const gJson = (await gRes.json()) as {
            meetLink?: string;
            googleEventId?: string;
          };
          meetLink = gJson.meetLink;
          googleEventId = gJson.googleEventId;
        }
      } catch {
        // Optional Google Calendar sync
      }
    }

    const res = dataService.bookAppointment(tenant.id, {
      serviceId: resolvedServiceId,
      serviceName: resolvedServiceName,
      customerName: finalName,
      customerPhone: finalPhone,
      customerEmail: finalEmail || undefined,
      startsAt,
      endsAt,
      price: resolvedPrice,
      location: modalLocation.trim() || undefined,
      notes: modalNotes.trim() || undefined,
      status: modalStatus,
      conversationId: linkedConvId,
      meetLink,
      googleEventId,
    });

    setModalSubmitting(false);

    if (!res.ok) {
      setModalError(res.error);
      return;
    }

    const formattedSlot = startsAtDate.toLocaleString([], {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });

    setNewAptOpen(false);
    setLastBooked(res.appointment);
    setSelectedPrepId(res.appointment.id);

    pushToast({
      title: `${entityLabel} Created: ${res.appointment.customerName}`,
      description: `${res.appointment.serviceName} · ${formattedSlot} (${modalStatus})`,
      action: {
        label: 'Undo',
        onClick: () => {
          dataService.removeAppointment(res.appointment.id);
          pushToast({ title: `${entityLabel} removed` });
        },
      },
    });
  }

  // --- PAGE 2: PREP WORKSPACE STATE ---
  const [prepSearch, setPrepSearch] = useState('');
  const [selectedPrepId, setSelectedPrepId] = useState<string>('');
  const [newPrepItem, setNewPrepItem] = useState('');
  const [notesSavedAt, setNotesSavedAt] = useState('');
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [sendingReminder, setSendingReminder] = useState(false);

  const filteredPrepAppointments = useMemo(() => {
    const q = prepSearch.trim().toLowerCase();
    const list = appointments.filter((a) => a.status !== 'cancelled');
    if (!q) return list;
    return list.filter(
      (a) =>
        a.customerName.toLowerCase().includes(q) ||
        a.serviceName.toLowerCase().includes(q)
    );
  }, [appointments, prepSearch]);

  const activePrepApt: Appointment | undefined = useMemo(() => {
    if (selectedPrepId) {
      const match = filteredPrepAppointments.find((a) => a.id === selectedPrepId);
      if (match) return match;
    }
    return activeAppointments[0] ?? filteredPrepAppointments[0];
  }, [activeAppointments, filteredPrepAppointments, selectedPrepId]);

  const linkedConversation = useMemo(() => {
    if (!activePrepApt?.conversationId) return undefined;
    return conversations.find((c) => c.id === activePrepApt.conversationId);
  }, [activePrepApt?.conversationId, conversations]);

  const linkedMessages = useMemo(() => {
    if (!activePrepApt?.conversationId) return [];
    return dataService.getMessages(tenant.id, activePrepApt.conversationId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.messages, tenant.id, activePrepApt?.conversationId]);

  // --- PAGE 3: BOOKING LINKS & SERVICE TYPES ---
  const publicBookingSlug = isHQ ? 'pocket-desk' : tenant.slug;
  const [copiedPublicUrl, setCopiedPublicUrl] = useState(false);
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcDuration, setNewSvcDuration] = useState('30');
  const [newSvcPrice, setNewSvcPrice] = useState('0');
  const [newSvcDeposit, setNewSvcDeposit] = useState('0');

  async function handleBookNow(e: React.FormEvent) {
    e.preventDefault();
    setBookErr('');

    const matchedConv =
      contactMode === 'existing'
        ? conversations.find((c) => c.id === selectedConvId)
        : undefined;

    const finalName = matchedConv ? matchedConv.contactName : custName.trim();
    const finalPhone = matchedConv ? matchedConv.contactPhone : custPhone.trim();
    const finalEmail = matchedConv
      ? matchedConv.contactEmail || custEmail.trim()
      : custEmail.trim();

    if (!finalName || !finalPhone) {
      setBookErr('Enter or select a contact with a valid name and phone number.');
      return;
    }
    if (!pickedSlot) {
      setBookErr('Select an open time slot first.');
      return;
    }

    setBookingBusy(true);
    let meetLink: string | undefined;
    let googleEventId: string | undefined;

    if (integration.googleCalendar.connected) {
      try {
        const gRes = await fetch('/api/integrations/google/calendar/events', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'createEvent',
            tenantId: tenant.id,
            calendarId: integration.googleCalendar.selectedCalendarId,
            summary: `${selectedService?.name || 'Appointment'} — ${finalName}`,
            description: bookNotes.trim() || `Booked via Pocket Desk`,
            startsAt: pickedSlot.startsAt,
            endsAt: pickedSlot.endsAt,
            attendeeEmail: finalEmail || undefined,
            createMeet: includeMeet,
          }),
        });
        if (gRes.ok) {
          const gJson = (await gRes.json()) as {
            meetLink?: string;
            googleEventId?: string;
          };
          meetLink = gJson.meetLink;
          googleEventId = gJson.googleEventId;
        }
      } catch {
        // Optional calendar sync
      }
    }

    const res = dataService.bookAppointment(tenant.id, {
      serviceId: selectedService?.id || 'custom-apt',
      serviceName: selectedService?.name || 'Consultation',
      customerName: finalName,
      customerPhone: finalPhone,
      customerEmail: finalEmail || undefined,
      startsAt: pickedSlot.startsAt,
      endsAt: pickedSlot.endsAt,
      price: selectedService?.defaultPrice ?? 0,
      notes: bookNotes.trim() || undefined,
      conversationId: matchedConv?.id,
      meetLink,
      googleEventId,
    });

    if (!res.ok) {
      setBookErr(res.error);
      setBookingBusy(false);
      return;
    }

    const slotLabel = `${
      dateChoices.find((d) => d.dateStr === bookDate)?.label || bookDate
    } at ${pickedSlot.label}`;
    const sms = await geminiService.generateBookingConfirmationSms({
      tenant,
      customerName: finalName,
      serviceName: selectedService?.name || 'Appointment',
      slotLabel,
    });

    setConfirmSmsDraft(sms);
    setLastBooked(res.appointment);
    setSelectedPrepId(res.appointment.id);
    setPickedSlot(null);
    setBookNotes('');
    if (contactMode === 'new') {
      setCustName('');
      setCustPhone('');
      setCustEmail('');
    }
    setBookingBusy(false);

    pushToast({
      title: `Appointment Booked: ${res.appointment.customerName}`,
      description: `${res.appointment.serviceName} · ${slotLabel}`,
    });
  }

  async function handleGeneratePrepBrief(apt: Appointment) {
    setGeneratingBrief(true);
    try {
      const historySummary = linkedMessages
        .slice(-5)
        .map((m) => `${m.sender.toUpperCase()}: ${m.body}`)
        .join('\n');

      let generated = '';
      if (linkedConversation) {
        generated = await geminiService.draftChatReply({
          tenant,
          conversation: linkedConversation,
          recentMessages: linkedMessages.slice(-4),
        });
      }

      const slotTime = new Date(apt.startsAt).toLocaleString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });

      const structuredBrief = [
        `APPOINTMENT PREP BRIEF — ${apt.customerName}`,
        `Time: ${slotTime} · ${apt.serviceName} ($${apt.price})`,
        apt.notes ? `Booking Notes: ${apt.notes}` : null,
        apt.prepNotes ? `Your Prep Notes: ${apt.prepNotes}` : null,
        '',
        'Key Questions / Checklist Before Starting:',
        isHQ
          ? `1. Confirm ${apt.customerName}'s current missed-call volume & target monthly job value.\n2. Walk through their live booking & missed-call text-back flow.\n3. Agree on launch plan (${apt.serviceName}) and share their onboarding link.`
          : `1. Confirm scope & exact access details for ${apt.serviceName}.\n2. Verify add-ons, upsells, or deposit balance ($${apt.depositPaid || 0} paid).\n3. Confirm completion timeline and send 1-tap review link right after.`,
        historySummary ? `\nRecent Thread Context:\n${historySummary}` : null,
        generated ? `\nSuggested Opening / Follow-Up Message:\n"${generated}"` : null,
      ]
        .filter(Boolean)
        .join('\n');

      dataService.updateAppointmentPrepBrief(apt.id, structuredBrief);
      pushToast({ title: 'Appointment prep brief saved' });
    } finally {
      setGeneratingBrief(false);
    }
  }

  async function handleSendPrepGmailReminder(apt: Appointment) {
    if (!apt.customerEmail) {
      pushToast({
        tone: 'warning',
        title: 'No Customer Email',
        description: 'This appointment has no email address attached.',
      });
      return;
    }
    setSendingReminder(true);
    try {
      const slotLabel = new Date(apt.startsAt).toLocaleString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
      const bodyText = `Hi ${apt.customerName},\n\nQuick reminder for your ${apt.serviceName} with ${tenant.name} on ${slotLabel}.${
        apt.meetLink ? `\n\nGoogle Meet Link: ${apt.meetLink}` : ''
      }\n\nLet us know if anything changes!\n${tenant.name}`;

      const res = await fetch('/api/integrations/gmail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: tenant.id,
          to: apt.customerEmail,
          fromEmail: integration.gmail.connectedEmail || tenant.email || '',
          fromName: integration.gmail.fromName || tenant.name,
          subject: `Reminder: ${apt.serviceName} (${slotLabel})`,
          bodyText,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        fromEmail?: string;
        deliveryStatus?: string;
      };
      if (!res.ok || !json.ok) {
        pushToast({
          tone: 'warning',
          title: 'Gmail Not Connected',
          description:
            json.error || 'Connect Gmail via OAuth in Settings to send emails.',
        });
        return;
      }
      if (apt.conversationId) {
        dataService.sendEmailMessage(tenant.id, apt.conversationId, {
          subject: `Reminder: ${apt.serviceName} (${slotLabel})`,
          body: bodyText,
          fromEmail: json.fromEmail || integration.gmail.connectedEmail || '',
          deliveryStatus: json.deliveryStatus || 'Sent via Gmail',
        });
      }
      pushToast({
        title: 'Reminder Sent via Gmail',
        description: `Sent to ${apt.customerName}.`,
      });
    } finally {
      setSendingReminder(false);
    }
  }

  function handleAddBookableService(e: React.FormEvent) {
    e.preventDefault();
    if (!newSvcName.trim()) return;
    const price = Math.max(0, Number(newSvcPrice) || 0);
    const deposit = Math.max(0, Number(newSvcDeposit) || 0);
    const duration = Math.max(15, Number(newSvcDuration) || 30);
    dataService.updateTenantProfileAndValues(tenant.id, {
      services: [
        ...tenant.services,
        {
          id: `${tenant.id}-svc-${Date.now().toString(36)}`,
          name: newSvcName.trim(),
          priceRange: price > 0 ? `$${price}` : '$0 (Free)',
          defaultPrice: price,
          durationMins: duration,
          ...(deposit > 0 ? { depositAmount: deposit } : {}),
        },
      ],
    });
    setNewSvcName('');
    pushToast({ title: 'Added appointment type' });
  }

  function handleRemoveBookableService(svcId: string) {
    if (tenant.services.length <= 1) {
      pushToast({
        tone: 'warning',
        title: 'Keep at least one appointment type',
      });
      return;
    }
    dataService.updateTenantProfileAndValues(tenant.id, {
      services: tenant.services.filter((s) => s.id !== svcId),
    });
    pushToast({ title: 'Removed appointment type' });
  }

  const subPages: {
    id: BookingHubSubPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'book', label: 'Book Appointment', icon: CalendarPlus },
    {
      id: 'prep',
      label: 'Prep & Checklists',
      icon: ClipboardCheck,
      badge: activeAppointments.length,
    },
    { id: 'links', label: 'Booking Links & Rules', icon: Link2 },
  ];

  const publicUrl = buildSiteUrl(`/book/${publicBookingSlug}`);

  return (
    <div className="space-y-5">
      {/* Unified Header + Multi-Page Switcher */}
      <div className="os-panel p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="pd-icon-badge bg-sky-500/12 border border-sky-400/25 text-sky-400">
                <CalendarCheck2 className="w-4 h-4" />
              </span>
              <h1 className="font-display text-lg font-bold tracking-tight text-slate-50">
                Appointment Booking &amp; Prep
              </h1>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Book conflict-free slots, run pre-appointment prep checklists &amp; briefs, and share your live booking page.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate?.('calendar')}
              className="px-3 py-2 rounded-xl pd-btn-secondary text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
            >
              Open Calendar
            </button>
            <button
              type="button"
              onClick={openNewAppointmentModal}
              className="px-3.5 py-2 rounded-xl os-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New {entityLabel}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/[0.06]">
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#07080C] border border-white/[0.07]">
            {subPages.map((p) => {
              const Icon = p.icon;
              const active = subPage === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSubPage(p.id)}
                  className={`relative px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="booking-hub-subpage-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#11131B] border border-sky-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                    />
                  )}
                  <Icon
                    className={`w-3.5 h-3.5 relative z-10 ${
                      active ? 'text-[#38BDF8]' : 'text-slate-500'
                    }`}
                  />
                  <span className="relative z-10">{p.label}</span>
                  {typeof p.badge === 'number' && p.badge > 0 && (
                    <span className="relative z-10 px-1.5 py-0.2 rounded-full bg-white/[0.07] font-mono-num text-[10px] tabular-nums text-slate-300">
                      {p.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] font-mono-num text-slate-500 hidden sm:inline">
            {rule.bufferMins}m buffer · {rule.timezone}
          </span>
        </div>
      </div>

      {/* ================================================================ */}
      {/* PAGE 1: GUIDED APPOINTMENT BOOKING STUDIO                        */}
      {/* ================================================================ */}
      {subPage === 'book' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 5 cols: Contact + Service/Type */}
          <form
            onSubmit={(e) => void handleBookNow(e)}
            className="lg:col-span-5 os-panel p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold tracking-tight text-slate-100">
                1. Who &amp; What
              </h2>
              <div className="inline-flex rounded-lg bg-[#07080C]/90 border border-white/[0.08] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setContactMode('existing')}
                  disabled={conversations.length === 0}
                  className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 transition-colors ${
                    contactMode === 'existing'
                      ? 'bg-blue-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Users className="w-3 h-3" />
                  Existing ({conversations.length})
                </button>
                <button
                  type="button"
                  onClick={() => setContactMode('new')}
                  className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    contactMode === 'new'
                      ? 'bg-blue-600 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <UserPlus className="w-3 h-3" />
                  New Contact
                </button>
              </div>
            </div>

            {contactMode === 'existing' && conversations.length > 0 ? (
              <div>
                <label className="text-[11px] text-slate-400 mb-1 block">
                  Select Contact from {isHQ ? 'Outreach' : 'Inbox'}
                </label>
                <select
                  value={selectedConvId}
                  onChange={(e) => setSelectedConvId(e.target.value)}
                  className="w-full os-input px-3 py-2 text-xs"
                >
                  {conversations.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.contactName} — {c.contactPhone || 'No phone'}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="space-y-2.5">
                <input
                  type="text"
                  required
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  placeholder="Contact full name *"
                  className="w-full os-input px-3.5 py-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="tel"
                    required
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    placeholder="Phone number *"
                    className="w-full os-input px-3 py-2 text-xs font-mono-num"
                  />
                  <input
                    type="email"
                    value={custEmail}
                    onChange={(e) => setCustEmail(e.target.value)}
                    placeholder="Email (optional)"
                    className="w-full os-input px-3 py-2 text-xs"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] text-slate-400 mb-1.5 block">
                Appointment / Service Type
              </label>
              <div className="space-y-2">
                {tenant.services.map((svc) => {
                  const active = selectedService?.id === svc.id;
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => {
                        setSelectedServiceId(svc.id);
                        setPickedSlot(null);
                      }}
                      className={`w-full text-left rounded-xl p-3 border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        active
                          ? 'bg-sky-500/15 border-sky-400/45 shadow-[0_0_16px_-6px_rgba(56,189,248,0.45)]'
                          : 'bg-[#090B12]/70 border-white/[0.08] hover:border-white/[0.18]'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-semibold text-slate-100">
                          {svc.name}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {svc.durationMins} min
                        </p>
                      </div>
                      <span className="font-mono-num text-xs font-semibold text-emerald-400 tabular-nums">
                        {svc.priceRange}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedServiceId('__custom__');
                    setPickedSlot(null);
                  }}
                  className={`w-full text-left rounded-xl p-3 border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    selectedServiceId === '__custom__'
                      ? 'bg-sky-500/15 border-sky-400/45 shadow-[0_0_16px_-6px_rgba(56,189,248,0.45)]'
                      : 'bg-[#090B12]/70 border-dashed border-white/[0.16] hover:border-[#00E5FF]/45'
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold text-sky-200 inline-flex items-center gap-1.5">
                      <Plus className="w-3.5 h-3.5" />
                      Custom Appointment
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Set any title, duration &amp; price
                    </p>
                  </div>
                  <span className="font-mono-num text-xs font-semibold text-slate-300 tabular-nums">
                    {selectedServiceId === '__custom__' && Number(customAptPrice) > 0
                      ? `$${customAptPrice}`
                      : 'Custom'}
                  </span>
                </button>
                {selectedServiceId === '__custom__' && (
                  <div className="rounded-xl bg-[#090B12]/90 border border-sky-400/30 p-3 space-y-2.5">
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider text-sky-200 mb-1">
                        Appointment Title
                      </label>
                      <input
                        type="text"
                        value={customAptName}
                        onChange={(e) => setCustomAptName(e.target.value)}
                        placeholder={isHQ ? 'e.g. Custom Agency Walkthrough' : 'e.g. Custom Inspection / Quote'}
                        className="w-full os-input px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                          Duration (mins)
                        </label>
                        <select
                          value={customAptDuration}
                          onChange={(e) => {
                            setCustomAptDuration(Number(e.target.value));
                            setPickedSlot(null);
                          }}
                          className="w-full os-input px-2.5 py-1.5 font-mono-num text-xs"
                        >
                          {DURATION_OPTIONS.map((d) => (
                            <option key={d} value={d}>
                              {d} min
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                          Price ($)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={customAptPrice}
                          onChange={(e) => setCustomAptPrice(e.target.value)}
                          placeholder="0"
                          className="w-full os-input px-2.5 py-1.5 font-mono-num text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div>
              <label className="text-[11px] text-slate-400 mb-1 block">
                Notes / Context for Appointment
              </label>
              <textarea
                rows={2}
                value={bookNotes}
                onChange={(e) => setBookNotes(e.target.value)}
                placeholder="Goals, access code, vehicle model, or topics to cover..."
                className="w-full os-input px-3 py-2 text-xs resize-none"
              />
            </div>

            {integration.googleCalendar.connected && (
              <div className="flex items-center justify-between rounded-xl bg-sky-500/10 border border-sky-400/25 px-3 py-2.5 text-xs text-sky-100">
                <span className="inline-flex items-center gap-1.5">
                  <Video className="w-3.5 h-3.5 text-sky-300" />
                  Attach Google Meet link
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={includeMeet}
                  aria-label="Attach Google Meet link"
                  onClick={() => setIncludeMeet((v) => !v)}
                  className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors cursor-pointer ${
                    includeMeet
                      ? 'bg-blue-600 border-sky-400/50'
                      : 'bg-white/10 border-white/10'
                  }`}
                >
                  <motion.span
                    layout
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                    className={`pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow my-auto ${
                      includeMeet ? 'ml-[18px]' : 'ml-[2px]'
                    }`}
                  />
                </button>
              </div>
            )}

            {bookErr && (
              <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
                {bookErr}
              </p>
            )}

            <button
              type="submit"
              disabled={bookingBusy || !pickedSlot}
              className={`w-full py-2.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                bookingBusy || !pickedSlot
                  ? 'bg-white/[0.06] border border-white/[0.12] text-slate-300 cursor-not-allowed'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_4px_16px_-2px_rgba(16,185,129,0.45)] cursor-pointer'
              }`}
            >
              <CalendarCheck2 className="w-4 h-4" />
              {bookingBusy
                ? 'Booking...'
                : pickedSlot
                ? `Confirm for ${pickedSlot.label}`
                : 'Select an Open Time Slot →'}
            </button>
          </form>

          {/* Right 7 cols: Conflict-Free Date & Time Picker + Post-Book Prep Actions */}
          <div className="lg:col-span-7 space-y-4">
            <div className="os-panel p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-bold tracking-tight text-slate-100">
                    2. Pick Conflict-Free Date &amp; Slot
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Respects your {rule.bufferMins}m prep buffer and existing bookings automatically.
                  </p>
                </div>
                <input
                  type="date"
                  value={bookDate}
                  onChange={(e) => {
                    setBookDate(e.target.value);
                    setPickedSlot(null);
                  }}
                  className="os-input rounded-xl px-3 py-1.5 font-mono-num text-xs"
                />
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {dateChoices.map((d) => (
                  <motion.button
                    key={d.dateStr}
                    whileTap={{ scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                    type="button"
                    onClick={() => {
                      setBookDate(d.dateStr);
                      setPickedSlot(null);
                    }}
                    className={`rounded-xl p-2 text-center border transition-colors cursor-pointer ${
                      bookDate === d.dateStr
                        ? 'bg-sky-500/15 border-[#38BDF8]/55 text-white'
                        : 'bg-[#07080C] border-white/[0.07] text-slate-400 hover:border-white/[0.15] hover:text-slate-200'
                    }`}
                  >
                    <p className="text-[11px] font-semibold">{d.label}</p>
                    <p className="font-mono-num text-[10px] opacity-80 tabular-nums">
                      {d.sub}
                    </p>
                  </motion.button>
                ))}
              </div>

              {openSlots.length === 0 ? (
                <div className="rounded-xl bg-[#07080C] border border-white/[0.06] p-6 text-center space-y-2">
                  <p className="text-xs text-slate-400">
                    No open slots available on {bookDate}.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenAvailabilityDrawer}
                    className="px-3 py-1.5 rounded-lg pd-btn-secondary text-xs text-sky-300 cursor-pointer"
                  >
                    Adjust Weekly Availability Rules
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-[260px] overflow-y-auto pr-1">
                  {openSlots.map((slot) => {
                    const active = pickedSlot?.startsAt === slot.startsAt;
                    return (
                      <motion.button
                        key={slot.startsAt}
                        whileTap={{ scale: 0.96 }}
                        transition={{ type: 'spring', stiffness: 460, damping: 30 }}
                        type="button"
                        onClick={() => setPickedSlot(slot)}
                        className={`py-2.5 px-2 rounded-xl border font-mono-num text-xs tabular-nums transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300 font-semibold'
                            : 'bg-[#07080C] border-white/[0.07] text-slate-200 hover:border-[#38BDF8]/40'
                        }`}
                      >
                        {slot.label}
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Look Busy Mode Quick Card */}
            <div className="os-panel p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shrink-0 mt-0.5">
                    <Flame className="w-4 h-4 text-sky-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-sm font-bold text-slate-100">
                        Look Busy Mode
                      </h3>
                      <span
                        className={`text-[10px] font-mono-num px-2 py-0.5 rounded-full border ${
                          lookBusyEnabled
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : 'bg-white/[0.04] border-white/10 text-slate-400'
                        }`}
                      >
                        {lookBusyEnabled
                          ? `Active · Showing ${lookBusyVisiblePct}%`
                          : 'Off · Showing 100%'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Hides a consistent portion of open slots on your public booking page so your schedule looks in demand.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={lookBusyEnabled}
                  aria-label="Toggle Look Busy mode"
                  onClick={() => handleToggleLookBusy(!lookBusyEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    lookBusyEnabled
                      ? 'bg-emerald-500 border-emerald-400'
                      : 'bg-[#07080C] border-white/20'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                      lookBusyEnabled ? 'translate-x-5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-400">Public slots shown</span>
                    <span className="font-mono-num font-semibold text-sky-300 tabular-nums">
                      Show {lookBusyVisiblePct}% of open slots
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    step={5}
                    value={lookBusyVisiblePct}
                    onChange={(e) => handleChangeLookBusyPct(Number(e.target.value))}
                    className="w-full accent-sky-400 cursor-pointer"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setSubPage('links')}
                  className="px-3 py-1.5 rounded-xl pd-btn-secondary text-[11px] font-medium text-sky-300 shrink-0 cursor-pointer"
                >
                  Full Preview →
                </button>
              </div>

              <div className="rounded-xl bg-[#07080C]/80 border border-white/[0.08] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400">
                  Public page preview for{' '}
                  <span className="font-mono-num text-slate-200">{bookDate}</span>:
                </span>
                {openSlots.length === 0 ? (
                  <span className="text-slate-500 font-mono-num">
                    0 open slots on this date
                  </span>
                ) : (
                  <span className="font-mono-num inline-flex items-center gap-2 tabular-nums">
                    <span className="text-emerald-300 inline-flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {bookDateLookBusyPreview.visible.length} shown
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-400 inline-flex items-center gap-1">
                      <EyeOff className="w-3 h-3" />
                      {bookDateLookBusyPreview.hidden.length} hidden
                    </span>
                    <span className="text-slate-600">
                      (of {openSlots.length} open)
                    </span>
                  </span>
                )}
              </div>
            </div>

            {/* Service-Area Geofencing, Neighborhood Cluster Mode & Reschedule Window */}
            {!isHQ && (
              <div className="os-panel p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-100">
                      Service-Area Geofencing &amp; Cluster Mode
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Control which postal/ZIP prefixes can book directly, charge out-of-area travel fees, and cluster open slots near existing booked neighborhoods.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={Boolean(rule.clusterModeEnabled)}
                    onClick={() => {
                      const next = !rule.clusterModeEnabled;
                      dataService.saveAvailabilityRule({
                        ...rule,
                        clusterModeEnabled: next,
                      });
                      pushToast({
                        title: next
                          ? 'Neighborhood Cluster Mode Enabled'
                          : 'Neighborhood Cluster Mode Off',
                      });
                    }}
                    className="inline-flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer shrink-0"
                  >
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border transition-colors ${
                        rule.clusterModeEnabled
                          ? 'bg-emerald-500 border-emerald-400/50'
                          : 'bg-white/10 border-white/10'
                      }`}
                    >
                      <motion.span
                        layout
                        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                        className={`pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow my-auto ${
                          rule.clusterModeEnabled ? 'ml-[18px]' : 'ml-[2px]'
                        }`}
                      />
                    </span>
                    <span>Smart Cluster Mode</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Allowed Postal / ZIP Prefixes (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={(rule.serviceAreaPrefixes || []).join(', ')}
                      onChange={(e) => {
                        const list = e.target.value
                          .split(',')
                          .map((s) => s.trim().toUpperCase())
                          .filter(Boolean);
                        dataService.saveAvailabilityRule({
                          ...rule,
                          serviceAreaPrefixes: list,
                        });
                      }}
                      placeholder="e.g. T2P, T2S, T3A (blank = allow all)"
                      className="w-full os-input rounded-xl px-3 py-2 text-xs uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Out-of-Area Behavior
                    </label>
                    <select
                      value={rule.outOfAreaBehavior || 'travel_fee'}
                      onChange={(e) => {
                        dataService.saveAvailabilityRule({
                          ...rule,
                          outOfAreaBehavior: e.target.value as
                            | 'block'
                            | 'travel_fee'
                            | 'waitlist',
                        });
                        pushToast({ title: 'Out-of-area rule saved' });
                      }}
                      className="w-full os-input rounded-xl px-3 py-2 text-xs"
                    >
                      <option value="travel_fee">Add Travel Fee</option>
                      <option value="waitlist">Send to Waitlist</option>
                      <option value="block">Block Booking</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Travel Fee ($)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={rule.travelFeeAmount ?? 35}
                        onChange={(e) =>
                          dataService.saveAvailabilityRule({
                            ...rule,
                            travelFeeAmount: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full os-input rounded-xl px-2.5 py-2 font-mono-num text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Reschedule (h)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={168}
                        value={rule.rescheduleWindowHours ?? 24}
                        onChange={(e) =>
                          dataService.saveAvailabilityRule({
                            ...rule,
                            rescheduleWindowHours: Math.max(
                              1,
                              Number(e.target.value) || 24
                            ),
                          })
                        }
                        className="w-full os-input rounded-xl px-2.5 py-2 font-mono-num text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {lastBooked && (
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-300 font-semibold text-sm">
                    <CheckCircle2 className="w-5 h-5" />
                    Confirmed: {lastBooked.customerName} — {lastBooked.serviceName}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPrepId(lastBooked.id);
                      setSubPage('prep');
                    }}
                    className="px-3 py-1.5 rounded-xl os-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    Prepare for This Appointment →
                  </button>
                </div>

                {confirmSmsDraft && (
                  <div className="rounded-xl bg-[#07080C]/85 border border-white/[0.08] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs text-slate-300 flex-1">
                      <span className="text-[10px] font-mono-num uppercase text-sky-300 block mb-0.5">
                        Confirmation SMS Draft
                      </span>
                      {confirmSmsDraft}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(confirmSmsDraft);
                        pushToast({ title: 'Confirmation SMS copied' });
                      }}
                      className="px-3 py-1.5 rounded-lg pd-btn-secondary text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      Copy SMS
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* PAGE 2: APPOINTMENT PREPARATION WORKSPACE                        */}
      {/* ================================================================ */}
      {subPage === 'prep' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 4 cols: Upcoming Appointments Selector */}
          <div className="lg:col-span-4 os-panel p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-100">
                {entityLabelPlural} ({filteredPrepAppointments.length})
              </h2>
              <button
                type="button"
                onClick={openNewAppointmentModal}
                className="text-xs text-sky-300 hover:text-sky-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                New
              </button>
            </div>

            <input
              type="text"
              value={prepSearch}
              onChange={(e) => setPrepSearch(e.target.value)}
              placeholder="Search contact or service..."
              className="os-input w-full rounded-xl px-3 py-2 text-xs"
            />

            {filteredPrepAppointments.length === 0 ? (
              <div className="rounded-xl bg-[#07080C]/60 border border-dashed border-white/10 p-6 text-center space-y-2.5">
                <p className="text-xs text-slate-400">
                  No upcoming or past appointments to prepare for yet.
                </p>
                <button
                  type="button"
                  onClick={() => setSubPage('book')}
                  className="os-btn-primary px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Book Your First Appointment
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {filteredPrepAppointments.map((apt) => {
                  const selected = activePrepApt?.id === apt.id;
                  const checklist = apt.prepChecklist ?? [];
                  const doneCount = checklist.filter((i) => i.done).length;
                  return (
                    <button
                      key={apt.id}
                      type="button"
                      onClick={() => setSelectedPrepId(apt.id)}
                      className={`w-full text-left rounded-xl p-3 border transition-colors cursor-pointer space-y-1.5 ${
                        selected
                          ? 'bg-sky-500/15 border-sky-400/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                          : 'bg-[#07080C]/60 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-100 truncate">
                          {apt.customerName}
                        </p>
                        <span
                          className={`text-[9px] font-mono-num uppercase px-2 py-0.5 rounded-full border ${
                            STATUS_STYLE[apt.status]
                          }`}
                        >
                          {apt.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {apt.serviceName}
                      </p>
                      <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-500">
                        <span>
                          {new Date(apt.startsAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                        {checklist.length > 0 && (
                          <span className="text-emerald-400">
                            {doneCount}/{checklist.length} prepped
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right 8 cols: Preparation Checklist, Notes, History & AI Brief */}
          <div className="lg:col-span-8">
            {!activePrepApt ? (
              <div className="os-panel p-10 text-center space-y-3">
                <ClipboardCheck className="w-8 h-8 text-sky-400 mx-auto" />
                <h3 className="font-display text-base font-bold text-slate-100">
                  Ready When You Book
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Select an appointment to review customer history, complete your preparation checklist, write prep notes, and generate talking points before you meet.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Summary & Quick Actions Card */}
                <div className="os-panel p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-mono-num uppercase tracking-wider text-sky-300">
                        {new Date(activePrepApt.startsAt).toLocaleString([], {
                          weekday: 'long',
                          month: 'short',
                          day: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </p>
                      <h2 className="font-display text-xl font-bold text-slate-50 mt-0.5">
                        {activePrepApt.customerName}
                      </h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {activePrepApt.serviceName} ·{' '}
                        <span className="font-mono-num text-emerald-400">
                          ${activePrepApt.price}
                        </span>
                        {activePrepApt.customerPhone
                          ? ` · ${activePrepApt.customerPhone}`
                          : ''}
                      </p>
                    </div>

                    <select
                      value={activePrepApt.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value as AppointmentStatus;
                        dataService.updateAppointmentStatus(
                          activePrepApt.id,
                          nextStatus
                        );
                        if (
                          nextStatus === 'cancelled' &&
                          integration.googleCalendar.connected &&
                          integration.googleCalendar.twoWaySync &&
                          activePrepApt.googleEventId
                        ) {
                          void pushCalendarDelete(
                            tenant.id,
                            activePrepApt.googleEventId,
                            integration.googleCalendar.selectedCalendarId
                          );
                        }
                        pushToast({ title: 'Appointment status updated' });
                      }}
                      className="os-input rounded-xl px-3 py-1.5 text-xs"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="pending">Pending</option>
                      <option value="completed">Completed</option>
                      <option value="no_show">No-Show</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>

                  {activePrepApt.location && (
                    <div className="rounded-xl bg-[#07080C]/80 border border-white/10 px-3.5 py-2 text-xs text-slate-200 flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span>{activePrepApt.location}</span>
                    </div>
                  )}

                  {activePrepApt.notes && (
                    <div className="rounded-xl bg-[#07080C]/80 border border-white/10 px-3.5 py-2.5 text-xs text-slate-300">
                      <span className="text-[10px] font-mono-num uppercase text-slate-500 block mb-0.5">
                        Booking Notes
                      </span>
                      {activePrepApt.notes}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {activePrepApt.meetLink && (
                      <a
                        href={activePrepApt.meetLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-semibold text-emerald-300 inline-flex items-center gap-1.5"
                      >
                        <Video className="w-3.5 h-3.5" />
                        Join Google Meet
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        routeCtx?.openDialer({
                          phone: activePrepApt.customerPhone,
                          contactName: activePrepApt.customerName,
                          conversationId: activePrepApt.conversationId,
                        })
                      }
                      className="pd-btn-secondary px-3 py-1.5 rounded-xl text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-400" />
                      Call Contact
                    </button>
                    {activePrepApt.conversationId && (
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate?.('inbox', activePrepApt.conversationId)
                        }
                        className="pd-btn-secondary px-3 py-1.5 rounded-xl text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                        Open Chat Thread
                      </button>
                    )}
                    {activePrepApt.customerEmail && (
                      <button
                        type="button"
                        disabled={sendingReminder}
                        onClick={() =>
                          void handleSendPrepGmailReminder(activePrepApt)
                        }
                        className="pd-btn-secondary px-3 py-1.5 rounded-xl text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Mail className="w-3.5 h-3.5 text-sky-400" />
                        {sendingReminder ? 'Sending...' : 'Send Gmail Reminder'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Prep Checklist + Notes Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Checklist */}
                  <div className="os-panel p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-slate-100 flex items-center gap-1.5">
                        <ClipboardCheck className="w-4 h-4 text-emerald-400" />
                        Prep Checklist
                      </h3>
                      {(activePrepApt.prepChecklist?.length ?? 0) === 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            dataService.initStandardAppointmentPrep(
                              activePrepApt.id,
                              isHQ
                            )
                          }
                          className="text-[11px] text-sky-300 hover:underline cursor-pointer"
                        >
                          + Load Standard Checklist
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {(activePrepApt.prepChecklist ?? []).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-[#07080C]/80 border border-white/10 px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              dataService.toggleAppointmentPrepItem(
                                activePrepApt.id,
                                item.id
                              )
                            }
                            className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer"
                          >
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                item.done
                                  ? 'bg-emerald-500 border-emerald-500 text-slate-950'
                                  : 'border-white/25'
                              }`}
                            >
                              {item.done && <Check className="w-3 h-3" />}
                            </span>
                            <span
                              className={`text-xs truncate ${
                                item.done
                                  ? 'line-through text-slate-500'
                                  : 'text-slate-200'
                              }`}
                            >
                              {item.text}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              dataService.removeAppointmentPrepItem(
                                activePrepApt.id,
                                item.id
                              )
                            }
                            aria-label="Remove checklist item"
                            className="text-slate-500 hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newPrepItem.trim()) return;
                        dataService.addAppointmentPrepItem(
                          activePrepApt.id,
                          newPrepItem
                        );
                        setNewPrepItem('');
                      }}
                      className="flex gap-2 pt-1"
                    >
                      <input
                        type="text"
                        value={newPrepItem}
                        onChange={(e) => setNewPrepItem(e.target.value)}
                        placeholder="Add prep item..."
                        className="os-input flex-1 rounded-xl px-3 py-1.5 text-xs"
                      />
                      <button
                        type="submit"
                        className="os-btn-primary px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                    </form>
                  </div>

                  {/* Notes & Conversation Context */}
                  <div className="os-panel p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-sm font-bold text-slate-100">
                        Your Preparation Notes
                      </h3>
                      {notesSavedAt && (
                        <span className="text-[10px] text-emerald-400 font-mono-num">
                          {notesSavedAt}
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={5}
                      value={activePrepApt.prepNotes || ''}
                      onChange={(e) => {
                        dataService.updateAppointmentPrepNotes(
                          activePrepApt.id,
                          e.target.value
                        );
                        setNotesSavedAt('Saved');
                        window.setTimeout(() => setNotesSavedAt(''), 1400);
                      }}
                      placeholder="Write talking points, questions, equipment needed, or client details before the appointment..."
                      className="os-input w-full rounded-xl p-3 text-xs resize-none"
                    />
                    {linkedMessages.length > 0 && (
                      <div className="rounded-xl bg-[#07080C]/60 border border-white/10 p-3 space-y-1">
                        <p className="text-[10px] font-mono-num uppercase text-slate-500">
                          Latest Message From Thread
                        </p>
                        <p className="text-xs text-slate-300 line-clamp-2">
                          {linkedMessages[linkedMessages.length - 1]?.body}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* AI Appointment Brief */}
                <div
                  className={`os-panel p-5 space-y-3 transition-all ${
                    generatingBrief ? 'hq-ai-breathing' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-semibold tracking-[-0.02em] text-slate-100 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-[#38BDF8]" />
                        AI Pre-Appointment Brief &amp; Talking Points
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Generates a structured call/job game plan from your booking details and chat history.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={generatingBrief}
                      onClick={() => void handleGeneratePrepBrief(activePrepApt)}
                      className="px-3.5 py-2 rounded-xl os-btn-primary disabled:opacity-50 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {generatingBrief ? 'Generating...' : 'Generate Prep Brief'}
                    </button>
                  </div>

                  {activePrepApt.prepBrief && (
                    <pre className="whitespace-pre-wrap font-sans text-xs text-slate-200 bg-[#07080C] border border-white/[0.07] rounded-xl p-4 leading-relaxed">
                      {activePrepApt.prepBrief}
                    </pre>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* PAGE 3: BOOKING LINKS, SERVICES & AVAILABILITY                   */}
      {/* ================================================================ */}
      {subPage === 'links' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 5 cols: Shareable URLs + Appointment Types + Rules Button */}
          <div className="lg:col-span-5 space-y-4">
            <div className="os-panel p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-100 flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-sky-400" />
                  Shareable Public Booking Link
                </h2>
                <a
                  href={publicUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-sky-300 hover:underline inline-flex items-center gap-1"
                >
                  Open
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={publicUrl}
                  className="os-input flex-1 rounded-xl px-3 py-2 font-mono-num text-xs text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(publicUrl);
                    setCopiedPublicUrl(true);
                    pushToast({ title: 'Public booking URL copied' });
                    window.setTimeout(() => setCopiedPublicUrl(false), 1800);
                  }}
                  className="os-btn-primary px-3 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedPublicUrl ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy
                </button>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    const iframeCode = `<iframe src="${publicUrl}" width="100%" height="680" style="border:0;border-radius:16px;"></iframe>`;
                    void navigator.clipboard?.writeText(iframeCode);
                    setCopiedEmbed(true);
                    pushToast({ title: 'Embed HTML snippet copied' });
                    window.setTimeout(() => setCopiedEmbed(false), 1800);
                  }}
                  className="pd-btn-secondary px-3 py-1.5 rounded-xl text-xs text-slate-200 cursor-pointer"
                >
                  {copiedEmbed ? 'Embed Copied!' : 'Copy Website Embed Code'}
                </button>
                <button
                  type="button"
                  onClick={onOpenAvailabilityDrawer}
                  className="pd-btn-secondary px-3 py-1.5 rounded-xl text-xs text-sky-300 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Weekly Hours & Buffers
                </button>
              </div>
            </div>

            {/* Look Busy (Scarcity Mode) Settings + Live Sample Day Preview */}
            <div className="os-panel p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shrink-0 mt-0.5">
                    <Flame className="w-4 h-4 text-sky-400" />
                  </div>
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-100">
                      Look Busy Mode
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Deterministically hides a portion of open slots on your public booking link so your calendar looks in demand. Always keeps at least 1–2 slots visible.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={lookBusyEnabled}
                  aria-label="Enable Look Busy mode"
                  onClick={() => handleToggleLookBusy(!lookBusyEnabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    lookBusyEnabled
                      ? 'bg-emerald-500 border-emerald-400'
                      : 'bg-[#07080C] border-white/20'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                      lookBusyEnabled ? 'translate-x-5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">
                    Open Slots Shown
                  </span>
                  <span className="font-mono-num text-sky-300 font-semibold">
                    Show {lookBusyVisiblePct}% of open slots
                  </span>
                </div>
                <input
                  type="range"
                  min={40}
                  max={100}
                  step={5}
                  value={lookBusyVisiblePct}
                  onChange={(e) => handleChangeLookBusyPct(Number(e.target.value))}
                  className="w-full accent-sky-500 cursor-pointer"
                />
                <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-500">
                  <span>40% (Busiest)</span>
                  <span>60% (Balanced)</span>
                  <span>100% (All Open)</span>
                </div>
              </div>

              {/* Sample Day Live Preview */}
              <div className="rounded-xl bg-[#07080C]/85 border border-white/10 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold text-slate-200">
                    Sample Day Preview ({sampleDayPreview.date.label},{' '}
                    {sampleDayPreview.date.sub})
                  </p>
                  {sampleDayPreview.rawSlots.length > 0 && (
                    <span className="text-[10px] font-mono-num inline-flex items-center gap-1.5">
                      <span className="text-emerald-300">
                        {sampleDayPreview.visibleCount} shown
                      </span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-400">
                        {sampleDayPreview.hiddenCount} hidden
                      </span>
                    </span>
                  )}
                </div>

                {sampleDayPreview.rawSlots.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    No open slots in the next 8 days. Adjust weekly hours to preview Look Busy filtering.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {sampleDayPreview.rawSlots.map((slot) => {
                      const isHidden = sampleDayPreview.hiddenSet.has(slot.startsAt);
                      return (
                        <span
                          key={slot.startsAt}
                          className={`px-2 py-1 rounded-lg border font-mono-num text-[10px] inline-flex items-center gap-1 ${
                            isHidden
                              ? 'bg-white/[0.02] border-white/5 text-slate-500 line-through opacity-60'
                              : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          }`}
                        >
                          {isHidden ? (
                            <EyeOff className="w-2.5 h-2.5" />
                          ) : (
                            <Eye className="w-2.5 h-2.5" />
                          )}
                          {slot.label}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Bookable Appointment Types Manager */}
            <div className="os-panel p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-100">
                Bookable Appointment Types
              </h3>
              <div className="space-y-2">
                {tenant.services.map((svc) => (
                  <div
                    key={svc.id}
                    className="rounded-xl bg-[#07080C]/80 border border-white/10 px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-100 truncate">
                        {svc.name}
                      </p>
                      <p className="text-[11px] font-mono-num text-slate-400">
                        {svc.durationMins}m · {svc.priceRange}
                        {svc.depositAmount
                          ? ` · $${svc.depositAmount} deposit`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveBookableService(svc.id)}
                      aria-label={`Remove ${svc.name}`}
                      className="text-slate-500 hover:text-red-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddBookableService}
                className="space-y-2 pt-2 border-t border-white/10"
              >
                <input
                  type="text"
                  required
                  value={newSvcName}
                  onChange={(e) => setNewSvcName(e.target.value)}
                  placeholder="New appointment type (e.g. 20-Min Strategy Call)"
                  className="os-input w-full rounded-xl px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={newSvcDuration}
                    onChange={(e) => setNewSvcDuration(e.target.value)}
                    className="os-input rounded-xl px-2.5 py-2 font-mono-num text-xs"
                  >
                    <option value="15">15 min</option>
                    <option value="30">30 min</option>
                    <option value="60">60 min</option>
                    <option value="90">90 min</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={newSvcPrice}
                    onChange={(e) => setNewSvcPrice(e.target.value)}
                    placeholder="Price ($)"
                    className="os-input rounded-xl px-2.5 py-2 font-mono-num text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={newSvcDeposit}
                    onChange={(e) => setNewSvcDeposit(e.target.value)}
                    placeholder="Deposit ($)"
                    className="os-input rounded-xl px-2.5 py-2 font-mono-num text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="os-btn-primary w-full py-2 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  + Add Appointment Type
                </button>
              </form>
            </div>
          </div>

          {/* Right 7 cols: Live Public Booking Page Preview */}
          <div className="lg:col-span-7 os-panel p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-slate-200">
                Live Public Booking Preview (`/book/{publicBookingSlug}`)
              </p>
              <span className="text-[10px] font-mono-num text-emerald-400">
                Live Synced
              </span>
            </div>
            <PublicBookingFlow slug={publicBookingSlug} embedded />
          </div>
        </div>
      )}

      {/* ================================================================ */}
      {/* IN-APP NEW APPOINTMENT / BOOKED JOB SLIDE-OVER MODAL             */}
      {/* ================================================================ */}
      <AnimatePresence>
        {newAptOpen && (
          <div
            className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-md flex justify-end"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setNewAptOpen(false);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, x: 32 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 32 }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className="w-full max-w-lg h-full bg-[#11131D]/90 backdrop-blur-2xl border-l border-white/[0.1] shadow-[inset_1px_0_0_rgba(255,255,255,0.06),0_24px_64px_rgba(0,0,0,0.7)] flex flex-col overflow-hidden"
            >
              {/* Slide-over Header */}
              <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-50 flex items-center gap-2">
                    <CalendarPlus className="w-4 h-4 text-sky-400" />
                    New {entityLabel}
                  </h2>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Runs live overlap &amp; buffer checks and syncs to your upcoming schedule.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNewAptOpen(false)}
                  aria-label="Close new appointment panel"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Slide-over Body */}
              <form
                onSubmit={(e) => void handleCreateManualAppointment(e)}
                className="flex-1 overflow-y-auto px-6 py-5 space-y-4"
              >
                {/* Contact Mode Switcher */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Customer / Contact
                    </label>
                    <div className="inline-flex rounded-lg bg-[#07080C] border border-white/10 p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setModalContactMode('existing')}
                        disabled={searchableContacts.length === 0}
                        className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                          modalContactMode === 'existing'
                            ? 'bg-gradient-to-b from-sky-500 to-blue-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Users className="w-3 h-3" />
                        Existing ({searchableContacts.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setModalContactMode('new')}
                        className={`px-2.5 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer ${
                          modalContactMode === 'new'
                            ? 'bg-gradient-to-b from-sky-500 to-blue-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <UserPlus className="w-3 h-3" />
                        New Contact
                      </button>
                    </div>
                  </div>

                  {modalContactMode === 'existing' && searchableContacts.length > 0 ? (
                    <div className="space-y-2">
                      {modalSelectedContact ? (
                        <div className="rounded-xl bg-sky-500/15 border border-sky-400/40 px-3.5 py-2.5 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-100 truncate">
                              {modalSelectedContact.name}
                            </p>
                            <p className="text-[11px] font-mono-num text-slate-300 truncate">
                              {modalSelectedContact.phone}
                              {modalSelectedContact.email
                                ? ` · ${modalSelectedContact.email}`
                                : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setModalSelectedContact(null)}
                            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[11px] text-slate-200 cursor-pointer shrink-0"
                          >
                            Change
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={modalContactSearch}
                              onChange={(e) => setModalContactSearch(e.target.value)}
                              placeholder="Search contacts by name, phone, or email..."
                              className="os-input w-full rounded-xl pl-8 pr-3 py-2 text-xs"
                            />
                          </div>
                          <div className="rounded-xl bg-[#07080C]/80 border border-white/10 max-h-40 overflow-y-auto divide-y divide-white/5">
                            {filteredModalContacts.length === 0 ? (
                              <div className="p-3 text-center space-y-2">
                                <p className="text-[11px] text-slate-400">
                                  No matching contacts found.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setModalContactMode('new');
                                    setModalName(modalContactSearch.trim());
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-400/40 text-[11px] text-sky-200 cursor-pointer"
                                >
                                  + Create &ldquo;{modalContactSearch.trim() || 'New Contact'}&rdquo;
                                </button>
                              </div>
                            ) : (
                              filteredModalContacts.map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => setModalSelectedContact(c)}
                                  className="w-full text-left px-3 py-2 hover:bg-sky-500/15 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                                >
                                  <div className="min-w-0">
                                    <p className="text-xs font-medium text-slate-100 truncate">
                                      {c.name}
                                    </p>
                                    <p className="text-[10px] font-mono-num text-slate-400 truncate">
                                      {c.phone || 'No phone'}
                                      {c.email ? ` · ${c.email}` : ''}
                                    </p>
                                  </div>
                                  <span className="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-white/5 text-slate-400 shrink-0">
                                    {c.sourceLabel}
                                  </span>
                                </button>
                              ))
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        required
                        value={modalName}
                        onChange={(e) => setModalName(e.target.value)}
                        placeholder="Customer full name *"
                        className="os-input w-full rounded-xl px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="tel"
                          required
                          value={modalPhone}
                          onChange={(e) => setModalPhone(e.target.value)}
                          placeholder="Phone number *"
                          className="os-input w-full rounded-xl px-3 py-2 font-mono-num text-xs"
                        />
                        <input
                          type="email"
                          value={modalEmail}
                          onChange={(e) => setModalEmail(e.target.value)}
                          placeholder="Email (optional)"
                          className="os-input w-full rounded-xl px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Service / Appointment Type */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    {isHQ ? 'Appointment / Demo Type' : 'Service Type'}
                  </label>
                  <select
                    value={modalServiceId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setModalServiceId(nextId);
                      const nextSvc = tenant.services.find((s) => s.id === nextId);
                      if (nextSvc) {
                        setModalDuration(nextSvc.durationMins);
                      }
                    }}
                    className="os-input w-full rounded-xl px-3 py-2 text-xs"
                  >
                    {tenant.services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.durationMins} min · {s.priceRange})
                      </option>
                    ))}
                    <option value="__custom__">+ Custom appointment...</option>
                  </select>
                </div>

                {modalServiceId === '__custom__' && (
                  <div className="rounded-xl bg-[#090B12]/90 border border-sky-400/30 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-sky-200 mb-1">
                        Custom Appointment Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={modalCustomName}
                        onChange={(e) => setModalCustomName(e.target.value)}
                        placeholder={isHQ ? 'e.g. Custom Partner Call' : 'e.g. Custom Site Visit'}
                        className="os-input w-full rounded-lg px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        Price ($)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={modalCustomPrice}
                        onChange={(e) => setModalCustomPrice(e.target.value)}
                        placeholder="0"
                        className="os-input w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                      />
                    </div>
                  </div>
                )}

                {/* Date, Time & Duration */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={modalDate}
                      onChange={(e) => setModalDate(e.target.value)}
                      className="os-input w-full rounded-xl px-2.5 py-2 font-mono-num text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Start Time *
                    </label>
                    <input
                      type="time"
                      required
                      value={modalTime}
                      onChange={(e) => setModalTime(e.target.value)}
                      className="os-input w-full rounded-xl px-2.5 py-2 font-mono-num text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Duration
                    </label>
                    <select
                      value={modalDuration}
                      onChange={(e) => setModalDuration(Number(e.target.value))}
                      className="os-input w-full rounded-xl px-2.5 py-2 font-mono-num text-xs"
                    >
                      {DURATION_OPTIONS.map((mins) => (
                        <option key={mins} value={mins}>
                          {mins} min
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Status */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                    Status
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setModalStatus('confirmed')}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        modalStatus === 'confirmed'
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-[#07080C] border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Confirmed
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalStatus('pending')}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        modalStatus === 'pending'
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                          : 'bg-[#07080C] border-white/10 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Pending
                    </button>
                  </div>
                </div>

                {/* Location */}
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Location / Address (Optional)
                  </label>
                  <div className="relative">
                    <MapPin className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={modalLocation}
                      onChange={(e) => setModalLocation(e.target.value)}
                      placeholder={
                        isHQ
                          ? 'Google Meet, phone call, or office address...'
                          : 'Service address, driveway, or shop bay...'
                      }
                      className="os-input w-full rounded-xl pl-8 pr-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Notes (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={modalNotes}
                    onChange={(e) => setModalNotes(e.target.value)}
                    placeholder="Gate code, vehicle/job scope, special requests..."
                    className="os-input w-full rounded-xl px-3 py-2 text-xs resize-none"
                  />
                </div>

                {integration.googleCalendar.connected && (
                  <div className="flex items-center justify-between rounded-xl bg-sky-500/10 border border-sky-400/25 px-3.5 py-2.5 text-xs text-sky-200">
                    <span className="inline-flex items-center gap-1.5">
                      <Video className="w-3.5 h-3.5" />
                      Attach Google Meet link
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={modalAttachMeet}
                      aria-label="Attach Google Meet link"
                      onClick={() => setModalAttachMeet((v) => !v)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                        modalAttachMeet
                          ? 'bg-sky-500 border-sky-400'
                          : 'bg-[#07080C] border-white/20'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                          modalAttachMeet ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                )}

                {modalError && (
                  <div className="rounded-xl bg-red-500/10 border border-red-500/35 px-3.5 py-2.5 text-xs text-red-300">
                    {modalError}
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2 border-t border-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => setNewAptOpen(false)}
                    className="pd-btn-secondary px-4 py-2 rounded-xl text-xs font-medium text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={modalSubmitting}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CalendarCheck2 className="w-4 h-4" />
                    {modalSubmitting
                      ? 'Saving...'
                      : `Create ${entityLabel}`}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
