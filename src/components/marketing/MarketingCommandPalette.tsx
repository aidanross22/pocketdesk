'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bot,
  Calculator,
  CornerDownLeft,
  Cpu,
  Layers,
  Mail,
  Monitor,
  Play,
  Search,
  Sparkles,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { useMarketingScrollTo } from './SmoothScrollProvider';

interface MarketingCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  heroMode: 'truck' | 'desk';
  onSetHeroMode: (mode: 'truck' | 'desk') => void;
  onTriggerScenario: (scenarioId: 'roof' | 'storm' | 'quote') => void;
  onOpenSupport: () => void;
}

interface PaletteAction {
  id: string;
  group: string;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string;
  run: () => void;
}

export function MarketingCommandPalette({
  open,
  onClose,
  heroMode,
  onSetHeroMode,
  onTriggerScenario,
  onOpenSupport,
}: MarketingCommandPaletteProps) {
  const router = useRouter();
  const scrollTo = useMarketingScrollTo();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const actions: PaletteAction[] = useMemo(
    () => [
      {
        id: 'mode-truck',
        group: 'Interactive Modes',
        label: 'Switch Hero Deck → Truck Mode',
        hint: heroMode === 'truck' ? 'ACTIVE' : 'FIELD UI',
        icon: Truck,
        keywords: 'truck mobile field dispatch sms voice',
        run: () => {
          onSetHeroMode('truck');
          scrollTo(0);
        },
      },
      {
        id: 'mode-desk',
        group: 'Interactive Modes',
        label: 'Switch Hero Deck → Desk Mode',
        hint: heroMode === 'desk' ? 'ACTIVE' : 'COMMAND UI',
        icon: Monitor,
        keywords: 'desk office desktop briefing kpi metrics',
        run: () => {
          onSetHeroMode('desk');
          scrollTo(0);
        },
      },
      {
        id: 'ai-assistant',
        group: 'Live Previews',
        label: 'Preview AI Executive Assistant',
        hint: 'BENTO',
        icon: Bot,
        keywords: 'ai assistant briefing away mode auto dispatch',
        run: () => scrollTo('#engine'),
      },
      {
        id: 'sandbox-roof',
        group: 'Live Previews',
        label: 'Run Sandbox: Missed Call While on a Roof',
        hint: 'PLAY',
        icon: Play,
        keywords: 'sandbox simulate missed call roof sms rescue',
        run: () => {
          onTriggerScenario('roof');
          scrollTo('#sandbox');
        },
      },
      {
        id: 'sandbox-storm',
        group: 'Live Previews',
        label: 'Run Sandbox: Sudden Storm — Reschedule 6 Jobs',
        hint: 'PLAY',
        icon: Zap,
        keywords: 'sandbox storm weather rain reschedule calendar',
        run: () => {
          onTriggerScenario('storm');
          scrollTo('#sandbox');
        },
      },
      {
        id: 'sandbox-quote',
        group: 'Live Previews',
        label: 'Run Sandbox: New Job Request via Text',
        hint: 'PLAY',
        icon: Sparkles,
        keywords: 'sandbox quote photo estimate text sms',
        run: () => {
          onTriggerScenario('quote');
          scrollTo('#sandbox');
        },
      },
      {
        id: 'jump-engine',
        group: 'Navigate',
        label: 'Jump to Bento Engine & Photo-to-Quote',
        hint: '#engine',
        icon: Layers,
        keywords: 'features bento photo quote radar portal telemetry',
        run: () => scrollTo('#engine'),
      },
      {
        id: 'jump-circuit',
        group: 'Navigate',
        label: 'Jump to Field-to-Bank Circuit',
        hint: '#circuit',
        icon: Cpu,
        keywords: 'workflow architecture circuit diagram payout',
        run: () => scrollTo('#circuit'),
      },
      {
        id: 'jump-calculator',
        group: 'Navigate',
        label: 'Open Missed-Call Revenue Calculator',
        hint: '#calculator',
        icon: Calculator,
        keywords: 'roi calculator lost revenue money savings',
        run: () => scrollTo('#calculator'),
      },
      {
        id: 'founding-checkout',
        group: 'Get Started',
        label: 'Jump to Founding Member Access & Pricing',
        hint: '#pricing',
        icon: ArrowRight,
        keywords: 'pricing founding member checkout buy subscribe plan',
        run: () => scrollTo('#pricing'),
      },
      {
        id: 'book-demo',
        group: 'Get Started',
        label: 'Book a 10-Min Live Walkthrough',
        hint: '/book',
        icon: ArrowRight,
        keywords: 'demo call walkthrough book calendar schedule',
        run: () => router.push('/book/pocket-desk'),
      },
      {
        id: 'support',
        group: 'Get Started',
        label: 'Message Pocket Desk Support',
        hint: 'EMAIL',
        icon: Mail,
        keywords: 'support help contact email question',
        run: () => onOpenSupport(),
      },
    ],
    [heroMode, onSetHeroMode, onTriggerScenario, onOpenSupport, router, scrollTo]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        a.keywords.includes(q)
    );
  }, [actions, query]);

  const handleClose = () => {
    setQuery('');
    setActiveIdx(0);
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setQuery('');
        setActiveIdx(0);
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) =>
          filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
        );
        return;
      }
      if (e.key === 'Enter' && filtered[activeIdx]) {
        e.preventDefault();
        filtered[activeIdx].run();
        setQuery('');
        setActiveIdx(0);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, filtered, activeIdx, onClose]);

  const groups = useMemo(() => {
    const map = new Map<string, PaletteAction[]>();
    for (const a of filtered) {
      const list = map.get(a.group) || [];
      list.push(a);
      map.set(a.group, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  let flatCursor = -1;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={handleClose}
          className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-md flex items-start justify-center pt-[12vh] px-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Pocket Desk command menu"
            initial={{ opacity: 0, scale: 0.96, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl bg-[#0A0B10]/95 border border-white/[0.12] shadow-[0_32px_90px_-20px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.1)] overflow-hidden"
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
              <Search className="w-4 h-4 text-[#00E5FF] shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIdx(0);
                }}
                placeholder="Jump to a section, switch Truck/Desk mode, or trigger a sandbox..."
                className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleClose}
                aria-label="Close command menu"
                className="p-1 rounded-lg hover:bg-white/[0.07] text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Action List */}
            <div className="max-h-[360px] overflow-y-auto p-2 space-y-3">
              {groups.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  No matching commands for &ldquo;{query}&rdquo;
                </p>
              ) : (
                groups.map(([group, items]) => (
                  <div key={group} className="space-y-1">
                    <p className="px-2.5 text-[10px] mkt-mono uppercase tracking-widest text-slate-500">
                      {group}
                    </p>
                    {items.map((item) => {
                      flatCursor += 1;
                      const currentIdx = flatCursor;
                      const selected = currentIdx === activeIdx;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onMouseEnter={() => setActiveIdx(currentIdx)}
                          onClick={() => {
                            item.run();
                            handleClose();
                          }}
                          className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#00E5FF]/10 border border-[#00E5FF]/35 text-white'
                              : 'border border-transparent text-slate-300 hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 ${
                                selected
                                  ? 'bg-[#00E5FF]/15 border-[#00E5FF]/40 text-[#00E5FF]'
                                  : 'bg-white/[0.03] border-white/[0.07] text-slate-400'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-xs sm:text-[13px] font-medium truncate">
                              {item.label}
                            </span>
                          </div>
                          <span className="mkt-mono text-[10px] uppercase tracking-wider text-slate-500 shrink-0">
                            {item.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>

            {/* Footer Hints */}
            <div className="px-4 py-2.5 border-t border-white/[0.07] bg-[#06070B] flex items-center justify-between text-[10px] mkt-mono text-slate-500">
              <div className="flex items-center gap-3">
                <span>↑↓ Navigate</span>
                <span className="inline-flex items-center gap-1">
                  <CornerDownLeft className="w-2.5 h-2.5" /> Run
                </span>
                <span>ESC Close</span>
              </div>
              <span className="text-emerald-400">POCKET DESK OS</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
