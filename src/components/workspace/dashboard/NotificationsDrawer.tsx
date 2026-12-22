'use client';

import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bell, X } from 'lucide-react';
import {
  NotificationCategory,
  NotificationItem,
  WorkspaceView,
} from '@/types/pocketdesk';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  isHQ: boolean;
  notifications: NotificationItem[];
  onMarkRead: (notificationId: string) => void;
  onMarkAllRead: () => void;
  onNavigate: (view: WorkspaceView, targetId?: string) => void;
  onNewRequest: () => void;
}

export function NotificationsDrawer({
  open,
  onClose,
  isHQ,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
  onNewRequest,
}: NotificationsDrawerProps) {
  const [filter, setFilter] = useState<'all' | NotificationCategory>('all');

  const visibleNotifs = useMemo(() => {
    if (filter === 'all') return notifications;
    return notifications.filter((n) => n.category === filter);
  }, [notifications, filter]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75] flex justify-end bg-black/60 backdrop-blur-xs">
          <button
            type="button"
            aria-label="Close notifications"
            onClick={onClose}
            className="flex-1 cursor-default"
          />
          <motion.aside
            initial={{ x: 360, opacity: 0.6 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 360, opacity: 0.6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md h-full bg-[#11131D]/88 backdrop-blur-2xl border-l border-white/[0.1] p-5 flex flex-col shadow-[inset_1px_0_0_rgba(255,255,255,0.06),-20px_0_60px_-20px_rgba(0,0,0,0.85)]"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="pd-icon-badge bg-sky-500/12 border border-sky-400/25 text-sky-300">
                  <Bell className="w-3.5 h-3.5" />
                </span>
                <h3 className="font-display text-sm font-semibold text-slate-100">
                  Live Notifications
                </h3>
                {unreadCount > 0 && (
                  <span className="font-mono-num text-[11px] px-1.5 py-0.5 rounded-full bg-blue-600 text-white">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="text-[11px] text-sky-300 hover:text-sky-200 transition-colors cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close notifications panel"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap gap-1.5 my-3.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'reply', label: 'Replies' },
                  { id: 'booking', label: 'Bookings' },
                  { id: 'alert', label: 'Alerts' },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilter(pill.id)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors cursor-pointer ${
                    filter === pill.id
                      ? 'bg-sky-500/20 border-sky-400/45 text-white'
                      : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {visibleNotifs.length === 0 ? (
                <div className="rounded-xl bg-[#07080D]/80 border border-dashed border-white/10 p-6 text-center">
                  <p className="text-xs text-slate-400">
                    No alerts in this filter yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNewRequest();
                    }}
                    className="mt-3 px-3 py-1.5 rounded-lg os-btn-primary text-xs font-medium cursor-pointer"
                  >
                    + {isHQ ? 'Add Contact' : 'New Job Request'}
                  </button>
                </div>
              ) : (
                visibleNotifs.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      onMarkRead(n.id);
                      onClose();
                      if (n.targetView) {
                        onNavigate(n.targetView, n.targetId);
                      }
                    }}
                    className={`w-full text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                      n.read
                        ? 'bg-white/[0.02] border-white/5 hover:border-white/15'
                        : 'bg-sky-500/[0.08] border-sky-400/30 hover:border-sky-400/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {!n.read && (
                          <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
                        )}
                        <p className="text-xs font-semibold text-slate-100 truncate">
                          {n.title}
                        </p>
                      </div>
                      <span className="font-mono-num text-[10px] text-slate-500 shrink-0">
                        {new Date(n.timestamp).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                      {n.body}
                    </p>
                  </button>
                ))
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
