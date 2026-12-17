'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CalendarCheck2,
  Clock,
  CheckCircle2,
  ArrowLeft,
  Sparkles,
  Smartphone,
  ShieldCheck,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { geminiService } from '@/services/geminiService';
import { ServiceOffering, Tenant } from '@/types/pocketdesk';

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

  const tenant: Tenant = useMemo(() => {
    if (slug === 'pocket-desk' || slug === 'hq') {
      return db.tenants.find((t) => t.id === 'hq') ?? db.tenants[0];
    }
    return (
      db.tenants.find((t) => t.slug === slug || t.id === slug) ??
      db.tenants.find((t) => t.id === 'apex-mobile-detailing') ??
      db.tenants[0]
    );
  }, [db.tenants, slug]);

  const isHQDemo = tenant.id === 'hq';

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedService, setSelectedService] = useState<ServiceOffering>(
    tenant.services[0]
  );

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
  const availableSlots = useMemo(
    () =>
      dataService.getAvailableSlotsForDate(
        tenant.id,
        selectedDate,
        selectedService?.durationMins
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id, selectedDate, selectedService?.durationMins]
  );

  const [selectedSlot, setSelectedSlot] = useState<{
    startsAt: string;
    endsAt: string;
    label: string;
  } | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [payDeposit, setPayDeposit] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmationSms, setConfirmationSms] = useState('');

  async function handleConfirmBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlot || !customerName.trim() || !customerPhone.trim()) return;
    setSubmitting(true);
    setErrorMsg('');

    const depositAmt =
      payDeposit && selectedService.depositAmount
        ? selectedService.depositAmount
        : undefined;

    const result = dataService.bookAppointment(tenant.id, {
      serviceId: selectedService.id,
      serviceName: selectedService.name,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim() || undefined,
      startsAt: selectedSlot.startsAt,
      endsAt: selectedSlot.endsAt,
      price: selectedService.defaultPrice,
      depositPaid: depositAmt,
      notes: notes.trim() || undefined,
    });

    if (!result.ok) {
      setErrorMsg(result.error);
      setSubmitting(false);
      return;
    }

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
    setStep(4);
    pushToast({
      title: 'Appointment Confirmed!',
      description: `${selectedService.name} locked in for ${slotLabel}.`,
    });
    onCompleted?.();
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
              href={isHQDemo ? '/hq' : `/app/${tenant.slug}`}
              className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Workspace
            </Link>
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Smartphone className="w-4 h-4 text-violet-400" />
              <span className="font-display font-semibold">Pocket Desk</span>
            </div>
          </div>
        )}

        <div className="rounded-3xl bg-[#11131D]/95 backdrop-blur-xl border border-white/15 p-6 sm:p-7 shadow-[0_25px_70px_-20px_rgba(124,58,237,0.4)]">
          {/* Header */}
          <div className="border-b border-white/10 pb-5 mb-5">
            <p className="font-mono-num text-[11px] uppercase tracking-wider text-violet-300">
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
                      s <= step ? 'bg-violet-500' : 'bg-white/10'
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
                      setSelectedService(svc);
                      setSelectedSlot(null);
                      setStep(2);
                    }}
                    className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                      active
                        ? 'bg-violet-600/20 border-violet-400/50'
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
                  className="text-xs text-violet-300 hover:underline cursor-pointer"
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
                          ? 'bg-violet-600/30 border-violet-400 text-white'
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
                        className="py-2.5 px-3 rounded-xl bg-white/[0.04] hover:bg-violet-600/30 border border-white/10 hover:border-violet-400/50 font-mono-num text-xs font-medium text-slate-100 transition-colors cursor-pointer"
                      >
                        {slot.label}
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
                  className="text-xs text-violet-300 hover:underline cursor-pointer"
                >
                  Change time
                </button>
              </div>

              <div className="rounded-xl bg-violet-500/10 border border-violet-500/25 p-3 text-xs flex items-center justify-between">
                <div>
                  <p className="font-semibold text-slate-100">
                    {selectedService.name}
                  </p>
                  <p className="font-mono-num text-violet-300 mt-0.5">
                    {selectedDate} · {selectedSlot.label}
                  </p>
                </div>
                <span className="font-mono-num font-bold text-emerald-400">
                  {selectedService.priceRange}
                </span>
              </div>

              <div className="space-y-3">
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                />
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Mobile phone for SMS confirmation"
                  className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                />
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400"
                />
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    isHQDemo
                      ? 'Business name & city (optional)'
                      : 'Address, vehicle model, or access notes (optional)'
                  }
                  className="w-full bg-[#07080D] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400 resize-none"
                />
              </div>

              {selectedService.depositAmount && (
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
              )}

              {errorMsg && (
                <p className="text-xs text-red-300 bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <CalendarCheck2 className="w-4 h-4" />
                {submitting ? 'Confirming Slot...' : 'Confirm Booking'}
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
                  Booking Confirmed!
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Added to {tenant.name}’s calendar, Command Center notifications, and chat thread.
                </p>
              </div>

              <div className="rounded-2xl bg-violet-600/15 border border-violet-400/30 p-4 text-left">
                <p className="text-[10px] font-mono-num uppercase tracking-wider text-violet-300 flex items-center gap-1 mb-1">
                  <Sparkles className="w-3 h-3" />
                  Instant AI Confirmation SMS Sent
                </p>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {confirmationSms}
                </p>
              </div>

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
                    href={isHQDemo ? '/hq' : `/app/${tenant.slug}`}
                    className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white"
                  >
                    Return to {tenant.name}
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
