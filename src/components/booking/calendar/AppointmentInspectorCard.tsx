'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Mail,
  MessageSquare,
  RefreshCw,
  Smartphone,
  Sparkles,
  Video,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { pushCalendarUpdate } from '@/lib/calendarSync';
import { Appointment, Tenant } from '@/types/pocketdesk';
import {
  getAppointmentDurationMins,
  isAppointmentPrepReady,
  statusPillClasses,
  toDateKey,
} from './calendarUtils';

export interface AppointmentInspectorCardProps {
  tenant: Tenant;
  appointment: Appointment;
  gmailConnected: boolean;
  gmailEmail?: string;
  gmailFromName: string;
  onChangeStatus: (status: Appointment['status']) => void;
  onOpenChat: () => void;
  onOpenPrep?: () => void;
}

export function AppointmentInspectorCard({
  tenant,
  appointment,
  gmailEmail,
  gmailFromName,
  onChangeStatus,
  onOpenChat,
  onOpenPrep,
}: AppointmentInspectorCardProps) {
  const { pushToast } = usePocketDesk();
  const [copiedMeet, setCopiedMeet] = useState(false);
  const [sendingGmail, setSendingGmail] = useState(false);
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState(() =>
    toDateKey(new Date(appointment.startsAt))
  );
  const [rescheduleError, setRescheduleError] = useState('');

  const durationMins = getAppointmentDurationMins(appointment);
  const prepReady = isAppointmentPrepReady(appointment);

  const openSlots = useMemo(
    () =>
      dataService.getAvailableSlotsForDate(
        tenant.id,
        rescheduleDate,
        durationMins
      ),
    [tenant.id, rescheduleDate, durationMins]
  );

  async function handleAttachMeetLink() {
    try {
      const calInteg = dataService.getWorkspaceIntegration(tenant.id).googleCalendar;
      const res = await fetch('/api/integrations/google/calendar/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: appointment.googleEventId ? 'updateEvent' : 'createEvent',
          tenantId: tenant.id,
          calendarId: calInteg.selectedCalendarId || 'primary',
          eventId: appointment.googleEventId || undefined,
          summary: appointment.title,
          startsAt: appointment.startsAt,
          endsAt: appointment.endsAt,
          createMeet: true,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        meetLink?: string;
        googleEventId?: string;
      };
      if (!res.ok || !json.meetLink) {
        pushToast({
          tone: 'warning',
          title: 'Google Meet Requires Connected Calendar',
          description:
            json.error ||
            'Connect Google Calendar via OAuth in Settings to generate Google Meet links.',
        });
        return;
      }
      dataService.updateAppointmentMeet(
        appointment.id,
        json.meetLink,
        json.googleEventId
      );
      pushToast({ title: 'Google Meet link attached' });
    } catch {
      pushToast({
        tone: 'error',
        title: 'Unable to attach Google Meet link',
      });
    }
  }

  async function handleSendGmailReminder() {
    if (sendingGmail) return;
    if (!appointment.customerEmail) {
      pushToast({
        tone: 'warning',
        title: 'No Customer Email on Booking',
        description: 'Add an email address to send a Gmail reminder.',
      });
      return;
    }
    setSendingGmail(true);
    try {
      const slotLabel = new Date(appointment.startsAt).toLocaleString([], {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
      const bodyText = `Hi ${appointment.customerName},\n\nFriendly reminder about your ${appointment.serviceName} with ${tenant.name} scheduled for ${slotLabel}.${
        appointment.meetLink ? `\n\nJoin Google Meet: ${appointment.meetLink}` : ''
      }\n\nSee you then!\n${tenant.name}`;

      const res = await fetch('/api/integrations/gmail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId: tenant.id,
          to: appointment.customerEmail,
          fromEmail: gmailEmail || tenant.email || '',
          fromName: gmailFromName || tenant.name,
          subject: `Reminder: ${appointment.serviceName} (${slotLabel})`,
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

      if (appointment.conversationId) {
        dataService.sendEmailMessage(tenant.id, appointment.conversationId, {
          subject: `Reminder: ${appointment.serviceName} (${slotLabel})`,
          body: bodyText,
          fromEmail: json.fromEmail || gmailEmail || tenant.email || '',
          deliveryStatus: json.deliveryStatus || 'Sent via Gmail',
        });
      }

      pushToast({
        title: 'Reminder Sent via Gmail',
        description: `Sent to ${appointment.customerName}.`,
      });
    } finally {
      setSendingGmail(false);
    }
  }

  function handleRescheduleToSlot(slot: {
    startsAt: string;
    endsAt: string;
    label: string;
  }) {
    setRescheduleError('');
    const res = dataService.rescheduleAppointment(
      tenant.id,
      appointment.id,
      slot.startsAt,
      slot.endsAt
    );
    if (!res.ok) {
      setRescheduleError(res.error);
      return;
    }

    const integ = dataService.getWorkspaceIntegration(tenant.id);
    if (
      integ.googleCalendar.connected &&
      integ.googleCalendar.twoWaySync &&
      appointment.googleEventId
    ) {
      void pushCalendarUpdate(
        tenant.id,
        {
          ...appointment,
          startsAt: slot.startsAt,
          endsAt: slot.endsAt,
        },
        integ.googleCalendar.selectedCalendarId
      );
    }

    setRescheduleOpen(false);
    pushToast({
      title: `Rescheduled to ${rescheduleDate} at ${slot.label}`,
      description: 'Calendar, Google, notifications & 3-Pane Chat updated.',
      action: {
        label: 'Undo',
        onClick: () => {
          dataService.rescheduleAppointment(
            tenant.id,
            appointment.id,
            res.previousStartsAt,
            res.previousEndsAt
          );
          if (
            integ.googleCalendar.connected &&
            integ.googleCalendar.twoWaySync &&
            appointment.googleEventId
          ) {
            void pushCalendarUpdate(
              tenant.id,
              {
                ...appointment,
                startsAt: res.previousStartsAt,
                endsAt: res.previousEndsAt,
              },
              integ.googleCalendar.selectedCalendarId
            );
          }
          pushToast({ title: 'Restored original booking time' });
        },
      },
    });
  }

  return (
    <div className="os-panel p-4 space-y-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono-num uppercase tracking-wider text-sky-300">
            Selected Booking
          </span>
          <div className="flex items-center gap-1.5">
            <span
              className={`text-[9px] font-mono-num uppercase px-2 py-0.5 rounded-full border ${
                prepReady
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-sky-500/15 border-sky-400/35 text-sky-200'
              }`}
            >
              {prepReady ? 'Prep Ready' : 'Needs Prep'}
            </span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full border capitalize ${statusPillClasses(
                appointment.status
              )}`}
            >
              {appointment.status.replace('_', ' ')}
            </span>
          </div>
        </div>
        <h4 className="font-display text-base font-bold text-slate-50 mt-1">
          {appointment.customerName}
        </h4>
        <p className="text-xs text-slate-300">{appointment.serviceName}</p>
        <p className="font-mono-num text-xs text-slate-400 mt-1">
          {new Date(appointment.startsAt).toLocaleString([], {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })}{' '}
          · {durationMins}m
        </p>
        {appointment.notes && (
          <p className="text-[11px] text-slate-400 mt-1.5 bg-[#07080D]/60 border border-white/[0.06] rounded-lg px-2.5 py-1.5">
            {appointment.notes}
          </p>
        )}
        <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/10 text-xs">
          <span className="font-mono-num text-slate-400">
            {appointment.customerPhone}
          </span>
          <span className="font-mono-num font-bold text-emerald-400">
            ${appointment.price}
          </span>
        </div>
      </div>

      {/* Status Switcher */}
      <div>
        <label className="block text-[11px] text-slate-400 mb-1">Status</label>
        <select
          value={appointment.status}
          onChange={(e) =>
            onChangeStatus(e.target.value as Appointment['status'])
          }
          className="os-input w-full rounded-xl px-3 py-2 text-xs"
        >
          <option value="confirmed">Confirmed</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
          <option value="no_show">No-Show</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Google Meet Link Section */}
      {appointment.meetLink ? (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 space-y-2">
          <p className="text-[10px] font-mono-num uppercase text-emerald-300 flex items-center gap-1">
            <Video className="w-3 h-3" />
            Google Meet Attached
          </p>
          <div className="flex gap-1.5">
            <a
              href={appointment.meetLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1"
            >
              <Video className="w-3.5 h-3.5" />
              Join Meet
            </a>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(appointment.meetLink!);
                setCopiedMeet(true);
                pushToast({ title: 'Google Meet link copied' });
                window.setTimeout(() => setCopiedMeet(false), 1600);
              }}
              className="pd-btn-secondary px-3 py-2 rounded-lg text-xs text-slate-100 inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedMeet ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              Copy
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void handleAttachMeetLink()}
          className="pd-btn-secondary w-full py-2 rounded-xl text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Video className="w-3.5 h-3.5 text-emerald-400" />+ Attach Google Meet
          Link
        </button>
      )}

      {/* Action Buttons: Open 3-Pane Chat, Prep, Gmail Reminder, SMS Reminder */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={onOpenChat}
          className="os-btn-primary w-full py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          Open 3-Pane Chat Thread
        </button>

        {onOpenPrep && (
          <button
            type="button"
            onClick={onOpenPrep}
            className="w-full py-2 px-3 rounded-xl bg-sky-500/12 hover:bg-sky-500/20 border border-sky-400/30 text-xs font-medium text-sky-200 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            {tenant.id === 'hq' ? 'Open Meeting Prep Brief' : 'Open Job Prep Checklist'}
          </button>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={sendingGmail}
            onClick={() => void handleSendGmailReminder()}
            className="pd-btn-secondary py-2 px-2.5 rounded-xl text-[11px] font-medium text-slate-100 inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <Mail className="w-3 h-3 text-sky-300" />
            {sendingGmail ? 'Sending...' : 'Gmail Reminder'}
          </button>

          <a
            href={`sms:${appointment.customerPhone.replace(
              /[^+\d]/g,
              ''
            )}?&body=${encodeURIComponent(
              `Hi ${appointment.customerName}! Reminder for your ${
                appointment.serviceName
              } on ${new Date(appointment.startsAt).toLocaleString([], {
                weekday: 'short',
                hour: 'numeric',
                minute: '2-digit',
              })}${appointment.meetLink ? ` · Meet: ${appointment.meetLink}` : ''}`
            )}`}
            onClick={() =>
              pushToast({
                title: `SMS reminder drafted for ${appointment.customerName}`,
              })
            }
            className="py-2 px-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-slate-100 inline-flex items-center justify-center gap-1"
          >
            <Smartphone className="w-3 h-3 text-emerald-300" />
            SMS Reminder
          </a>
        </div>
      </div>

      {/* Reschedule Section */}
      <div className="pt-2 border-t border-white/10 space-y-2">
        <button
          type="button"
          onClick={() => setRescheduleOpen((v) => !v)}
          className="w-full py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-amber-300" />
          {rescheduleOpen ? 'Close Reschedule' : 'Reschedule Booking'}
        </button>

        {rescheduleOpen && (
          <div className="rounded-xl bg-[#07080D]/80 border border-white/10 p-3 space-y-2.5">
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">
                Pick New Date (Open Slots Respect Buffers &amp; GCal)
              </label>
              <input
                type="date"
                value={rescheduleDate}
                onChange={(e) => {
                  setRescheduleDate(e.target.value);
                  setRescheduleError('');
                }}
                className="w-full bg-[#11131D] border border-white/15 rounded-lg px-2.5 py-1.5 font-mono-num text-xs text-slate-100"
              />
            </div>

            {openSlots.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                No conflict-free openings left on {rescheduleDate}.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-1.5 max-h-[140px] overflow-y-auto">
                {openSlots.map((slot) => (
                  <button
                    key={slot.startsAt}
                    type="button"
                    onClick={() => handleRescheduleToSlot(slot)}
                    className="py-1.5 px-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/30 font-mono-num text-[11px] text-emerald-200 cursor-pointer"
                  >
                    {slot.label}
                  </button>
                ))}
              </div>
            )}

            {rescheduleError && (
              <p className="text-[11px] text-rose-300">{rescheduleError}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
