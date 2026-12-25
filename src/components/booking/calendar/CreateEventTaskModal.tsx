'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CalendarPlus, ListTodo, Video, X } from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import { pushCalendarCreate, pushCalendarDelete } from '@/lib/calendarSync';
import {
  AvailabilityRule,
  Conversation,
  Tenant,
  WorkspaceIntegration,
} from '@/types/pocketdesk';
import {
  formatHourLabel,
  startOfDayLocal,
  toDateKey,
} from './calendarUtils';

export type CreateModalTab = 'booking' | 'task';

export interface CreateModalInitialValues {
  tab: CreateModalTab;
  dateStr?: string;
  hour?: number;
  serviceId?: string;
  conversationId?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  notes?: string;
  taskTitle?: string;
  taskPriority?: 'high' | 'medium' | 'low';
}

interface CreateEventTaskModalProps {
  open: boolean;
  initial: CreateModalInitialValues;
  tenant: Tenant;
  rule: AvailabilityRule;
  integration: WorkspaceIntegration;
  conversations: Conversation[];
  onClose: () => void;
  onBookingCreated: (appointmentId: string, startsAt: Date) => void;
}

export function CreateEventTaskModal(props: CreateEventTaskModalProps) {
  const { open, initial } = props;
  const formKey = `${initial.tab}-${initial.dateStr || ''}-${initial.hour ?? ''}-${initial.serviceId || ''}-${initial.contactName || ''}-${initial.taskTitle || ''}`;

  return (
    <AnimatePresence>
      {open && <CreateEventTaskModalBody key={formKey} {...props} />}
    </AnimatePresence>
  );
}

