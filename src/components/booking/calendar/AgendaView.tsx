'use client';

import React, { useMemo } from 'react';
import {
  CalendarClock,
  Clock,
  Phone,
  Plus,
  Video,
} from 'lucide-react';
import { Appointment } from '@/types/pocketdesk';
import {
  getAppointmentDurationMins,
  isAppointmentPrepReady,
  statusPillClasses,
  toDateKey,
} from './calendarUtils';

interface AgendaViewProps {
  appointments: Appointment[];
  cursorDate: Date;
  todayKey: string;
  hydrated: boolean;
  isHQ: boolean;
  onSelectAppointment: (apt: Appointment) => void;
  onBookNew: (dateKey: string) => void;
}

export function AgendaView({
  appointments,
  cursorDate,
  todayKey,
  hydrated,
  isHQ,
  onSelectAppointment,
  onBookNew,
}: AgendaViewProps) {
  const cursorStartMs = useMemo(() => {
    const d = new Date(
      cursorDate.getFullYear(),
      cursorDate.getMonth(),
      cursorDate.getDate(),
      0,
      0,
      0,
      0
    );
    return d.getTime();
  }, [cursorDate]);

  const groupedDays = useMemo(() => {
    const fromCursor = appointments.filter(
      (a) => new Date(a.startsAt).getTime() >= cursorStartMs
    );
    const list = fromCursor.length > 0 ? fromCursor : appointments;
    const map = new Map<string, Appointment[]>();
    for (const apt of list) {
      const key = toDateKey(new Date(apt.startsAt));
      const arr = map.get(key) || [];
      arr.push(apt);
      map.set(key, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => (a > b ? 1 : -1));
  }, [appointments, cursorStartMs]);

  if (groupedDays.length === 0) {
    return (
      <div className="p-10 text-center space-y-3">
        <CalendarClock className="w-8 h-8 text-violet-400/80 mx-auto" />
        <div>
          <p className="font-display text-sm font-bold text-slate-100">
            No {isHQ ? 'appointments' : 'booked jobs'} in agenda
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Schedule a new {isHQ ? 'meeting' : 'job'} or clear your status filter to see upcoming bookings.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onBookNew(toDateKey(cursorDate))}
          className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          New {isHQ ? 'Event' : 'Booking'}
        </button>
      </div>
    );
  }

  return (
    <div className="divide-y divide-white/[0.06] max-h-[640px] overflow-y-auto">
      {groupedDays.map(([dateKey, dayApts]) => {
        const [y, m, d] = dateKey.split('-').map(Number);
        const dateObj = new Date(y, m - 1, d, 12, 0, 0, 0);
        const isToday = hydrated && dateKey === todayKey;

        return (
          <div key={dateKey} className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`font-display text-xs font-bold ${
                    isToday ? 'text-violet-300' : 'text-slate-200'
                  }`}
                >
                  {dateObj.toLocaleDateString([], {
                    weekday: 'long',
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
                {isToday && (
                  <span className="text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded bg-violet-600/30 border border-violet-400/50 text-violet-200">
                    Today
                  </span>
                )}
                <span className="text-[11px] font-mono-num text-slate-500">
                  {dayApts.length}{' '}
                  {dayApts.length === 1 ? 'booking' : 'bookings'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onBookNew(dateKey)}
                className="text-[11px] text-violet-300 hover:text-violet-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
            </div>

            <div className="space-y-2">
              {dayApts.map((apt) => {
                const prepReady = isAppointmentPrepReady(apt);
                const mins = getAppointmentDurationMins(apt);
                return (
                  <div
                    key={apt.id}
                    onClick={() => onSelectAppointment(apt)}
                    className="rounded-xl bg-[#0B0D14]/90 hover:bg-white/[0.05] border border-white/10 hover:border-violet-500/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer transition-all"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-20 shrink-0 font-mono-num text-xs text-slate-200 pt-0.5">
                        <p className="font-bold">
                          {new Date(apt.startsAt).toLocaleTimeString([], {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </p>
                        <p className="text-[10px] text-slate-500">{mins}m</p>
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-100 truncate">
                            {apt.customerName}
                          </span>
                          <span
                            className={`text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded border ${statusPillClasses(
                              apt.status
                            )}`}
                          >
                            {apt.status.replace('_', ' ')}
                          </span>
                          <span
                            className={`text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded border ${
                              prepReady
                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                : 'bg-violet-500/15 border-violet-500/35 text-violet-200'
                            }`}
                          >
                            {prepReady ? 'Prep Ready' : 'Needs Prep'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 truncate">
                          {apt.serviceName}
                        </p>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            {apt.customerPhone}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-violet-400" />
                            {new Date(apt.startsAt).toLocaleTimeString([], {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}{' '}
                            –{' '}
                            {new Date(apt.endsAt).toLocaleTimeString([], {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      {apt.meetLink && (
                        <a
                          href={apt.meetLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Video className="w-3 h-3" />
                          Meet
                        </a>
                      )}
                      <span className="font-mono-num text-xs font-bold text-emerald-400">
                        ${apt.price}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
