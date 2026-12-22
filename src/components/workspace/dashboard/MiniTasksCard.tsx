'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  CheckCircle2,
  Circle,
  Plus,
  Clock,
  X,
} from 'lucide-react';
import { TaskItem, WorkspaceView } from '@/types/pocketdesk';

interface MiniTasksCardProps {
  tasks: TaskItem[];
  onAddTask: (title: string, priority: 'high' | 'medium' | 'low') => void;
  onToggleTask: (task: TaskItem) => void;
  onNavigate: (view: WorkspaceView, targetId?: string) => void;
}

export function MiniTasksCard({
  tasks,
  onAddTask,
  onToggleTask,
  onNavigate,
}: MiniTasksCardProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [filter, setFilter] = useState<'active' | 'completed'>('active');

  const activeTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.completed)
        .sort((a, b) => {
          const rank = { high: 0, medium: 1, low: 2 };
          return rank[a.priority] - rank[b.priority];
        }),
    [tasks]
  );

  const completedTasks = useMemo(
    () => tasks.filter((t) => t.completed),
    [tasks]
  );

  const visibleTasks = filter === 'active' ? activeTasks : completedTasks;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = title.trim();
    if (!cleaned) return;
    onAddTask(cleaned, priority);
    setTitle('');
    setPriority('medium');
    setFilter('active');
    setShowAddForm(false);
  }

  return (
    <section className="rounded-2xl bg-[#11131D]/95 border border-white/10 p-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <CheckSquare className="w-4 h-4 text-emerald-400" />
          <h3 className="font-display text-xs font-semibold uppercase tracking-[0.14em] text-slate-100">
            Mini Tasks
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-violet-600/80 border border-white/10 text-[11px] font-medium text-slate-100 inline-flex items-center gap-1 transition-colors cursor-pointer"
        >
          {showAddForm ? (
            <>
              <X className="w-3 h-3" />
              Close
            </>
          ) : (
            <>
              <Plus className="w-3 h-3" />
              Add Task
            </>
          )}
        </button>
      </div>

      {/* Inline Add Task Form */}
      {showAddForm && (
        <form onSubmit={handleSubmit} className="mb-3 flex items-center gap-1.5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Follow-up or job prep task..."
            aria-label="New task title"
            autoFocus
            className="flex-1 min-w-0 bg-[#07080D] border border-white/15 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-violet-400/60"
          />
          <select
            value={priority}
            onChange={(e) =>
              setPriority(e.target.value as 'high' | 'medium' | 'low')
            }
            aria-label="Task priority"
            className="bg-[#07080D] border border-white/15 rounded-lg px-1.5 py-1.5 text-[11px] text-slate-300 focus:outline-none"
          >
            <option value="high">High</option>
            <option value="medium">Med</option>
            <option value="low">Low</option>
          </select>
          <button
            type="submit"
            aria-label="Save task"
            className="px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-medium text-white cursor-pointer transition-colors"
          >
            Add
          </button>
        </form>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 mb-2.5">
        <button
          type="button"
          onClick={() => setFilter('active')}
          className={`px-2 py-0.5 rounded-md text-[10px] font-mono-num uppercase border transition-colors cursor-pointer ${
            filter === 'active'
              ? 'bg-violet-600/25 border-violet-400/45 text-white'
              : 'bg-white/[0.02] border-white/10 text-slate-400 hover:text-slate-200'
          }`}
        >
          Open ({activeTasks.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('completed')}
          className={`px-2 py-0.5 rounded-md text-[10px] font-mono-num uppercase border transition-colors cursor-pointer ${
            filter === 'completed'
              ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
              : 'bg-white/[0.02] border-white/10 text-slate-400 hover:text-slate-200'
          }`}
        >
          Done ({completedTasks.length})
        </button>
      </div>

      {/* Tasks List */}
      <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-0.5">
        {visibleTasks.length === 0 ? (
          <div className="rounded-xl bg-[#07080D]/70 border border-dashed border-white/10 px-3 py-4 text-center">
            <p className="text-[11px] text-slate-500">
              {filter === 'active'
                ? 'No open tasks. Click + Add Task to create one.'
                : 'No completed tasks yet.'}
            </p>
          </div>
        ) : (
          visibleTasks.map((task) => (
            <div
              key={task.id}
              className="rounded-xl bg-white/[0.02] hover:bg-white/[0.05] border border-white/10 px-2.5 py-2 flex items-start gap-2 transition-colors"
            >
              <button
                type="button"
                onClick={() => onToggleTask(task)}
                aria-label={task.completed ? 'Reopen task' : 'Complete task'}
                className="mt-0.5 text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
              >
                {task.completed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Circle className="w-4 h-4" />
                )}
              </button>

              <div className="flex-1 min-w-0">
                <p
                  className={`text-xs font-medium leading-snug ${
                    task.completed
                      ? 'line-through text-slate-500'
                      : 'text-slate-100'
                  }`}
                >
                  {task.title}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <span
                    className={`text-[9px] font-mono-num uppercase px-1.5 py-0.5 rounded border ${
                      task.priority === 'high'
                        ? 'bg-red-500/10 border-red-500/30 text-red-300'
                        : task.priority === 'medium'
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {task.priority}
                  </span>
                  <span className="font-mono-num text-[10px] text-slate-400 inline-flex items-center gap-0.5">
                    <Clock className="w-2.5 h-2.5" />
                    {task.dueTime}
                  </span>
                  {task.conversationId && (
                    <button
                      type="button"
                      onClick={() => onNavigate('inbox', task.conversationId)}
                      className="text-[10px] text-violet-300 hover:underline truncate max-w-[110px] cursor-pointer"
                    >
                      {task.contactName || 'Open chat'} →
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Summary */}
      <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[10px] font-mono-num text-slate-500">
        <span>
          {activeTasks.length} active · {completedTasks.length} completed
        </span>
        <span>
          {activeTasks.filter((t) => t.priority === 'high').length} high priority
        </span>
      </div>
    </section>
  );
}
