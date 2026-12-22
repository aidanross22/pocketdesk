'use client';

import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Video,
  ArrowUpRight,
} from 'lucide-react';
import { Appointment } from '@/types/pocketdesk';

interface MiniCalendarCardProps {
  appointments: Appointment[];
  isHQ: boolean;
  onOpenCalendar: () => void;
}

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function MiniCalendarCard({
  appointments,
  isHQ,
  onOpenCalendar,
}: MiniCalendarCardProps) {
  const today = useMemo(() => new Date(), []);
  const todayKey = dateKey(today);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedKey, setSelectedKey] = useState(todayKey);

  // Map YYYY-MM-DD -> appointments
  const appointmentsByDay = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    appointments
      .filter((a) => a.status !== 'cancelled')
      .forEach((apt) => {
        const d = new Date(apt.startsAt);
        if (Number.isNaN(d.getTime())) return;
        const key = dateKey(d);
        const list = map.get(key) ?? [];
        list.push(apt);
        map.set(key, list);
      });
    map.forEach((list) =>
      list.sort(
        (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
      )
    );
    return map;
  }, [appointments]);

  const monthLabel = useMemo(() => {
    return new Date(viewYear, viewMonth, 1)
      .toLocaleDateString([], { month: 'long', year: 'numeric' })
      .toUpperCase();
  }, [viewYear, viewMonth]);

  const calendarCells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: ({ day: number; key: string } | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const key = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(
        day
      ).padStart(2, '0')}`;
      cells.push({ day, key });
    }
    return cells;
  }, [viewYear, viewMonth]);

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const selectedAppointments = appointmentsByDay.get(selectedKey) ?? [];

  const selectedDateLabel = useMemo(() => {
    if (selectedKey === todayKey) return 'Today';
    const [y, m, d] = selectedKey.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
    });
  }, [selectedKey, todayKey]);

  return (
    <section className="rounded-2xl bg-[#11131D]/95 border border-white/10 p-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-4 h-4 text-violet-400" />
          <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-slate-100">
            Mini Calendar
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="font-mono-num text-[11px] font-medium text-slate-300">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="p-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-slate-300 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="p-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 text-slate-300 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
        {WEEKDAYS.map((day) => (
          <span
            key={day}
            className="text-[9px] font-mono-num font-medium text-slate-500 tracking-wider"
          >
            {day}
          </span>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {calendarCells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-8" />;
          }
          const isToday = cell.key === todayKey;
          const isSelected = cell.key === selectedKey;
          const count = appointmentsByDay.get(cell.key)?.length ?? 0;

          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => setSelectedKey(cell.key)}
              className={`relative h-8 rounded-lg flex flex-col items-center justify-center text-xs font-mono-num transition-all cursor-pointer ${
                isToday
                  ? 'bg-gradient-to-br from-violet-600 to-emerald-500 text-white font-bold shadow-[0_0_16px_rgba(124,58,237,0.5)]'
                  : isSelected
                  ? 'bg-violet-500/20 border border-violet-400/60 text-white font-semibold'
                  : 'text-slate-300 hover:bg-white/[0.06]'
              }`}
            >
              <span>{cell.day}</span>
              {count > 0 && (
                <span
                  className={`absolute bottom-0.5 w-1 h-1 rounded-full ${
                    isToday ? 'bg-white' : 'bg-emerald-400'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Appointments */}
      <div className="mt-3 pt-3 border-t border-white/10">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
            {selectedDateLabel} · {selectedAppointments.length}{' '}
            {isHQ ? 'bookings' : 'jobs'}
          </span>
          <button
            type="button"
            onClick={onOpenCalendar}
            className="text-[11px] text-violet-300 hover:text-violet-200 inline-flex items-center gap-0.5 cursor-pointer"
          >
            Full Calendar
            <ArrowUpRight className="w-3 h-3" />
          </button>
        </div>

        {selectedAppointments.length === 0 ? (
          <div className="rounded-xl bg-[#07080D]/70 border border-dashed border-white/10 px-3 py-3 text-center">
            <p className="text-[11px] text-slate-500">
              No {isHQ ? 'appointments' : 'booked jobs'} on {selectedDateLabel}.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[155px] overflow-y-auto pr-0.5">
            {selectedAppointments.map((apt) => (
              <div
                key={apt.id}
                onClick={onOpenCalendar}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenCalendar();
                  }
                }}
                className="rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 px-2.5 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="font-mono-num text-[11px] font-semibold text-emerald-300 shrink-0">
                    {new Date(apt.startsAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-100 truncate">
                      {apt.customerName}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {apt.serviceName}
                      {!isHQ && apt.price > 0 ? ` · $${apt.price}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {apt.meetLink ? (
                    <a
                      href={apt.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="px-2 py-0.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[10px] font-medium text-emerald-300 inline-flex items-center gap-1"
                    >
                      <Video className="w-2.5 h-2.5" />
                      Meet
                    </a>
                  ) : (
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-medium border ${
                        apt.status === 'confirmed'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                          : apt.status === 'completed'
                          ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                      }`}
                    >
                      {apt.status}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
