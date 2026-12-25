'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { CheckCircle2, Info, RotateCcw, X, AlertTriangle } from 'lucide-react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Unsubscribe,
} from 'firebase/firestore';
import {
  firebaseAuth,
  firebaseDb,
  handleFirestoreError,
  OperationType,
  sendCurrentUserVerification,
  sendFounderPasswordReset,
  signInWithEmailPassword,
  signInWithGooglePopup,
  signOutFirebase,
} from '@/lib/firebase';
import { dataService } from '@/services/dataService';
import { createEmptyProductionDatabase } from '@/services/seedData';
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
export type WorkspaceErgonomicsMode = 'desk' | 'truck';
export type AwayModeTier = 0 | 1 | 2 | 3;

interface PocketDeskContextValue {
  db: PocketDeskDatabase;
  hydrated: boolean;
  cloudHydrated: boolean;
  density: DensityMode;
  setDensity: (d: DensityMode) => void;
  workspaceMode: WorkspaceErgonomicsMode;
  setWorkspaceMode: (m: WorkspaceErgonomicsMode) => void;
  awayModeTier: AwayModeTier;
  setAwayModeTier: (tier: AwayModeTier) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  authUser: User | null;
  cloudSynced: boolean;
  needsBrowserSignIn: boolean;
  signInError: string | null;
  clearSignInError: () => void;
  signInCloud: () => Promise<void>;
  signInWithPassword: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; message?: string }>;
  sendPasswordReset: (
    email: string
  ) => Promise<{ ok: boolean; message?: string }>;
  sendVerificationEmail: () => Promise<{ ok: boolean; message?: string }>;
  signOutCloud: () => Promise<void>;
}

const PocketDeskContext = createContext<PocketDeskContextValue | null>(null);

