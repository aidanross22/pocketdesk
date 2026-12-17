'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  SlidersHorizontal,
  ExternalLink,
  Copy,
  Check,
  X,
  Clock,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { Appointment, Tenant } from '@/types/pocketdesk';
import { PublicBookingFlow } from '@/components/booking/PublicBookingFlow';

interface BookingEngineProps {
  tenant: Tenant;
  onOpenAvailabilityDrawer: () => void;
}

export function BookingEngine({
  tenant,
  onOpenAvailabilityDrawer,
}: BookingEngineProps) {
  const { db, pushToast } = usePocketDesk();
  const isHQ = tenant.id === 'hq';
  const [viewMode, setViewMode] = useState<'week' | 'agenda'>('week');
  const [copiedLink, setCopiedLink] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const appointments = useMemo(
    () => dataService.getAppointments(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  const rule = useMemo(
    () => dataService.getAvailabilityRule(tenant.id),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, tenant.id]
  );

  const bookingSlug = isHQ ? 'pocket-desk' : tenant.slug;

  const weekDays = useMemo(() => {
    const days: { dateStr: string; title: string; dateNum: string }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      days.push({
        dateStr: d.toISOString().split('T')[0],
        title:
          i === 0
            ? 'Today'
            : i === 1
            ? 'Tomorrow'
            : d.toLocaleDateString([], { weekday: 'short' }),
        dateNum: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
      });
    }
    return days;
  }, []);

  function statusBadgeClass(status: Appointment['status']) {
    if (status === 'confirmed')
      return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300';
    if (status === 'pending')
      return 'bg-amber-500/15 border-amber-500/35 text-amber-300';
    if (status === 'completed')
      return 'bg-violet-500/15 border-violet-500/35 text-violet-300';
    return 'bg-red-500/15 border-red-500/35 text-red-300';
  }

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-50 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-violet-400" />
            {isHQ ? 'HQ Demo Calendar & Availability' : 'Booked Jobs & Booking Calendar'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {rule.slotDurationMins}m slots · {rule.bufferMins}m travel/prep buffer ·{' '}
            {rule.timezone}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-white/[0.04] border border-white/10">
            {(['week', 'agenda'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-3 py-1 rounded-lg text-xs font-medium capitalize cursor-pointer ${
                  viewMode === m
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenAvailabilityDrawer}
            className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-violet-400" />
            Availability Rules
          </button>

          <button
            type="button"
            onClick={() => {
              const url = `${window.location.origin}/book/${bookingSlug}`;
              navigator.clipboard?.writeText(url);
              setCopiedLink(true);
              pushToast({ title: 'Public booking link copied' });
              window.setTimeout(() => setCopiedLink(false), 1800);
            }}
            className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            Copy Link
          </button>

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            Preview Public Booking
          </button>

          <Link
            href={`/book/${bookingSlug}`}
            className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-xs font-medium text-emerald-300 inline-flex items-center gap-1"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Open /book/{bookingSlug}
          </Link>
        </div>
      </div>

      {/* Week View */}
      {viewMode === 'week' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDays.map((day) => {
            const dayApts = appointments.filter(
              (a) => new Date(a.startsAt).toISOString().split('T')[0] === day.dateStr
            );
            return (
              <div
                key={day.dateStr}
                className="rounded-2xl bg-[#11131D]/85 border border-white/10 p-3 min-h-[260px] flex flex-col"
              >
                <div className="pb-2 mb-2.5 border-b border-white/10 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-100">
                      {day.title}
                    </p>
                    <p className="font-mono-num text-[10px] text-slate-400">
                      {day.dateNum}
                    </p>
                  </div>
                  {dayApts.length > 0 && (
                    <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-violet-500/20 text-violet-300">
                      {dayApts.length}
                    </span>
                  )}
                </div>

                <div className="space-y-2 flex-1">
                  {dayApts.length === 0 ? (
                    <p className="text-[11px] text-slate-600 italic pt-4 text-center">
                      Open
                    </p>
                  ) : (
                    dayApts.map((apt) => (
                      <div
                        key={apt.id}
                        className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono-num text-[10px] text-violet-300 flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" />
                            {new Date(apt.startsAt).toLocaleTimeString([], {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </span>
                          <span
                            className={`text-[9px] px-1.5 py-0.5 rounded-full border capitalize ${statusBadgeClass(
                              apt.status
                            )}`}
                          >
                            {apt.status.replace('_', ' ')}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-100 line-clamp-1">
                          {apt.customerName}
                        </p>
                        <p className="text-[10px] text-slate-400 line-clamp-1">
                          {apt.serviceName}
                        </p>
                        <select
                          value={apt.status}
                          onChange={(e) => {
                            dataService.updateAppointmentStatus(
                              apt.id,
                              e.target.value as Appointment['status']
                            );
                            pushToast({ title: 'Appointment status updated' });
                          }}
                          aria-label="Appointment status"
                          className="w-full bg-[#07080D] border border-white/10 rounded-lg px-1.5 py-1 text-[10px] text-slate-300"
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="pending">Pending</option>
                          <option value="completed">Completed</option>
                          <option value="no_show">No-Show</option>
                        </select>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Agenda View */
        <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 divide-y divide-white/10">
          {appointments.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No appointments booked yet. Click “Preview Public Booking” to test booking a slot!
            </div>
          ) : (
            appointments.map((apt) => (
              <div
                key={apt.id}
                className="p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-xs font-semibold text-violet-300">
                      {new Date(apt.startsAt).toLocaleString([], {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border capitalize ${statusBadgeClass(
                        apt.status
                      )}`}
                    >
                      {apt.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-100 mt-1">
                    {apt.customerName} — {apt.serviceName}
                  </p>
                  <p className="font-mono-num text-xs text-slate-400">
                    {apt.customerPhone}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-sm font-bold text-emerald-400">
                    ${apt.price}
                  </span>
                  <select
                    value={apt.status}
                    onChange={(e) => {
                      dataService.updateAppointmentStatus(
                        apt.id,
                        e.target.value as Appointment['status']
                      );
                      pushToast({ title: 'Appointment updated' });
                    }}
                    className="bg-[#07080D] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="confirmed">Confirmed</option>
                    <option value="pending">Pending</option>
                    <option value="completed">Completed</option>
                    <option value="no_show">No-Show</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* In-App Preview Public Booking Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl relative my-6">
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              aria-label="Close booking preview"
              className="absolute -top-3 -right-3 z-20 w-9 h-9 rounded-full bg-[#171A27] border border-white/20 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer shadow-lg"
            >
              <X className="w-4 h-4" />
            </button>
            <PublicBookingFlow slug={bookingSlug} embedded />
          </div>
        </div>
      )}
    </div>
  );
}
