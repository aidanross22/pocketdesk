'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarCheck2,
  Clock,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  Video,
  Mail,
  Copy,
  Check,
  ExternalLink,
  MapPin,
  AlertTriangle,
} from 'lucide-react';
import { PocketDeskLogo, PocketDeskWordmark } from '@/components/ui/PocketDeskLogo';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import { evaluateServiceArea } from '@/lib/bookingSlots';
import { buildPortalUrl } from '@/lib/domains';
import { Appointment, ServiceOffering, Tenant } from '@/types/pocketdesk';

interface PublicBookingFlowProps {
  slug: string;
  embedded?: boolean;
  onCompleted?: () => void;
}

export function PublicBookingFlow({
  slug,
  embedded = false,
  onCompleted,
}: PublicBookingFlowProps) {
  const { db, pushToast } = usePocketDesk();

  const tenant: Tenant | undefined = useMemo(() => {
    if (slug === 'pocket-desk' || slug === 'hq') {
      return db.tenants.find((t) => t.id === 'hq') ?? db.tenants[0];
    }
    return db.tenants.find((t) => t.slug === slug || t.id === slug);
  }, [db.tenants, slug]);

  const isHQDemo = tenant?.id === 'hq';

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedServiceOverride, setSelectedServiceOverride] =
    useState<ServiceOffering | null>(null);
  const selectedService: ServiceOffering | undefined =
    selectedServiceOverride ?? tenant?.services[0];

  // Next 6 days
  const upcomingDates = useMemo(() => {
    const arr: { dateStr: string; label: string; sub: string }[] = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      arr.push({
        dateStr: d.toISOString().split('T')[0],
        label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString([], { weekday: 'short' }),
        sub: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      });
    }
    return arr;
  }, []);

  const [selectedDate, setSelectedDate] = useState(upcomingDates[0].dateStr);
  const [postalCode, setPostalCode] = useState('');
  const [serviceAddress, setServiceAddress] = useState('');
  const [createdDepositLink, setCreatedDepositLink] = useState<string | undefined>();

  const availabilityRule = useMemo(
    () =>
      tenant
        ? dataService.getAvailabilityRule(tenant.id)
        : undefined,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.availabilityRules, tenant]
  );

  const geofenceResult = useMemo(
    () =>
      availabilityRule
        ? evaluateServiceArea(availabilityRule, postalCode || serviceAddress)
        : { allowed: true, behavior: 'ok' as const, travelFeeAmount: 0 },
    [availabilityRule, postalCode, serviceAddress]
  );

  const availableSlots = useMemo(
    () =>
      tenant
        ? dataService.getPublicAvailableSlotsForDate(
            tenant.id,
            selectedDate,
            selectedService?.durationMins,
            postalCode || serviceAddress
          )
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant, selectedDate, selectedService?.durationMins, postalCode, serviceAddress]
  );

  const [selectedSlot, setSelectedSlot] = useState<{
    startsAt: string;
    endsAt: string;
    label: string;
    clustered?: boolean;
  } | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [payDeposit, setPayDeposit] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmationSms, setConfirmationSms] = useState('');
  const [bookedAppointment, setBookedAppointment] = useState<Appointment | null>(null);
  const [copiedMeet, setCopiedMeet] = useState(false);
  const [sendingGmail, setSendingGmail] = useState(false);
  const [gmailSent, setGmailSent] = useState(false);
  const [attachMeetOverride, setAttachMeetOverride] = useState<boolean | null>(
    null
  );

  const computedDepositPct = selectedService?.depositPct ?? 20;
  const computedDepositAmount = selectedService?.depositRequired
    ? Math.max(
        10,
        Math.round((selectedService.defaultPrice * computedDepositPct) / 100)
      )
    : selectedService?.depositAmount || 0;

  const integration = useMemo(
    () =>
      tenant
        ? dataService.getWorkspaceIntegration(tenant.id)
        : dataService.getWorkspaceIntegration('hq'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.workspaceIntegrations, tenant]
  );

  const defaultWantsMeet =
    Boolean(selectedService) &&
    integration.googleCalendar.connected &&
    (integration.googleCalendar.autoGenerateMeet === 'always' ||
      (integration.googleCalendar.autoGenerateMeet === 'virtual_only' &&
        (isHQDemo ||
          (selectedService?.name || '').toLowerCase().includes('virtual') ||
          (selectedService?.name || '').toLowerCase().includes('estimate') ||
          (selectedService?.name || '').toLowerCase().includes('demo'))));

  const wantsMeet =
    integration.googleCalendar.connected &&
    integration.googleCalendar.autoGenerateMeet !== 'off'
      ? attachMeetOverride ?? defaultWantsMeet
      : false;

  async function handleConfirmBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!tenant || !selectedService || !selectedSlot || !customerName.trim() || !customerPhone.trim()) return;
    if (!geofenceResult.allowed) {
      setErrorMsg(
        geofenceResult.message || 'This postal/ZIP code is outside our service area.'
      );
      return;
    }
    setSubmitting(true);
    setErrorMsg('');

    const travelFee = geofenceResult.behavior === 'travel_fee' ? geofenceResult.travelFeeAmount : 0;
    const totalPrice = selectedService.defaultPrice + travelFee;
    const requiresPendingDeposit = Boolean(
      selectedService.depositRequired && computedDepositAmount > 0
    );
    const depositAmt =
      !requiresPendingDeposit && payDeposit && selectedService.depositAmount
        ? selectedService.depositAmount
        : undefined;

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
            summary: `${selectedService.name} — ${customerName.trim()}`,
            description: notes.trim() || `Booked via Pocket Desk (/book/${slug})`,
            startsAt: selectedSlot.startsAt,
            endsAt: selectedSlot.endsAt,
            attendeeEmail: customerEmail.trim() || undefined,
            createMeet: wantsMeet,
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
        // calendar sync optional if request fails
      }
    }

    const result = dataService.bookAppointment(tenant.id, {
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim() || undefined,
      startsAt: selectedSlot.startsAt,
      endsAt: selectedSlot.endsAt,
      price: totalPrice,
      depositPaid: depositAmt,
      location: serviceAddress.trim() || undefined,
      postalCode: postalCode.trim().toUpperCase() || undefined,
      isOutdoor:
        tenant.vertical === 'landscaping' ||
        tenant.vertical === 'detailing',
      status: requiresPendingDeposit || geofenceResult.behavior === 'waitlist' ? 'pending' : 'confirmed',
      notes: [
        notes.trim(),
        travelFee > 0 ? `Includes $${travelFee} out-of-area travel fee` : '',
        geofenceResult.behavior === 'waitlist' ? 'Out-of-area priority waitlist request' : '',
      ]
        .filter(Boolean)
        .join(' · ') || undefined,
      meetLink,
      googleEventId,
    });

    if (!result.ok) {
      setErrorMsg(result.error);
      setSubmitting(false);
      return;
    }

    // Persist server-side so getpocketdesk.app Founder HQ / Client OS syncs bookings made on getpocketdesk.ca
    try {
      await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'booking',
          tenantId: tenant.id,
          slug,
          serviceId: selectedService.id,
          serviceName: selectedService.name,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim() || undefined,
          startsAt: selectedSlot.startsAt,
          endsAt: selectedSlot.endsAt,
          status: result.appointment.status,
          price: totalPrice,
          depositPaid: depositAmt,
          location: serviceAddress.trim() || undefined,
          postalCode: postalCode.trim().toUpperCase() || undefined,
          notes: result.appointment.notes,
          portalToken: result.appointment.portalToken,
          meetLink,
          googleEventId,
        }),
      });
    } catch {
      // keep local confirmation flow smooth even if network drops briefly
    }

    // Generate pending Deposit Invoice if service requires deposit
    let depositUrl: string | undefined;
    if (requiresPendingDeposit) {
      const defaultGateway =
        db.paymentGateways.find((g) => g.isDefault && g.status === 'connected') ||
        db.paymentGateways.find((g) => g.status === 'connected');
      depositUrl = defaultGateway?.checkoutBaseUrl || undefined;
      dataService.createDepositInvoice(tenant.id, {
        appointment: result.appointment,
        depositPct: computedDepositPct,
        amount: computedDepositAmount,
        paymentLink: depositUrl,
      });
      setCreatedDepositLink(depositUrl);
    } else {
      setCreatedDepositLink(undefined);
    }

    setBookedAppointment(result.appointment);

    const slotLabel = `${
      upcomingDates.find((d) => d.dateStr === selectedDate)?.label || selectedDate
    } at ${selectedSlot.label}`;

    const sms = await geminiService.generateBookingConfirmationSms({
      tenant,
      customerName: customerName.trim(),
      serviceName: selectedService.name,
      slotLabel,
    });
    setConfirmationSms(sms);
    setSubmitting(false);
    setGmailSent(false);
    setStep(4);
    pushToast({
      title: requiresPendingDeposit ? 'Slot Held — Deposit Pending' : 'Appointment Confirmed!',
      description: requiresPendingDeposit
        ? `Generated $${computedDepositAmount} deposit invoice for ${selectedService.name}.`
        : result.appointment.meetLink
        ? `${selectedService.name} locked in with Google Meet attached.`
        : `${selectedService.name} locked in for ${slotLabel}.`,
    });
    onCompleted?.();
  }

  async function handleSendGmailConfirmation() {
    if (!tenant || !bookedAppointment || sendingGmail) return;
    if (!bookedAppointment.customerEmail) {
      pushToast({
        tone: 'warning',
        title: 'Customer Email Required',
        description: 'No email address was provided on this booking.',
      });
      return;
    }
    setSendingGmail(true);
    try {
      const slotText = new Date(bookedAppointment.startsAt).toLocaleString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
      const bodyLines = [
        `Hi ${bookedAppointment.customerName},`,
        '',
        `Your booking for ${bookedAppointment.serviceName} with ${tenant.name} is confirmed for ${slotText}.`,
        bookedAppointment.meetLink
          ? `\nJoin Google Meet: ${bookedAppointment.meetLink}`
          : '',
        '',
        integration.gmail.signature,
      ].join('\n');

      const res = await fetch('/api/integrations/gmail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: tenant.id,
          to: bookedAppointment.customerEmail,
          fromEmail: integration.gmail.connectedEmail || tenant.email || '',
          fromName: integration.gmail.fromName || tenant.name,
          subject: `Booking Confirmed: ${bookedAppointment.serviceName} (${slotText})`,
          bodyText: bodyLines,
        }),
      });
      if (res.ok) {
        dataService.markAppointmentEmailSent(bookedAppointment.id);
        setGmailSent(true);
        pushToast({
          title: 'Confirmation Email Sent via Gmail',
          description: bookedAppointment.meetLink
            ? 'Included your Google Meet link.'
            : 'Sent from your connected Gmail.',
        });
      } else {
        pushToast({
          tone: 'warning',
          title: 'Gmail Not Connected',
          description: 'Connect Business Gmail in Settings to send confirmation emails.',
        });
      }
    } finally {
      setSendingGmail(false);
    }
  }

  if (!tenant) {
    return (
      <div className="min-h-screen bg-[#07080D] text-[#F8FAFC] flex items-center justify-center p-4 dot-grid-bg">
        <div className="w-full max-w-md rounded-3xl bg-[#11131D]/95 border border-white/15 p-7 text-center space-y-4">
          <PocketDeskLogo size={28} />
          <h1 className="font-display text-xl font-bold text-slate-50">
            Booking Page Not Found
          </h1>
          <p className="text-xs text-slate-400">
            No active workspace matches &ldquo;/book/{slug}&rdquo;. Ask the business owner for their direct booking link.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-sky-300 hover:text-sky-200"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Pocket Desk
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        embedded
          ? 'w-full'
          : 'min-h-screen bg-[#07080D] text-[#F8FAFC] py-8 px-4 dot-grid-bg'
      }
    >
      <div className="max-w-xl mx-auto">
        {!embedded && (
          <div className="flex items-center justify-between mb-6">
            <Link
              href="/"
              className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Pocket Desk
            </Link>
            <div className="flex items-center gap-2 text-xs">
              <PocketDeskLogo size={22} />
              <PocketDeskWordmark className="text-sm" />
            </div>
          </div>
        )}

        <div className="rounded-3xl bg-[#11131D]/95 backdrop-blur-xl border border-white/15 p-6 sm:p-7 shadow-[0_25px_70px_-20px_rgba(37,99,235,0.38)]">
          {/* Header */}
          <div className="border-b border-white/10 pb-5 mb-5">
            <p className="font-mono-num text-[11px] uppercase tracking-wider text-sky-300">
              {isHQDemo ? 'Book a Live Pocket Desk Demo' : `${tenant.city} · Fast Online Booking`}
            </p>
            <h1 className="font-display text-2xl font-bold text-slate-50 mt-1">
              {isHQDemo ? 'Pocket Desk Walkthrough' : tenant.name}
            </h1>
            {step < 4 && (
              <div className="mt-4 flex items-center gap-2">
                {[1, 2, 3].map((s) => (
                  <div
                    key={s}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      s <= step ? 'bg-blue-500' : 'bg-white/10'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Step 1: Pick Service/Demo */}
          {step === 1 && (
            <div className="space-y-3">
              <p className="text-xs font-medium text-slate-300 mb-2">
                Step 1 of 3 — {isHQDemo ? 'Choose meeting type' : 'Choose your service'}
              </p>
              {tenant.services.map((svc) => {
                const active = selectedService?.id === svc.id;
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => {
                      setSelectedServiceOverride(svc);
                      setSelectedSlot(null);
                      setStep(2);
                    }}
                    className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-blue-600/20 border-sky-400/50'
                        : 'bg-white/[0.03] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-100">
                        {svc.name}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {svc.durationMins} min
                        </span>
                        {svc.depositAmount && (
                          <span className="text-emerald-300">
                            · ${svc.depositAmount} deposit option
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="font-mono-num text-sm font-bold text-emerald-400 shrink-0">
                      {svc.priceRange}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Step 2: Select Date & Open Slot */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-300">
                  Step 2 of 3 — Pick date & open time
                </p>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs text-sky-300 hover:underline cursor-pointer"
                >
                  Change service
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {upcomingDates.map((d) => {
                  const active = d.dateStr === selectedDate;
                  return (
                    <button
                      key={d.dateStr}
                      type="button"
                      onClick={() => {
                        setSelectedDate(d.dateStr);
                        setSelectedSlot(null);
                      }}
                      className={`rounded-xl p-2 text-center border transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-600/30 border-sky-400 text-white'
                          : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <p className="text-[11px] font-semibold">{d.label}</p>
                      <p className="font-mono-num text-[10px] text-slate-400">
                        {d.sub}
                      </p>
                    </button>
                  );
                })}
              </div>

              {!isHQDemo &&
                (availabilityRule?.clusterModeEnabled ||
                  (availabilityRule?.serviceAreaPrefixes?.length ?? 0) > 0) && (
                  <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex items-center gap-2 text-xs text-slate-300 shrink-0">
                      <MapPin className="w-3.5 h-3.5 text-sky-300" />
                      <span>Postal / ZIP</span>
                    </div>
                    <input
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="e.g. T2P 1J9 or 78701"
                      className="flex-1 bg-[#07080D] border border-white/15 rounded-xl px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 uppercase"
                    />
                    {postalCode.trim() && (
                      <span
                        className={`text-[10px] font-mono-num px-2 py-1 rounded-full border shrink-0 ${
                          !geofenceResult.allowed
                            ? 'bg-red-500/15 border-red-500/35 text-red-300'
                            : geofenceResult.behavior === 'travel_fee'
                            ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                            : geofenceResult.behavior === 'waitlist'
                            ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                            : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        }`}
                      >
                        {!geofenceResult.allowed
                          ? 'Out of zone'
                          : geofenceResult.behavior === 'travel_fee'
                          ? `+$${geofenceResult.travelFeeAmount} travel`
                          : geofenceResult.behavior === 'waitlist'
                          ? 'Waitlist zone'
                          : 'In zone ✓'}
                      </span>
                    )}
                  </div>
                )}

              <div>
                <p className="text-[11px] text-slate-400 mb-2">
                  Available slots (existing bookings & buffer times automatically blocked)
                </p>
                {availableSlots.length === 0 ? (
                  <div className="rounded-xl bg-white/[0.02] border border-dashed border-white/10 p-5 text-center text-xs text-slate-400">
                    No open slots on this day. Please pick another date.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {availableSlots.map((slot) => (
                      <button
                        key={slot.startsAt}
                        type="button"
                        onClick={() => {
                          setSelectedSlot(slot);
                          setStep(3);
                        }}
                        className={`py-2.5 px-3 rounded-xl border font-mono-num text-xs font-medium text-slate-100 transition-colors cursor-pointer flex flex-col items-center ${
                          slot.clustered
                            ? 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/35'
                            : 'bg-white/[0.04] hover:bg-blue-600/30 border-white/10 hover:border-sky-400/50'
                        }`}
                      >
                        <span>{slot.label}</span>
                        {slot.clustered && (
                          <span className="text-[9px] text-emerald-300 font-sans mt-0.5">
                            Crew nearby
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Details & Confirm */}
          {step === 3 && selectedSlot && (
            <form onSubmit={handleConfirmBooking} className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-300">
                  Step 3 of 3 — Confirm your details
                </p>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-xs text-sky-300 hover:underline cursor-pointer"
                >
                  Change time
                </button>
              </div>

              <div className="rounded-xl bg-sky-500/10 border border-sky-400/25 p-3 text-xs flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-100">
                    {selectedService?.name}
                  </p>
                  <p className="font-mono-num text-sky-300 mt-0.5">
                    {selectedDate} · {selectedSlot.label}
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono-num font-bold text-emerald-400">
                    {selectedService?.priceRange}
                  </span>
                  {geofenceResult.behavior === 'travel_fee' && (
                    <p className="font-mono-num text-[10px] text-amber-300">
                      +${geofenceResult.travelFeeAmount} travel fee
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Mobile phone for SMS confirmation"
                  className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
                {!isHQDemo && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={serviceAddress}
                      onChange={(e) => setServiceAddress(e.target.value)}
                      placeholder="Service street address"
                      className="sm:col-span-2 bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                    <input
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="Postal / ZIP"
                      className="bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 uppercase"
                    />
                  </div>
                )}
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    isHQDemo
                      ? 'Business name & city (optional)'
                      : 'Vehicle model, gate code, or access notes (optional)'
                  }
                  className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 resize-none"
                />
              </div>

              {!isHQDemo && geofenceResult.message && (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs flex items-center gap-2 ${
                    !geofenceResult.allowed
                      ? 'bg-red-500/10 border-red-500/35 text-red-200'
                      : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{geofenceResult.message}</span>
                </div>
              )}

              {integration.googleCalendar.connected &&
                integration.googleCalendar.autoGenerateMeet !== 'off' && (
                  <label className="flex items-center justify-between rounded-xl bg-sky-500/10 border border-sky-400/30 p-3 cursor-pointer">
                    <div className="flex items-center gap-2 text-xs text-sky-200">
                      <input
                        type="checkbox"
                        checked={wantsMeet}
                        onChange={(e) => setAttachMeetOverride(e.target.checked)}
                        className="accent-sky-400"
                      />
                      <span>
                        Virtual Walkthrough — include Google Meet video link
                      </span>
                    </div>
                    <Video className="w-4 h-4 text-sky-300" />
                  </label>
                )}

              {selectedService?.depositRequired ? (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 p-3.5 flex items-center justify-between gap-3">
                  <div className="text-xs text-emerald-100 space-y-0.5">
                    <p className="font-semibold flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      {computedDepositPct}% Deposit Locks In Your Slot
                    </p>
                    <p className="text-[11px] text-emerald-200/80">
                      We will hold this window as Pending and create a ${computedDepositAmount} deposit invoice with your payment link on the next screen.
                    </p>
                  </div>
                  <span className="font-mono-num text-base font-bold text-emerald-300 shrink-0">
                    ${computedDepositAmount}
                  </span>
                </div>
              ) : (
                selectedService?.depositAmount && (
                  <label className="flex items-center justify-between rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 cursor-pointer">
                    <div className="flex items-center gap-2 text-xs text-emerald-200">
                      <input
                        type="checkbox"
                        checked={payDeposit}
                        onChange={(e) => setPayDeposit(e.target.checked)}
                        className="accent-emerald-500"
                      />
                      <span>
                        Hold priority slot with ${selectedService.depositAmount} refundable deposit
                      </span>
                    </div>
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  </label>
                )
              )}

              {errorMsg && (
                <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !geofenceResult.allowed}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <CalendarCheck2 className="w-4 h-4" />
                {submitting
                  ? 'Confirming Slot...'
                  : selectedService?.depositRequired
                  ? `Hold Slot & Generate $${computedDepositAmount} Deposit`
                  : geofenceResult.behavior === 'waitlist'
                  ? 'Join Neighborhood Waitlist'
                  : 'Confirm Booking'}
              </button>
            </form>
          )}

          {/* Step 4: Confirmed + AI SMS Preview */}
          {step === 4 && (
            <div className="text-center space-y-4 py-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-slate-50">
                  {selectedService?.depositRequired
                    ? 'Slot Held — Complete Deposit'
                    : 'Booking Confirmed!'}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Added to {tenant.name}’s calendar, Command Center notifications, and chat thread.
                </p>
              </div>

              {selectedService?.depositRequired && (
                <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 p-4 text-left space-y-2">
                  <p className="text-[11px] font-mono-num uppercase tracking-wider text-amber-300 font-semibold">
                    Pending {computedDepositPct}% Booking Deposit (${computedDepositAmount})
                  </p>
                  <p className="text-xs text-slate-300">
                    Your deposit invoice has been saved to your Job Portal. Complete payment to lock in your crew.
                  </p>
                  {createdDepositLink && (
                    <a
                      href={createdDepositLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                    >
                      Pay ${computedDepositAmount} Deposit Now
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}

              {bookedAppointment?.meetLink && (
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/35 p-4 text-left space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-mono-num uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                      <Video className="w-3.5 h-3.5" />
                      Google Meet Video Link Ready
                    </p>
                  </div>
                  <p className="font-mono-num text-xs text-slate-200 truncate">
                    {bookedAppointment.meetLink}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={bookedAppointment.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Join Google Meet
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(bookedAppointment.meetLink!);
                        setCopiedMeet(true);
                        pushToast({ title: 'Google Meet link copied' });
                        window.setTimeout(() => setCopiedMeet(false), 1600);
                      }}
                      className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedMeet ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedMeet ? 'Copied' : 'Copy Meet Link'}
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-2xl bg-blue-600/15 border border-sky-400/30 p-4 text-left">
                <p className="text-[10px] font-mono-num uppercase tracking-wider text-sky-300 flex items-center gap-1 mb-1">
                  <Sparkles className="w-3 h-3" />
                  Instant AI Confirmation SMS Sent
                </p>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {confirmationSms}
                </p>
              </div>

              {bookedAppointment?.portalToken && (
                <a
                  href={buildPortalUrl(bookedAppointment.portalToken)}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-sky-400/35 text-xs font-semibold text-sky-200 inline-flex items-center justify-center gap-1.5"
                >
                  Open Live Customer Job Portal
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              {integration.gmail.connected && (
                <button
                  type="button"
                  disabled={sendingGmail || gmailSent}
                  onClick={() => void handleSendGmailConfirmation()}
                  className="w-full py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-70 border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5 text-sky-300" />
                  {gmailSent
                    ? 'Confirmation Sent via Gmail'
                    : sendingGmail
                    ? 'Sending via Gmail...'
                    : 'Send Confirmation via Gmail'}
                </button>
              )}

              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStep(1);
                    setSelectedSlot(null);
                    setCustomerName('');
                    setCustomerPhone('');
                  }}
                  className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-medium text-slate-100 cursor-pointer"
                >
                  Book Another Slot
                </button>
                {!embedded && (
                  <Link
                    href="/"
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
                  >
                    Back to Pocket Desk
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>

        {!embedded && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-500">
            <span>
              By booking, you agree to receive appointment SMS updates (reply STOP to opt out).
            </span>
            <Link href="/privacy" className="text-slate-400 hover:text-sky-300 underline underline-offset-2">
              Privacy Policy
            </Link>
            <span>·</span>
            <Link href="/terms" className="text-slate-400 hover:text-sky-300 underline underline-offset-2">
              Terms
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
