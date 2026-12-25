'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  MessageSquare,
  Plus,
  Sparkles,
  Zap,
} from 'lucide-react';
import { usePocketDesk } from '@/components/providers/PocketDeskProvider';
import { dataService } from '@/services/dataService';
import {
  AutomationWorkflow,
  Conversation,
  TaskItem,
  Tenant,
  WorkspaceView,
} from '@/types/pocketdesk';
import { computeTaskPriorityScore } from './calendarUtils';

type TaskRailTab = 'priority' | 'due_today' | 'linked' | 'automated';

interface TaskIntelligenceRailProps {
  tenant: Tenant;
  tasks: TaskItem[];
  conversations: Conversation[];
  workflows: AutomationWorkflow[];
  gcalSyncActive: boolean;
  onCreateTask: () => void;
  onNavigate?: (view: WorkspaceView, targetId?: string) => void;
}

export function TaskIntelligenceRail({
  tenant,
  tasks,
  conversations,
  workflows,
  gcalSyncActive,
  onCreateTask,
  onNavigate,
}: TaskIntelligenceRailProps) {
  const { pushToast } = usePocketDesk();
  const isHQ = tenant.id === 'hq';
  const [activeTab, setActiveTab] = useState<TaskRailTab>('priority');

  const convById = useMemo(() => {
    const map = new Map<string, Conversation>();
    for (const c of conversations) {
      map.set(c.id, c);
    }
    return map;
  }, [conversations]);

  const enrichedTasks = useMemo(() => {
    return tasks
      .map((task) => {
        const linkedConv = task.conversationId
          ? convById.get(task.conversationId)
          : undefined;
        const score = computeTaskPriorityScore(task, linkedConv);
        return { task, linkedConv, score };
      })
      .sort((a, b) => {
        if (a.task.completed !== b.task.completed) {
          return a.task.completed ? 1 : -1;
        }
        return b.score - a.score;
      });
  }, [tasks, convById]);

  const openTasks = useMemo(
    () => enrichedTasks.filter((item) => !item.task.completed),
    [enrichedTasks]
  );

  const visibleTasks = useMemo(() => {
    if (activeTab === 'priority') return openTasks;
    if (activeTab === 'due_today') {
      return openTasks.filter(
        ({ task }) =>
          task.group === 'due_today' || /today/i.test(task.dueTime)
      );
    }
    if (activeTab === 'linked') {
      return openTasks.filter(
        ({ task, linkedConv }) =>
          Boolean(linkedConv || task.conversationId || task.contactName)
      );
    }
    return [];
  }, [activeTab, openTasks]);

  const activeAutomations = useMemo(
    () => tenant.automations.filter((a) => a.enabled),
    [tenant.automations]
  );

  const publishedWorkflows = useMemo(
    () => workflows.filter((w) => w.status === 'published'),
    [workflows]
  );

  const totalAutoTriggers = useMemo(
    () =>
      tenant.automations.reduce((sum, a) => sum + (a.triggeredCount || 0), 0) +
      workflows.reduce((sum, w) => sum + (w.runCount || 0), 0),
    [tenant.automations, workflows]
  );

  function handleToggleTask(task: TaskItem) {
    const updated = dataService.toggleTaskCompleted(task.id);
    if (!updated) return;
    pushToast({
      title: updated.completed ? 'Task completed' : 'Task reopened',
      description: task.title,
      action: {
        label: 'Undo',
        onClick: () => {
          dataService.toggleTaskCompleted(task.id);
        },
      },
    });
  }

  const tabs: { id: TaskRailTab; label: string }[] = [
    { id: 'priority', label: 'Priority' },
    { id: 'due_today', label: 'Due Today' },
    { id: 'linked', label: isHQ ? 'Linked Deals' : 'Linked Jobs' },
    { id: 'automated', label: 'Automated' },
  ];

  return (
    <aside className="os-panel flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/[0.06] bg-[#07080C] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
          <h2 className="font-display text-xs font-semibold uppercase tracking-[0.12em] text-slate-100 truncate">
            AI Task Intelligence
          </h2>
        </div>
        <button
          type="button"
          onClick={onCreateTask}
          className="px-2.5 py-1 rounded-lg pd-btn-secondary text-[11px] font-medium text-sky-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <Plus className="w-3 h-3" />
          Task
        </button>
      </div>

      {/* Sliding Tabs */}
      <div className="px-3 pt-1.5 border-b border-white/[0.06] bg-[#07080C]/60 flex items-center gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative px-2.5 py-2 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
              {active && (
                <motion.span
                  layoutId="hq-calendar-task-tab"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-x-1 bottom-0 h-[2px] rounded-full bg-[#38BDF8]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Task / Automation List */}
      <div className="p-3 space-y-2.5 flex-1 max-h-[540px] overflow-y-auto">
        {activeTab === 'automated' ? (
          <>
            {tenant.automations.length === 0 && workflows.length === 0 ? (
              <div className="rounded-xl bg-[#07080C]/60 border border-white/[0.06] p-5 text-center space-y-2">
                <Bot className="w-5 h-5 text-slate-500 mx-auto" />
                <p className="text-xs font-semibold text-slate-300">
                  No automations configured yet
                </p>
                <p className="text-[11px] text-slate-500">
                  Enable reminders and follow-ups in Automations.
                </p>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('automations')}
                    className="mt-1 px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-[11px] font-semibold text-sky-200 cursor-pointer"
                  >
                    Configure Automations
                  </button>
                )}
              </div>
            ) : (
              <>
                {tenant.automations.map((auto) => (
                  <div
                    key={auto.id}
                    className="rounded-xl bg-[#0B0D14]/90 border border-white/10 p-3 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-100 leading-snug">
                        {auto.title}
                      </p>
                      <span
                        className={`text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                          auto.enabled
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : 'bg-slate-500/15 border-slate-500/30 text-slate-400'
                        }`}
                      >
                        {auto.enabled ? 'Active' : 'Paused'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 leading-relaxed">
                      {auto.description}
                    </p>
                    <div className="flex items-center justify-between pt-1 text-[10px] font-mono-num text-slate-500">
                      <span>{auto.timingLabel}</span>
                      <span className="text-sky-300">
                        {auto.triggeredCount} run
                        {auto.triggeredCount === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>
                ))}

                {workflows.map((wf) => (
                  <div
                    key={wf.id}
                    className="rounded-xl bg-[#0B0D14]/90 border border-white/10 p-3 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-100 leading-snug">
                        {wf.name}
                      </p>
                      <span
                        className={`text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                          wf.status === 'published'
                            ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                            : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                        }`}
                      >
                        {wf.status}
                      </span>
                    </div>
                    {wf.description && (
                      <p className="text-[11px] text-slate-400">
                        {wf.description}
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-1 text-[10px] font-mono-num text-slate-500">
                      <span>{wf.nodes.length} steps</span>
                      <span className="text-sky-300">
                        {wf.runCount} run{wf.runCount === 1 ? '' : 's'}
                      </span>
                    </div>
                  </div>
                ))}
              </>
            )}
          </>
        ) : visibleTasks.length === 0 ? (
          <div className="rounded-xl bg-[#07080C]/60 border border-white/[0.06] p-5 text-center space-y-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-400/80 mx-auto" />
            <p className="text-xs font-semibold text-slate-200">
              {activeTab === 'due_today'
                ? 'Nothing due today'
                : activeTab === 'linked'
                ? isHQ
                  ? 'No deal-linked tasks open'
                  : 'No job-linked tasks open'
                : 'No open tasks right now'}
            </p>
            <p className="text-[11px] text-slate-500">
              Create a follow-up task or use the AI bar above to add one quickly.
            </p>
            <button
              type="button"
              onClick={onCreateTask}
              className="os-btn-primary mt-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              Create Task
            </button>
          </div>
        ) : (
          visibleTasks.map(({ task, linkedConv, score }) => {
            const scoreColor =
              score >= 85
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                : score >= 70
                ? 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                : 'bg-slate-500/15 border-slate-500/30 text-slate-300';

            const badgeLabel =
              task.priority === 'high'
                ? 'HIGH URGENCY'
                : task.group === 'due_today'
                ? 'DUE TODAY'
                : linkedConv
                ? isHQ
                  ? 'LINKED DEAL'
                  : 'LINKED JOB'
                : 'SCHEDULED';

            const badgeClass =
              task.priority === 'high'
                ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                : task.group === 'due_today'
                ? 'bg-amber-500/15 border-amber-500/35 text-amber-200'
                : 'bg-sky-500/15 border-sky-400/35 text-sky-200';

            return (
              <div
                key={task.id}
                className="rounded-xl bg-[#0B0D14]/90 border border-white/10 hover:border-[#00E5FF]/40 p-3 transition-colors"
              >
                <div className="flex items-start gap-2.5">
                  {/* Priority Score Badge */}
                  <div
                    className={`w-10 h-11 rounded-lg border flex flex-col items-center justify-center shrink-0 ${scoreColor}`}
                  >
                    <span className="text-[8px] font-mono-num uppercase opacity-80 leading-none">
                      PRI
                    </span>
                    <span className="font-mono-num text-sm font-bold leading-tight">
                      {score}
                    </span>
                  </div>

                  {/* Content */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-1.5">
                      <p className="text-xs font-semibold text-slate-100 leading-snug line-clamp-2">
                        {task.title}
                      </p>
                      <span
                        className={`text-[9px] font-mono-num px-1.5 py-0.5 rounded border shrink-0 ${badgeClass}`}
                      >
                        {badgeLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <Clock className="w-3 h-3 text-slate-500" />
                        {task.dueTime}
                      </span>
                      {(linkedConv || task.contactName) && (
                        <span className="truncate text-slate-300">
                          {linkedConv?.contactName || task.contactName}
                          {linkedConv && linkedConv.estimatedValue > 0
                            ? ` ($${linkedConv.estimatedValue.toLocaleString()})`
                            : ''}
                        </span>
                      )}
                    </div>

                    {/* Per-task Actions */}
                    <div className="flex items-center justify-end gap-1.5 pt-1">
                      {task.conversationId && onNavigate && (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('inbox', task.conversationId)
                          }
                          className="pd-btn-secondary px-2 py-1 rounded-lg text-[10px] font-medium text-slate-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <MessageSquare className="w-3 h-3 text-sky-300" />
                          Open Chat
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleTask(task)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[10px] font-semibold text-emerald-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Check className="w-3 h-3" />
                        Complete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Box: Automation Status */}
      <div className="p-3.5 border-t border-white/[0.07] bg-[#0B0D14]/90 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono-num uppercase tracking-wider text-slate-400 inline-flex items-center gap-1.5">
            <Zap className="w-3 h-3 text-emerald-400" />
            Automation Status
          </span>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('automations')}
              className="text-[10px] text-sky-300 hover:text-sky-200 inline-flex items-center gap-0.5 cursor-pointer"
            >
              Manage
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
        </div>

        <ul className="space-y-1.5 text-[11px] text-slate-300">
          <li className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              Active follow-up rules
            </span>
            <span className="font-mono-num text-emerald-300 shrink-0">
              {activeAutomations.length}/{tenant.automations.length}
            </span>
          </li>
          <li className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 truncate">
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  gcalSyncActive ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              Conflict &amp; calendar sync
            </span>
            <span
              className={`font-mono-num shrink-0 ${
                gcalSyncActive ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {gcalSyncActive ? 'Real-Time' : 'Local Only'}
            </span>
          </li>
          <li className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shrink-0" />
              Workflow runs &amp; triggers
            </span>
            <span className="font-mono-num text-sky-300 shrink-0">
              {totalAutoTriggers} ({publishedWorkflows.length} live)
            </span>
          </li>
        </ul>
      </div>
    </aside>
  );
}