function CreateEventTaskModalBody({
  initial,
  tenant,
  rule,
  integration,
  conversations,
  onClose,
  onBookingCreated,
}: CreateEventTaskModalProps) {
  const { pushToast } = usePocketDesk();
  const isHQ = tenant.id === 'hq';

  const [tab, setTab] = useState<CreateModalTab>(initial.tab);

  // Booking form state
  const [bookingDateStr, setBookingDateStr] = useState(
    initial.dateStr || toDateKey(new Date())
  );
  const [bookingHour, setBookingHour] = useState<number>(initial.hour ?? 10);
  const [bookingServiceId, setBookingServiceId] = useState<string>(
    initial.serviceId || tenant.services[0]?.id || '__custom__'
  );
  const [customServiceName, setCustomServiceName] = useState('');
  const [customDurationMins, setCustomDurationMins] = useState<number>(
    rule.slotDurationMins || 60
  );
  const [customPrice, setCustomPrice] = useState<string>('0');
  const [bookingConvId, setBookingConvId] = useState<string>(
    initial.conversationId || ''
  );
  const [bookingName, setBookingName] = useState(initial.contactName || '');
  const [bookingPhone, setBookingPhone] = useState(initial.contactPhone || '');
  const [bookingEmail, setBookingEmail] = useState(initial.contactEmail || '');
  const [bookingNotes, setBookingNotes] = useState(initial.notes || '');
  const [bookingAttachMeet, setBookingAttachMeet] = useState(
    integration.googleCalendar.connected &&
      integration.googleCalendar.autoGenerateMeet !== 'off'
  );
  const [bookingPayDeposit, setBookingPayDeposit] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);

  // Task form state
  const [taskTitle, setTaskTitle] = useState(initial.taskTitle || '');
  const [taskPriority, setTaskPriority] = useState<'high' | 'medium' | 'low'>(
    initial.taskPriority || 'medium'
  );
  const [taskGroup, setTaskGroup] = useState<'due_today' | 'upcoming'>(
    'due_today'
  );
  const [taskDueTime, setTaskDueTime] = useState(
    initial.hour ? `Today, ${formatHourLabel(initial.hour)}` : 'Today, 3:00 PM'
  );
  const [taskConvId, setTaskConvId] = useState(initial.conversationId || '');
  const [taskError, setTaskError] = useState('');

  function handleSelectExistingContact(convId: string) {
    setBookingConvId(convId);
    const conv = conversations.find((c) => c.id === convId);
    if (conv) {
      setBookingName(conv.contactName);
      setBookingPhone(conv.contactPhone);
      setBookingEmail(conv.contactEmail || '');
    }
  }

  async function handleCreateBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!bookingName.trim() || !bookingPhone.trim()) {
      setBookingError('Please enter contact name and mobile number.');
      return;
    }

    const isCustom = bookingServiceId === '__custom__';
    if (isCustom && !customServiceName.trim()) {
      setBookingError('Please enter a title for your custom appointment.');
      return;
    }

    const svc = isCustom
      ? undefined
      : tenant.services.find((s) => s.id === bookingServiceId) ||
        tenant.services[0];
    const resolvedServiceId = isCustom ? 'custom' : svc?.id || 'svc-custom';
    const resolvedServiceName = isCustom
      ? customServiceName.trim()
      : svc?.name || (isHQ ? 'System Walkthrough Demo' : 'Service');
    const resolvedPrice = isCustom
      ? Math.max(0, Number(customPrice) || 0)
      : svc?.defaultPrice || 290;
    const durationMins = isCustom
      ? Math.max(15, Math.min(480, Number(customDurationMins) || 60))
      : svc?.durationMins || rule.slotDurationMins || 60;
    const [y, m, d] = bookingDateStr.split('-').map(Number);
    if (!y || !m || !d) {
      setBookingError('Please select a valid date.');
      return;
    }

    const startsAtDate = new Date(y, m - 1, d, bookingHour, 0, 0, 0);
    const endsAtDate = new Date(
      startsAtDate.getTime() + durationMins * 60 * 1000
    );
    const startsAt = startsAtDate.toISOString();
    const endsAt = endsAtDate.toISOString();

    setBookingSubmitting(true);
    setBookingError('');

    let meetLink: string | undefined;
    let googleEventId: string | undefined;

    if (
      integration.googleCalendar.connected &&
      (integration.googleCalendar.twoWaySync || bookingAttachMeet)
    ) {
      const createdRemote = await pushCalendarCreate(tenant.id, {
        summary: `${resolvedServiceName} — ${bookingName.trim()}`,
        description:
          bookingNotes.trim() || `Booked inside ${tenant.name} Calendar`,
        startsAt,
        endsAt,
        attendeeEmail: bookingEmail.trim() || undefined,
        createMeet: bookingAttachMeet,
        calendarId: integration.googleCalendar.selectedCalendarId,
      });
      meetLink = createdRemote.meetLink;
      googleEventId = createdRemote.googleEventId;
    }

    const result = dataService.bookAppointment(tenant.id, {
      serviceId: resolvedServiceId,
      serviceName: resolvedServiceName,
      customerName: bookingName.trim(),
      customerPhone: bookingPhone.trim(),
      customerEmail: bookingEmail.trim() || undefined,
      startsAt,
      endsAt,
      price: resolvedPrice,
      depositPaid:
        !isCustom && bookingPayDeposit && svc?.depositAmount
          ? svc.depositAmount
          : undefined,
      notes: bookingNotes.trim() || undefined,
      conversationId: bookingConvId || undefined,
      meetLink,
      googleEventId,
    });

    setBookingSubmitting(false);

    if (!result.ok) {
      setBookingError(result.error);
      return;
    }

    onBookingCreated(result.appointment.id, startOfDayLocal(startsAtDate));
    onClose();

    pushToast({
      title: `Booked: ${result.appointment.customerName}`,
      description: `${result.appointment.serviceName} at ${formatHourLabel(
        bookingHour
      )}${result.appointment.meetLink ? ' · Google Meet attached' : ''}`,
      action: {
        label: 'Undo',
        onClick: () => {
          dataService.removeAppointment(result.appointment.id);
          if (googleEventId) {
            void pushCalendarDelete(
              tenant.id,
              googleEventId,
              integration.googleCalendar.selectedCalendarId
            );
          }
          pushToast({ title: 'Booking undone and removed from calendar' });
        },
      },
    });
  }

  function handleCreateTask(e: React.FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) {
      setTaskError('Please enter a task description.');
      return;
    }
    const linkedConv = conversations.find((c) => c.id === taskConvId);
    const created = dataService.addTask(tenant.id, {
      title: taskTitle.trim(),
      priority: taskPriority,
      dueTime: taskDueTime.trim() || (taskGroup === 'due_today' ? 'Today' : 'Upcoming'),
      group: taskGroup,
      conversationId: linkedConv?.id,
      contactName: linkedConv?.contactName,
    });
    onClose();
    pushToast({
      title: 'Task added to Task Intelligence',
      description: created.title,
    });
  }

  const selectedService = tenant.services.find((s) => s.id === bookingServiceId);

  return (
    <div className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg rounded-3xl bg-[#11131D]/90 backdrop-blur-2xl border border-white/[0.1] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_24px_64px_rgba(0,0,0,0.7)] space-y-4 my-6"
          >
            {/* Header + Tab Switcher */}
            <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] pb-3">
              <div className="space-y-2">
                <h3 className="font-display text-base font-bold text-slate-50">
                  {tab === 'booking'
                    ? `New ${isHQ ? 'Event / Meeting' : 'Booked Job'}`
                    : 'New Follow-Up Task'}
                </h3>
                <div className="inline-flex p-0.5 rounded-xl bg-[#07080C] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setTab('booking')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      tab === 'booking'
                        ? 'bg-gradient-to-b from-sky-500 to-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    {isHQ ? 'Event / Booking' : 'Booked Job'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('task')}
                    className={`px-3 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      tab === 'task'
                        ? 'bg-gradient-to-b from-sky-500 to-blue-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <ListTodo className="w-3.5 h-3.5" />
                    Task
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="text-slate-400 hover:text-white cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {tab === 'booking' ? (
              <form
                onSubmit={(e) => void handleCreateBooking(e)}
                className="space-y-3"
              >
                <p className="text-[11px] text-slate-400">
                  Checks conflicts against buffers &amp; Google Calendar, syncs notifications, and logs confirmation in 3-Pane Chat.
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      required
                      value={bookingDateStr}
                      onChange={(e) => setBookingDateStr(e.target.value)}
                      className="os-input w-full rounded-xl px-3 py-2 font-mono-num text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Start Time
                    </label>
                    <select
                      value={bookingHour}
                      onChange={(e) => setBookingHour(Number(e.target.value))}
                      className="os-input w-full rounded-xl px-3 py-2 font-mono-num text-xs"
                    >
                      {Array.from({ length: 16 }, (_, idx) => idx + 6).map(
                        (h) => (
                          <option key={h} value={h}>
                            {formatHourLabel(h)}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isHQ ? 'Demo / Meeting Type' : 'Service'}
                  </label>
                  <select
                    value={bookingServiceId}
                    onChange={(e) => setBookingServiceId(e.target.value)}
                    className="os-input w-full rounded-xl px-3 py-2 text-xs"
                  >
                    {tenant.services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.durationMins}m · ${s.defaultPrice})
                      </option>
                    ))}
                    <option value="__custom__">+ Custom appointment...</option>
                  </select>
                </div>

                {bookingServiceId === '__custom__' && (
                  <div className="rounded-xl bg-[#090B12]/90 border border-sky-400/25 p-3 space-y-2.5">
                    <div>
                      <label className="block text-[11px] text-sky-200 mb-1">
                        Custom Appointment Title
                      </label>
                      <input
                        type="text"
                        required
                        value={customServiceName}
                        onChange={(e) => setCustomServiceName(e.target.value)}
                        placeholder={isHQ ? 'e.g. Custom Partner Strategy Call' : 'e.g. Custom On-Site Inspection'}
                        className="os-input w-full rounded-lg px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Duration (mins)
                        </label>
                        <select
                          value={customDurationMins}
                          onChange={(e) => setCustomDurationMins(Number(e.target.value))}
                          className="os-input w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                        >
                          {[15, 30, 45, 60, 90, 120, 180, 240].map((m) => (
                            <option key={m} value={m}>
                              {m} min
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Price ($)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={customPrice}
                          onChange={(e) => setCustomPrice(e.target.value)}
                          placeholder="0"
                          className="os-input w-full rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {conversations.length > 0 && (
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Link Existing Chat Contact (Optional)
                    </label>
                    <select
                      value={bookingConvId}
                      onChange={(e) =>
                        handleSelectExistingContact(e.target.value)
                      }
                      className="os-input w-full rounded-xl px-3 py-2 text-xs"
                    >
                      <option value="">
                        + Enter New Contact Details Below
                      </option>
                      {conversations.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.contactName} ({c.contactPhone})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Customer Name
                    </label>
                    <input
                      type="text"
                      required
                      value={bookingName}
                      onChange={(e) => setBookingName(e.target.value)}
                      placeholder="Alex Mercer"
                      className="os-input w-full rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={bookingPhone}
                      onChange={(e) => setBookingPhone(e.target.value)}
                      placeholder="+1 (403) 555-0192"
                      className="os-input w-full rounded-xl px-3 py-2 font-mono-num text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Email (Optional)
                    </label>
                    <input
                      type="email"
                      value={bookingEmail}
                      onChange={(e) => setBookingEmail(e.target.value)}
                      placeholder="customer@example.com"
                      className="os-input w-full rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Notes (Optional)
                    </label>
                    <input
                      type="text"
                      value={bookingNotes}
                      onChange={(e) => setBookingNotes(e.target.value)}
                      placeholder="Gate code, prep details..."
                      className="os-input w-full rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-sky-500/10 border border-sky-400/25 p-3">
                  <span className="text-xs text-sky-200 inline-flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5" />
                    Attach Google Meet video link
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={bookingAttachMeet}
                    aria-label="Attach Google Meet video link"
                    onClick={() => setBookingAttachMeet((v) => !v)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                      bookingAttachMeet
                        ? 'bg-sky-500 border-sky-400'
                        : 'bg-[#07080C] border-white/20'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                        bookingAttachMeet ? 'translate-x-4' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                {selectedService?.depositAmount && (
                  <div className="flex items-center justify-between rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3">
                    <span className="text-xs text-emerald-200">
                      Collect ${selectedService.depositAmount} priority deposit
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={bookingPayDeposit}
                      aria-label="Collect priority deposit"
                      onClick={() => setBookingPayDeposit((v) => !v)}
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                        bookingPayDeposit
                          ? 'bg-emerald-500 border-emerald-400'
                          : 'bg-[#07080C] border-white/20'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                          bookingPayDeposit ? 'translate-x-4' : 'translate-x-0.5'
                        }`}
                      />
                    </button>
                  </div>
                )}

                {bookingError && (
                  <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                    {bookingError}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="pd-btn-secondary px-4 py-2 rounded-xl text-xs text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={bookingSubmitting}
                    className="os-btn-primary px-5 py-2 rounded-xl disabled:opacity-50 text-xs font-semibold cursor-pointer"
                  >
                    {bookingSubmitting ? 'Locking Slot...' : 'Confirm Booking'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleCreateTask} className="space-y-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Task Description
                  </label>
                  <input
                    type="text"
                    required
                    value={taskTitle}
                    onChange={(e) => {
                      setTaskTitle(e.target.value);
                      setTaskError('');
                    }}
                    placeholder={
                      isHQ
                        ? 'Send follow-up walkthrough link & ROI breakdown'
                        : 'Confirm driveway access & send estimate reminder'
                    }
                    className="os-input w-full rounded-xl px-3 py-2.5 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Priority
                    </label>
                    <select
                      value={taskPriority}
                      onChange={(e) =>
                        setTaskPriority(
                          e.target.value as 'high' | 'medium' | 'low'
                        )
                      }
                      className="os-input w-full rounded-xl px-3 py-2 text-xs"
                    >
                      <option value="high">High Urgency</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Schedule Group
                    </label>
                    <select
                      value={taskGroup}
                      onChange={(e) =>
                        setTaskGroup(e.target.value as 'due_today' | 'upcoming')
                      }
                      className="os-input w-full rounded-xl px-3 py-2 text-xs"
                    >
                      <option value="due_today">Due Today</option>
                      <option value="upcoming">Upcoming</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Due Label
                  </label>
                  <input
                    type="text"
                    value={taskDueTime}
                    onChange={(e) => setTaskDueTime(e.target.value)}
                    placeholder="Today, 4:00 PM"
                    className="os-input w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>

                {conversations.length > 0 && (
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Link to {isHQ ? 'Outreach Contact / Deal' : 'Customer / Job Request'} (Optional)
                    </label>
                    <select
                      value={taskConvId}
                      onChange={(e) => setTaskConvId(e.target.value)}
                      className="os-input w-full rounded-xl px-3 py-2 text-xs"
                    >
                      <option value="">No linked contact</option>
                      {conversations.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.contactName} — {c.requestedService}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {taskError && (
                  <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
                    {taskError}
                  </p>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="pd-btn-secondary px-4 py-2 rounded-xl text-xs text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="os-btn-primary px-5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Create Task
                  </button>
                </div>
              </form>
            )}
      </motion.div>
    </div>
  );
}
