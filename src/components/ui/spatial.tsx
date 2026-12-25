'use client';

import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { Monitor, Truck } from 'lucide-react';
import { cn } from '@/lib/utils';

export const SPATIAL_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 34,
  mass: 0.7,
};

interface SpatialCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
  activeTone?: 'none' | 'cyan' | 'violet' | 'emerald' | 'amber' | 'red';
  interactive?: boolean;
}

/**
 * Reusable HQ card primitive with lightweight hover-only mouse-tracked
 * border illumination (--mouse-x, --mouse-y) and zero idle CPU cost.
 */
export function SpatialCard({
  children,
  className,
  elevated = false,
  activeTone = 'none',
  interactive = false,
  onMouseMove,
  onMouseLeave,
  ...rest
}: SpatialCardProps) {
  const canHoverRef = useRef(false);

  useEffect(() => {
    canHoverRef.current =
      window.matchMedia?.('(hover: hover) and (pointer: fine)').matches ?? false;
  }, []);

  const toneClass =
    activeTone === 'cyan'
      ? 'border-[#00E5FF]/35 shadow-[inset_0_1px_0_rgba(0,229,255,0.18)]'
      : activeTone === 'violet'
      ? 'border-[#7C3AED]/40 shadow-[inset_0_1px_0_rgba(124,58,237,0.22)]'
      : activeTone === 'emerald'
      ? 'border-[#10B981]/35 shadow-[inset_0_1px_0_rgba(16,185,129,0.2)]'
      : activeTone === 'amber'
      ? 'border-[#F59E0B]/35 shadow-[inset_0_1px_0_rgba(245,158,11,0.2)]'
      : activeTone === 'red'
      ? 'border-[#EF4444]/35 shadow-[inset_0_1px_0_rgba(239,68,68,0.2)]'
      : '';

  return (
    <div
      {...rest}
      onMouseMove={(e) => {
        if (canHoverRef.current) {
          const rect = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
          e.currentTarget.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
          e.currentTarget.style.setProperty('--spatial-hover', '1');
        }
        onMouseMove?.(e);
      }}
      onMouseLeave={(e) => {
        if (canHoverRef.current) {
          e.currentTarget.style.setProperty('--spatial-hover', '0');
        }
        onMouseLeave?.(e);
      }}
      className={cn(
        'spatial-card rounded-xl overflow-hidden',
        elevated && '!bg-[#11131B] border-white/[0.12]',
        interactive && 'cursor-pointer hover:border-white/[0.16]',
        toneClass,
        className
      )}
    >
      <div className="relative z-[1] h-full">{children}</div>
    </div>
  );
}

export type StatusTone =
  | 'cyan'
  | 'violet'
  | 'emerald'
  | 'amber'
  | 'red'
  | 'slate';

const STATUS_STYLES: Record<
  StatusTone,
  { wrap: string; dot: string; glow: string }
> = {
  cyan: {
    wrap: 'bg-[#00E5FF]/[0.08] border-[#00E5FF]/30 text-[#7CF0FF]',
    dot: 'bg-[#00E5FF]',
    glow: 'shadow-[0_0_8px_rgba(0,229,255,0.8)]',
  },
  violet: {
    wrap: 'bg-[#7C3AED]/[0.12] border-[#7C3AED]/35 text-violet-200',
    dot: 'bg-[#A78BFA]',
    glow: 'shadow-[0_0_8px_rgba(124,58,237,0.8)]',
  },
  emerald: {
    wrap: 'bg-[#10B981]/[0.10] border-[#10B981]/30 text-emerald-300',
    dot: 'bg-[#10B981]',
    glow: 'shadow-[0_0_8px_rgba(16,185,129,0.8)]',
  },
  amber: {
    wrap: 'bg-[#F59E0B]/[0.10] border-[#F59E0B]/30 text-amber-300',
    dot: 'bg-[#F59E0B]',
    glow: 'shadow-[0_0_8px_rgba(245,158,11,0.8)]',
  },
  red: {
    wrap: 'bg-[#EF4444]/[0.10] border-[#EF4444]/30 text-red-300',
    dot: 'bg-[#EF4444]',
    glow: 'shadow-[0_0_8px_rgba(239,68,68,0.8)]',
  },
  slate: {
    wrap: 'bg-[#11131B] border-white/[0.1] text-slate-300',
    dot: 'bg-slate-400',
    glow: '',
  },
};

export function StatusBadge({
  tone = 'slate',
  pulse = false,
  children,
  className,
}: {
  tone?: StatusTone;
  pulse?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const s = STATUS_STYLES[tone];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border font-mono-num text-[10px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap',
        s.wrap,
        className
      )}
    >
      <span className="relative flex h-1.5 w-1.5 shrink-0">
        {pulse && (
          <span
            className={cn(
              'absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping',
              s.dot
            )}
          />
        )}
        <span
          className={cn('relative inline-flex rounded-full h-1.5 w-1.5', s.dot, s.glow)}
        />
      </span>
      <span>{children}</span>
    </span>
  );
}

export function WorkspaceModeToggle({
  mode,
  onChange,
  compact = false,
}: {
  mode: 'desk' | 'truck';
  onChange: (next: 'desk' | 'truck') => void;
  compact?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label="Workspace ergonomics mode"
      className="inline-flex items-center p-0.5 rounded-lg bg-[#07080C] border border-white/[0.09] shrink-0"
    >
      {(
        [
          { id: 'desk' as const, label: 'Desk', Icon: Monitor },
          { id: 'truck' as const, label: 'Truck', Icon: Truck },
        ]
      ).map(({ id, label, Icon }) => {
        const active = mode === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={active}
            title={
              id === 'desk'
                ? 'Desk Mode — high-density multi-column telemetry'
                : 'Truck Mode — large touch targets & sunlight contrast'
            }
            className={cn(
              'relative inline-flex items-center justify-center gap-1.5 rounded-md font-mono-num text-[10px] font-semibold uppercase tracking-[0.06em] transition-colors cursor-pointer',
              compact ? 'px-2 py-1' : 'px-2.5 py-1',
              active
                ? 'text-[#030305]'
                : 'text-slate-400 hover:text-slate-100'
            )}
          >
            {active && (
              <motion.span
                layoutId="hq-workspace-mode-pill"
                transition={SPATIAL_SPRING}
                className={cn(
                  'absolute inset-0 rounded-md',
                  id === 'truck'
                    ? 'bg-[#F59E0B] shadow-[0_0_12px_-2px_rgba(245,158,11,0.7)]'
                    : 'bg-[#00E5FF] shadow-[0_0_12px_-2px_rgba(0,229,255,0.7)]'
                )}
              />
            )}
            <Icon className="relative z-10 w-3 h-3 shrink-0" />
            <span className="relative z-10 hidden xl:inline">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
