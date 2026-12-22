'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  CalendarDays,
  Clock,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import { Appointment, TaskItem, WorkspaceView } from '@/types/pocketdesk';
import {
  getAppointmentDurationMins,
  isAppointmentPrepReady,
} from './calendarUtils';

interface CalendarSummaryCardsProps {
  isHQ: boolean;
  tenantSlug: string;
  todayAppointments: Appointment[];
  todayConflictCount: number;
  tasks: TaskItem[];
  upcomingAppointments: Appointment[];
  weekBookedMins: number;
  weekAvailableMins: number;
  onNavigate?: (view: WorkspaceView, targetId?: string) => void;
}

export function CalendarSummaryCards({
  isHQ,
  tenantSlug,
  todayAppointments,
  todayConflictCount,
  tasks,
  upcomingAppointments,
  weekBookedMins,
  weekAvailableMins,
  onNavigate,
}: CalendarSummaryCardsProps) {
  // 1. Today's Schedule metrics
  const activeToday = todayAppointments.filter(
    (a) => a.status !== 'cancelled' && a.status !== 'no_show'
  );
  const todayBookedMins = activeToday.reduce(
    (sum, a) => sum + getAppointmentDurationMins(a),
    0
  );
  const todayBookedHours =
    Math.round((todayBookedMins / 60) * 10) / 10;

  // Mini bar visualization across 6 time buckets (8a-10a, 10a-12p, 12p-2p, 2p-4p, 4p-6p, 6p+)
  const timeBuckets = [8, 10, 12, 14, 16, 18].map((startH) => {
    const count = activeToday.filter((a) => {
      const h = new Date(a.startsAt).getHours();
      return h >= startH && h < startH + 2;
    }).length;
    return count;
  });
  const maxBucket = Math.max(1, ...timeBuckets);

  // 2. Task Priority metrics
  const openTasks = tasks.filter((t) => !t.completed);
  const highUrgencyTasks = openTasks.filter((t) => t.priority === 'high');
  const dueTodayTasks = openTasks.filter(
    (t) => t.group === 'due_today' || /today/i.test(t.dueTime)
  );
  const urgencyRatio =
    openTasks.length > 0 ? highUrgencyTasks.length / openTasks.length : 0;
  // Semi-circle gauge arc (radius 22, circumference ~69.1)
  const gaugeRadius = 22;
  const gaugeArcLen = Math.PI * gaugeRadius;
  const gaugeFill = gaugeArcLen * Math.min(1, Math.max(0.06, urgencyRatio));

  // 3. Meeting / Job Prep metrics
  const needsPrepCount = upcomingAppointments.filter(
    (a) => !isAppointmentPrepReady(a)
  ).length;
  const readyPrepCount = upcomingAppointments.length - needsPrepCount;
  const prepHref = isHQ ? '/hq/booking' : `/app/${tenantSlug}/booking`;

  // 4. Time-Blocking metrics
  const allocationPct =
    weekAvailableMins > 0
      ? Math.min(100, Math.round((weekBookedMins / weekAvailableMins) * 100))
      : 0;
  const weekBookedHrs = Math.round((weekBookedMins / 60) * 10) / 10;
  const weekAvailHrs = Math.round((weekAvailableMins / 60) * 10) / 10;
  const ringRadius = 20;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (allocationPct / 100) * ringCircumference;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
      {/* CARD 1: TODAY'S SCHEDULE */}
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 flex items-center justify-between gap-3 hover:border-violet-500/35 transition-colors">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
            <CalendarDays className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span>Today&apos;s Schedule</span>
          </div>
          <p className="font-display text-sm sm:text-[15px] font-bold text-slate-50 truncate">
            {activeToday.length}{' '}
            {isHQ
              ? activeToday.length === 1
                ? 'Meeting'
                : 'Meetings'
              : activeToday.length === 1
              ? 'Booked Job'
              : 'Booked Jobs'}{' '}
            <span className="text-slate-500 font-normal">·</span>{' '}
            <span className="font-mono-num text-violet-300">
              {todayBookedHours}h
            </span>
          </p>
          <p
            className={`text-[11px] truncate ${
              todayConflictCount > 0 ? 'text-amber-300' : 'text-emerald-400/90'
            }`}
          >
            {todayConflictCount > 0
              ? `${todayConflictCount} conflict${
                  todayConflictCount === 1 ? '' : 's'
                } detected`
              : activeToday.length > 0
              ? 'No conflicts detected'
              : 'Open schedule today'}
          </p>
        </div>

        {/* Mini hourly timeline bar sparkline */}
        <div
          aria-hidden="true"
          className="flex items-center gap-1 h-11 px-2 rounded-xl bg-[#07080D]/80 border border-white/[0.06] shrink-0"
        >
          {timeBuckets.map((count, idx) => {
            const hPct = count > 0 ? Math.max(28, (count / maxBucket) * 100) : 14;
            const barColor =
              count === 0
                ? 'bg-slate-700/60'
                : idx % 2 === 0
                ? 'bg-violet-500'
                : 'bg-emerald-400';
            return (
              <div
                key={idx}
                className="w-1.5 h-7 flex items-center justify-center"
              >
                <div
                  style={{ height: `${hPct}%` }}
                  className={`w-full rounded-full ${barColor} transition-all`}
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* CARD 2: TASK PRIORITY */}
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 flex items-center justify-between gap-3 hover:border-violet-500/35 transition-colors">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
            <ListChecks className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Task Priority</span>
          </div>
          <p className="font-display text-sm sm:text-[15px] font-bold text-slate-50 truncate">
            {openTasks.length} Pending{' '}
            <span className="text-slate-500 font-normal">·</span>{' '}
            <span
              className={`font-mono-num ${
                highUrgencyTasks.length > 0
                  ? 'text-amber-300'
                  : 'text-emerald-300'
              }`}
            >
              {highUrgencyTasks.length} Urgent
            </span>
          </p>
          <p className="text-[11px] text-slate-400 truncate">
            {openTasks.length === 0
              ? 'All tasks completed'
              : `${dueTodayTasks.length} due today · ${
                  tasks.length - openTasks.length
                } done`}
          </p>
        </div>

        {/* Semi-circle urgency gauge */}
        <div className="relative w-14 h-10 shrink-0 flex items-end justify-center">
          <svg viewBox="0 0 56 34" className="w-14 h-9 overflow-visible">
            <path
              d="M 6 28 A 22 22 0 0 1 50 28"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M 6 28 A 22 22 0 0 1 50 28"
              fill="none"
              stroke={
                highUrgencyTasks.length > 0
                  ? 'url(#urgencyGrad)'
                  : '#10B981'
              }
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={`${gaugeFill} ${gaugeArcLen}`}
            />
            <defs>
              <linearGradient
                id="urgencyGrad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="55%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#F43F5E" />
              </linearGradient>
            </defs>
          </svg>
          <span className="absolute bottom-0 text-[9px] font-mono-num font-bold text-slate-300">
            {openTasks.length > 0 ? `${Math.round(urgencyRatio * 100)}%` : '0%'}
          </span>
        </div>
      </div>

      {/* CARD 3: MEETING / JOB PREP */}
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 flex items-center justify-between gap-3 hover:border-violet-500/35 transition-colors">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span>{isHQ ? 'Meeting Prep' : 'Job Prep'}</span>
          </div>
          <p className="font-display text-sm sm:text-[15px] font-bold text-slate-50 truncate">
            {needsPrepCount}{' '}
            {needsPrepCount === 1 ? 'Needs Prep' : 'Need Prep'}
          </p>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-slate-400 truncate">
              {readyPrepCount}/{upcomingAppointments.length} ready
            </span>
            {onNavigate ? (
              <button
                type="button"
                onClick={() => onNavigate('booking_hub')}
                className="inline-flex items-center gap-0.5 text-violet-300 hover:text-violet-200 font-medium shrink-0 cursor-pointer"
              >
                Open Prep
                <ArrowUpRight className="w-3 h-3" />
              </button>
            ) : (
              <Link
                href={prepHref}
                className="inline-flex items-center gap-0.5 text-violet-300 hover:text-violet-200 font-medium shrink-0"
              >
                Open Prep
                <ArrowUpRight className="w-3 h-3" />
              </Link>
            )}
          </div>
        </div>

        {/* Mini prep readiness line visual */}
        <div
          aria-hidden="true"
          className="w-14 h-10 shrink-0 flex items-center justify-center"
        >
          <svg viewBox="0 0 56 36" className="w-14 h-9">
            <defs>
              <linearGradient
                id="prepLineGrad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#7C3AED" />
                <stop offset="100%" stopColor="#10B981" />
              </linearGradient>
            </defs>
            <path
              d={
                upcomingAppointments.length === 0
                  ? 'M 4 28 L 52 28'
                  : needsPrepCount === 0
                  ? 'M 4 26 Q 18 22, 28 14 T 52 6'
                  : 'M 4 28 Q 16 24, 28 20 T 52 12'
              }
              fill="none"
              stroke="url(#prepLineGrad)"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle
              cx="52"
              cy={
                upcomingAppointments.length === 0
                  ? 28
                  : needsPrepCount === 0
                  ? 6
                  : 12
              }
              r="3"
              fill="#10B981"
            />
          </svg>
        </div>
      </div>

      {/* CARD 4: TIME-BLOCKING */}
      <div className="rounded-2xl bg-[#11131D]/90 border border-white/10 p-4 flex items-center justify-between gap-3 hover:border-violet-500/35 transition-colors">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-mono-num uppercase tracking-wider text-slate-400">
            <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Time-Blocking</span>
          </div>
          <p className="font-display text-sm sm:text-[15px] font-bold text-slate-50 truncate">
            <span className="font-mono-num text-emerald-300">
              {allocationPct}%
            </span>{' '}
            Booked Capacity
          </p>
          <p className="text-[11px] text-slate-400 truncate font-mono-num">
            {weekBookedHrs}h of {weekAvailHrs}h available
          </p>
        </div>

        {/* SVG Ring Chart */}
        <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 48 48"
            className="w-12 h-12 -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="24"
              cy="24"
              r={ringRadius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="4.5"
            />
            <circle
              cx="24"
              cy="24"
              r={ringRadius}
              fill="none"
              stroke="url(#ringGrad)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
            />
            <defs>
              <linearGradient
                id="ringGrad"
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#7C3AED" />
                <stop offset="100%" stopColor="#10B981" />
              </linearGradient>
            </defs>
          </svg>
          <span className="absolute text-[10px] font-mono-num font-bold text-slate-200">
            {allocationPct}%
          </span>
        </div>
      </div>
    </div>
  );
}
