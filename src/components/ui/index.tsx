'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'emerald' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants = {
    primary: 'pd-btn-primary',
    secondary: 'pd-btn-secondary',
    emerald:
      'bg-gradient-to-b from-emerald-400 to-emerald-500 text-slate-950 font-semibold border border-emerald-300/40 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.35),0_4px_16px_-2px_rgba(16,185,129,0.4)] hover:brightness-110 active:scale-[0.98]',
    danger:
      'bg-red-500/15 hover:bg-red-500/25 border border-red-500/35 text-red-200 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] active:scale-[0.98]',
    ghost: 'hover:bg-white/[0.06] text-zinc-300 hover:text-white active:scale-[0.98]',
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
  tone?: 'violet' | 'emerald' | 'amber' | 'red' | 'slate';
  className?: string;
  children: React.ReactNode;
}) {
  const tones = {
    violet: 'bg-violet-500/15 border-violet-400/25 text-violet-200',
    emerald: 'bg-emerald-500/15 border-emerald-400/25 text-emerald-200',
    amber: 'bg-amber-500/15 border-amber-400/25 text-amber-200',
    red: 'bg-red-500/15 border-red-400/25 text-red-200',
    slate: 'bg-white/[0.04] border-white/[0.08] text-zinc-300',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-medium shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)]',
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
  children,
}: {
  className?: string;
  hoverable?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('pd-card p-5', hoverable && 'pd-card-hover', className)}>
      {children}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('rounded-xl skeleton-shimmer', className)} />;
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white/[0.02] border border-dashed border-white/[0.09] p-8 text-center space-y-2.5">
      <p className="text-sm font-semibold text-zinc-100 tracking-tight">{title}</p>
      <p className="text-xs text-zinc-400 max-w-sm mx-auto">{description}</p>
      {action && <div className="pt-1">{action}</div>}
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
      ? 'bg-emerald-500 border-emerald-400/50 shadow-[0_0_14px_-2px_rgba(16,185,129,0.55),inset_0_1px_0_0_rgba(255,255,255,0.25)]'
      : accent === 'amber'
      ? 'bg-amber-500 border-amber-400/50 shadow-[0_0_14px_-2px_rgba(245,158,11,0.55),inset_0_1px_0_0_rgba(255,255,255,0.25)]'
      : accent === 'violet'
      ? 'bg-violet-600 border-violet-400/50 shadow-[0_0_14px_-2px_rgba(124,58,237,0.6),inset_0_1px_0_0_rgba(255,255,255,0.25)]'
      : 'bg-blue-600 border-sky-400/50 shadow-[0_0_14px_-2px_rgba(56,189,248,0.55),inset_0_1px_0_0_rgba(255,255,255,0.25)]';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[22px] w-10 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus:ring-4 focus:ring-sky-500/15',
        checked ? activeStyle : 'bg-white/10 border-white/10 shadow-[inset_0_2px_4px_rgba(0,0,0,0.45)]'
      )}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 520, damping: 32 }}
        className={cn(
          'block h-4 w-4 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.45)]',
          checked ? 'ml-auto' : 'mr-auto'
        )}
      />
    </button>
  );
}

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
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[85] bg-black/65 backdrop-blur-sm flex justify-end"
          onClick={onClose}
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0E1019]/95 backdrop-blur-2xl border-l border-white/[0.08] shadow-[-20px_0_60px_-20px_rgba(0,0,0,0.85)] h-full p-6 overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.07] mb-5">
              <h3 className="font-display text-lg font-bold tracking-tight text-slate-50">
                {title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