const SERVER_FALLBACK_DB = createEmptyProductionDatabase();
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
  const [workspaceMode, setWorkspaceModeState] =
    useState<WorkspaceErgonomicsMode>(() => {
      if (typeof window === 'undefined') return 'desk';
      try {
        const saved = window.localStorage.getItem('pocketdesk_workspace_mode');
        if (saved === 'truck' || saved === 'desk') return saved;
      } catch {
        // ignore
      }
      return 'desk';
    });
  const [awayModeTier, setAwayModeTierState] = useState<AwayModeTier>(() => {
    if (typeof window === 'undefined') return 0;
    try {
      const saved = Number(
        window.localStorage.getItem('pocketdesk_away_mode_tier')
      );
      if (saved === 0 || saved === 1 || saved === 2 || saved === 3) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 0;
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [cloudHydrated, setCloudHydrated] = useState(false);
  const [needsBrowserSignIn, setNeedsBrowserSignIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const initializedRemoteRef = useRef(false);

  const clearSignInError = useCallback(() => setSignInError(null), []);

  const setDensity = useCallback((d: DensityMode) => {
    setDensityState(d);
    try {
      window.localStorage.setItem('pocketdesk_density', d);
    } catch {
      // ignore
    }
  }, []);

  const setWorkspaceMode = useCallback((m: WorkspaceErgonomicsMode) => {
    setWorkspaceModeState(m);
    try {
      window.localStorage.setItem('pocketdesk_workspace_mode', m);
    } catch {
      // ignore
    }
  }, []);

  const setAwayModeTier = useCallback((tier: AwayModeTier) => {
    setAwayModeTierState(tier);
    try {
      window.localStorage.setItem('pocketdesk_away_mode_tier', String(tier));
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

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4800);
  }, []);

  // Gate all Firestore listeners inside onAuthStateChanged per security & lifecycle rules
  useEffect(() => {
    let unsubSnap: Unsubscribe | null = null;

    const unsubAuth = onAuthStateChanged(firebaseAuth, (user) => {
      unsubSnap?.();
      unsubSnap = null;
      setAuthUser(user);
      initializedRemoteRef.current = false;

      if (!user) {
        setCloudSynced(false);
        setCloudHydrated(true);
        dataService.setCloudSyncHandler(null);
        return;
      }

      setNeedsBrowserSignIn(false);
      const workspaceRef = doc(firebaseDb, 'workspaces', user.uid);
      const path = `workspaces/${user.uid}`;

      const pushToCloud = async (nextDb: PocketDeskDatabase) => {
        try {
          const payload = JSON.stringify(nextDb);
          if (payload.length > 890000) return;
          await setDoc(
            workspaceRef,
            {
              ownerId: user.uid,
              displayName: (user.displayName || user.email || 'Founder').slice(0, 120),
              payload,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
          setCloudSynced(true);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, path);
        }
      };

      dataService.setCloudSyncHandler((nextDb) => {
        void pushToCloud(nextDb);
      });

      unsubSnap = onSnapshot(
        workspaceRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as { payload?: string };
            if (data?.payload) {
              try {
                const parsed = JSON.parse(data.payload) as PocketDeskDatabase;
                if (parsed?.schemaVersion === 2) {
                  dataService.hydrateFromCloud(parsed);
                  setCloudSynced(true);
                } else {
                  const blank = dataService.resetToBlankAgency(true);
                  void pushToCloud(blank);
                }
              } catch {
                // ignore malformed payload
              }
            }
          } else if (!initializedRemoteRef.current) {
            initializedRemoteRef.current = true;
            void pushToCloud(dataService.getSnapshot());
          }
          setCloudHydrated(true);
        },
        (err) => {
          setCloudHydrated(true);
          handleFirestoreError(err, OperationType.GET, path);
        }
      );
    });

    return () => {
      unsubAuth();
      unsubSnap?.();
      dataService.setCloudSyncHandler(null);
    };
  }, []);

  const signInCloud = useCallback(async () => {
    setSignInError(null);
    const res = await signInWithGooglePopup();
    if (res.ok) {
      setNeedsBrowserSignIn(false);
      pushToast({
        title: 'Cloud Sync active',
        description: 'Your Pocket Desk workspace now syncs across devices.',
      });
    } else if (res.needsBrowserTab) {
      setNeedsBrowserSignIn(true);
      setSignInError(res.message);
      pushToast({
        tone: 'warning',
        title: 'Open in Browser to Sign In',
        description: res.message,
      });
    } else {
      setSignInError(res.message);
      pushToast({
        tone: 'error',
        title: 'Sign-in did not complete',
        description: res.message,
      });
    }
  }, [pushToast]);

  const signInWithPassword = useCallback(
    async (email: string, password: string) => {
      setSignInError(null);
      const res = await signInWithEmailPassword(email, password);
      if (res.ok) {
        setNeedsBrowserSignIn(false);
        pushToast({
          title: 'Signed in to Pocket Desk',
          description: 'Your workspace is now syncing.',
        });
        return { ok: true };
      }
      setSignInError(res.message);
      pushToast({
        tone: 'error',
        title: 'Sign-in did not complete',
        description: res.message,
      });
      return { ok: false, message: res.message };
    },
    [pushToast]
  );

  const sendPasswordReset = useCallback(
    async (email: string) => {
      setSignInError(null);
      const res = await sendFounderPasswordReset(email);
      if (res.ok) {
        pushToast({
          title: 'Password reset email sent',
          description: 'Check your inbox for a link to set or reset your password.',
        });
        return { ok: true };
      }
      setSignInError(res.message);
      pushToast({
        tone: 'error',
        title: 'Could not send reset email',
        description: res.message,
      });
      return { ok: false, message: res.message };
    },
    [pushToast]
  );

  const sendVerificationEmail = useCallback(async () => {
    const res = await sendCurrentUserVerification();
    if (res.ok) {
      pushToast({
        title: 'Verification email sent',
        description: 'Open the link in your inbox, then click Refresh Status.',
      });
      return { ok: true };
    }
    pushToast({
      tone: 'error',
      title: 'Could not send verification email',
      description: res.message,
    });
    return { ok: false, message: res.message };
  }, [pushToast]);

  const signOutCloud = useCallback(async () => {
    setSignInError(null);
    await signOutFirebase();
    pushToast({ title: 'Signed out of Cloud Sync' });
  }, [pushToast]);

  const value = useMemo(
    () => ({
      db,
      hydrated,
      cloudHydrated,
      density,
      setDensity,
      workspaceMode: hydrated ? workspaceMode : 'desk',
      setWorkspaceMode,
      awayModeTier: hydrated ? awayModeTier : (0 as AwayModeTier),
      setAwayModeTier,
      pushToast,
      dismissToast,
      authUser,
      cloudSynced,
      needsBrowserSignIn,
      signInError,
      clearSignInError,
      signInCloud,
      signInWithPassword,
      sendPasswordReset,
      sendVerificationEmail,
      signOutCloud,
    }),
    [
      db,
      hydrated,
      cloudHydrated,
      density,
      setDensity,
      workspaceMode,
      setWorkspaceMode,
      awayModeTier,
      setAwayModeTier,
      pushToast,
      dismissToast,
      authUser,
      cloudSynced,
      needsBrowserSignIn,
      signInError,
      clearSignInError,
      signInCloud,
      signInWithPassword,
      sendPasswordReset,
      sendVerificationEmail,
      signOutCloud,
    ]
  );

  return (
    <MotionConfig reducedMotion="user">
      <PocketDeskContext.Provider value={value}>
        {children}
        {/* Stacked Bottom-Right Monospace Telemetry Toast Pills */}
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
              const prefix =
                t.tone === 'error'
                  ? '[ALERT]'
                  : t.tone === 'warning'
                  ? '[WARN]'
                  : t.tone === 'info'
                  ? '[INFO]'
                  : '[SYNCED]';
              const toneBorder =
                t.tone === 'error'
                  ? 'border-[#EF4444]/35'
                  : t.tone === 'warning'
                  ? 'border-[#F59E0B]/35'
                  : t.tone === 'info'
                  ? 'border-[#00E5FF]/35'
                  : 'border-[#10B981]/35';
              const iconColor =
                t.tone === 'error'
                  ? 'text-[#EF4444]'
                  : t.tone === 'warning'
                  ? 'text-[#F59E0B]'
                  : t.tone === 'info'
                  ? 'text-[#00E5FF]'
                  : 'text-[#10B981]';

              return (
                <motion.div
                  key={t.id}
                  initial={{ opacity: 0, y: 12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className={`pointer-events-auto rounded-xl bg-[#0A0B10]/95 backdrop-blur-xl border ${toneBorder} shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_42px_-12px_rgba(0,0,0,0.85)] px-3.5 py-2.5 flex items-start gap-2.5`}
                >
                  <Icon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${iconColor}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-50 leading-snug">
                      <span
                        className={`font-mono-num text-[10px] font-semibold tracking-[0.06em] mr-1.5 ${iconColor}`}
                      >
                        {prefix}
                      </span>
                      {t.title}
                    </p>
                    {t.description && (
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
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
                        className="mt-1.5 inline-flex items-center gap-1 font-mono-num text-[11px] font-medium text-[#00E5FF] hover:text-cyan-200 transition-colors cursor-pointer"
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
                    className="text-slate-500 hover:text-slate-200 transition-colors p-0.5 cursor-pointer"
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
