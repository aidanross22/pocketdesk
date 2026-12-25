'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export {
  SpatialCard,
  StatusBadge,
  WorkspaceModeToggle,
  SPATIAL_SPRING,
  type StatusTone,
} from './spatial';

export const LINEAR_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 32,
};

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'cyan' | 'emerald' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants = {
    primary: 'pd-btn-primary',
    secondary: 'pd-btn-secondary',
    cyan: 'btn-cyan-core',
    emerald:
      'bg-[#10B981] hover:bg-emerald-400 text-[#030305] font-semibold border border-emerald-300/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] active:scale-[0.98]',
    danger:
      'bg-[#EF4444]/12 hover:bg-[#EF4444]/20 border border-[#EF4444]/30 text-red-200 active:scale-[0.98]',
    ghost: 'hover:bg-white/[0.06] text-slate-300 hover:text-white active:scale-[0.98]',
  };
  const sizes = {
    sm: 'px-2.5 py-1.5 text-[11px] rounded-lg',
    md: 'px-3.5 py-2 text-xs rounded-xl',
    lg: 'px-5 py-2.5 text-sm rounded-xl',
  };
  return (
    <button
      {...props}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 font-medium transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className
      )}
    />
  );
}

export function Badge({
  tone = 'slate',
  className,
  children,
}: {
  tone?: 'sky' | 'cyan' | 'violet' | 'emerald' | 'amber' | 'red' | 'slate';
  className?: string;
  children: React.ReactNode;
}) {
  const tones = {
    sky: 'bg-[#00E5FF]/10 border-[#00E5FF]/25 text-[#7CF0FF]',
    cyan: 'bg-[#00E5FF]/10 border-[#00E5FF]/30 text-[#00E5FF]',
    violet: 'bg-[#7C3AED]/14 border-[#7C3AED]/35 text-violet-200',
    emerald: 'bg-[#10B981]/12 border-[#10B981]/30 text-emerald-300',
    amber: 'bg-[#F59E0B]/12 border-[#F59E0B]/30 text-amber-300',
    red: 'bg-[#EF4444]/12 border-[#EF4444]/30 text-red-300',
    slate: 'bg-[#11131B] border-white/[0.09] text-slate-300',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-medium font-mono-num',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Card({
  className,
  hoverable = false,
  aiActive = false,
  children,
}: {
  className?: string;
  hoverable?: boolean;
  aiActive?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        'pd-card p-5',
        hoverable && 'pd-card-hover',
        aiActive && 'hq-ai-breathing',
        className
      )}
    >
      {children}
    </div>
  );
}

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: number | string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  layoutId,
  className,
  size = 'md',
}: {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  layoutId: string;
  className?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#090B10] border border-white/[0.07]',
        className
      )}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              'relative inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap',
              size === 'sm' ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-1.5 text-xs',
              active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={LINEAR_SPRING}
                className="absolute inset-0 rounded-lg bg-[#161B22] border border-sky-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              />
            )}
            {Icon && (
              <Icon
                className={cn(
                  'relative z-10 w-3.5 h-3.5 shrink-0',
                  active ? 'text-sky-400' : 'text-slate-500'
                )}
              />
            )}
            <span className="relative z-10">{item.label}</span>
            {item.badge !== undefined && item.badge !== 0 && (
              <span className="relative z-10 font-mono-num text-[10px] px-1.5 py-0.5 rounded-full bg-white/[0.07] text-slate-300">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('rounded-xl skeleton-shimmer', className)} />;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl bg-[#0A0B10] border border-white/[0.07] p-8 text-center space-y-2.5',
        className
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-12 h-32 bg-[radial-gradient(ellipse_at_center,rgba(0,229,255,0.12),transparent_70%)]"
      />
      {icon && (
        <div className="relative mx-auto w-10 h-10 rounded-xl bg-[#11131B] border border-white/[0.09] flex items-center justify-center text-[#00E5FF]">
          {icon}
        </div>
      )}
      <p className="relative text-sm font-semibold text-slate-100 tracking-[-0.02em]">
        {title}
      </p>
      <p className="relative text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
        {description}
      </p>
      {action && <div className="relative pt-1.5">{action}</div>}
    </div>
  );
}

export function ToggleSwitch({
  checked,
  onChange,
  label,
  accent = 'sky',
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  accent?: 'sky' | 'violet' | 'emerald' | 'amber';
  disabled?: boolean;
}) {
  const activeStyle =
    accent === 'emerald'
      ? 'bg-emerald-500 border-emerald-400/50 shadow-[0_0_12px_-2px_rgba(16,185,129,0.5)]'
      : accent === 'amber'
      ? 'bg-amber-500 border-amber-400/50 shadow-[0_0_12px_-2px_rgba(245,158,11,0.5)]'
      : 'bg-gradient-to-r from-sky-400 to-blue-600 border-sky-400/50 shadow-[0_0_14px_-2px_rgba(56,189,248,0.45)]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[22px] w-10 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-150 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-sky-400/30',
        checked
          ? activeStyle
          : 'bg-[#161B22] border-white/[0.1] shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)]'
      )}
    >
      <motion.span
        layout
        transition={LINEAR_SPRING}
        className={cn(
          'block h-4 w-4 rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.45)]',
          checked ? 'ml-auto' : 'mr-auto'
        )}
      />
    </button>
  );
}

export const Switch = ToggleSwitch;

export function SlideOverDrawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[85] bg-black/65 backdrop-blur-sm flex justify-end"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={LINEAR_SPRING}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md hq-glass-popover border-y-0 border-r-0 h-full p-6 overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.06] mb-5">
              <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-slate-50">
                {title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
