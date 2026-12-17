'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CheckCircle2, Info, RotateCcw, X, AlertTriangle } from 'lucide-react';
import { dataService } from '@/services/dataService';
import { createInitialDatabase } from '@/services/seedData';
import { PocketDeskDatabase } from '@/types/pocketdesk';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: 'success' | 'info' | 'warning' | 'error';
  action?: ToastAction;
}

export type DensityMode = 'comfortable' | 'compact';

interface PocketDeskContextValue {
  db: PocketDeskDatabase;
  hydrated: boolean;
  density: DensityMode;
  setDensity: (d: DensityMode) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const PocketDeskContext = createContext<PocketDeskContextValue | null>(null);

const SERVER_FALLBACK_DB = createInitialDatabase();

const emptySubscribe = () => () => {};

export function PocketDeskProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [density, setDensityState] = useState<DensityMode>(() => {
    if (typeof window === 'undefined') return 'comfortable';
    try {
      const saved = window.localStorage.getItem('pocketdesk_density');
      if (saved === 'compact' || saved === 'comfortable') return saved;
    } catch {
      // ignore
    }
    return 'comfortable';
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const setDensity = useCallback((d: DensityMode) => {
    setDensityState(d);
    try {
      window.localStorage.setItem('pocketdesk_density', d);
    } catch {
      // ignore
    }
  }, []);

  const db = useSyncExternalStore(
    dataService.subscribe,
    dataService.getSnapshot,
    () => SERVER_FALLBACK_DB
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4800);
    },
    []
  );

  const value = useMemo(
    () => ({
      db,
      hydrated,
      density,
      setDensity,
      pushToast,
      dismissToast,
    }),
    [db, hydrated, density, setDensity, pushToast, dismissToast]
  );

  return (
    <MotionConfig reducedMotion="user">
      <PocketDeskContext.Provider value={value}>
        {children}
        {/* Stacked Bottom-Right Toast System */}
        <div
          aria-live="polite"
          className="fixed bottom-20 md:bottom-5 right-4 z-[90] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
        >
          <AnimatePresence>
            {toasts.map((t) => {
              const Icon =
                t.tone === 'error'
                  ? AlertTriangle
                  : t.tone === 'warning'
                  ? AlertTriangle
                  : t.tone === 'info'
                  ? Info
                  : CheckCircle2;
              const iconColor =
                t.tone === 'error'
                  ? 'text-red-400'
                  : t.tone === 'warning'
                  ? 'text-amber-400'
                  : t.tone === 'info'
                  ? 'text-violet-400'
                  : 'text-emerald-400';

              return (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: 18, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="pointer-events-auto rounded-2xl bg-[#11131D]/95 backdrop-blur-xl border border-white/15 px-4 py-3 shadow-[0_18px_45px_rgba(0,0,0,0.65)] flex items-start gap-3"
                >
                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-50 leading-snug">
                      {t.title}
                    </p>
                    {t.description && (
                      <p className="text-xs text-slate-400 mt-0.5 leading-snug">
                        {t.description}
                      </p>
                    )}
                    {t.action && (
                      <button
                        type="button"
                        onClick={() => {
                          t.action?.onClick();
                          dismissToast(t.id);
                        }}
                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-violet-300 hover:text-violet-200 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        {t.action.label}
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => dismissToast(t.id)}
                    aria-label="Dismiss notification"
                    className="text-slate-500 hover:text-slate-300 transition-colors p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </PocketDeskContext.Provider>
    </MotionConfig>
  );
}

export function usePocketDesk(): PocketDeskContextValue {
  const ctx = useContext(PocketDeskContext);
  if (!ctx) {
    throw new Error('usePocketDesk must be used inside PocketDeskProvider');
  }
  return ctx;
}
