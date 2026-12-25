'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion, useSpring } from 'motion/react';

interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  href?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  radius?: number;
  strength?: number;
  ariaLabel?: string;
  prefetch?: boolean;
}

/**
 * Magnetic CTA that subtly pulls toward the pointer within an 80px radius.
 * Automatically disables on touch devices and when prefers-reduced-motion is set.
 */
export function MagneticButton({
  children,
  className = '',
  href,
  onClick,
  type = 'button',
  radius = 80,
  strength = 0.24,
  ariaLabel,
  prefetch,
}: MagneticButtonProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const [finePointer, setFinePointer] = useState(false);

  const springX = useSpring(0, { stiffness: 280, damping: 20, mass: 0.4 });
  const springY = useSpring(0, { stiffness: 280, damping: 20, mass: 0.4 });

  useEffect(() => {
    const mq = window.matchMedia?.('(hover: hover) and (pointer: fine)');
    if (!mq) return;
    const update = () => setFinePointer(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (!finePointer || prefersReduced) return;
    const onMove = (e: MouseEvent) => {
      const el = wrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const maxDist = Math.max(rect.width, rect.height) / 2 + radius;
      if (dist < maxDist) {
        const factor = (1 - dist / maxDist) * strength;
        springX.set(dx * factor * 1.4);
        springY.set(dy * factor * 1.4);
      } else {
        springX.set(0);
        springY.set(0);
      }
    };
    const onLeave = () => {
      springX.set(0);
      springY.set(0);
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [finePointer, prefersReduced, radius, strength, springX, springY]);

  return (
    <div ref={wrapRef} className="inline-flex">
      <motion.div
        style={finePointer && !prefersReduced ? { x: springX, y: springY } : undefined}
        whileTap={prefersReduced ? undefined : { scale: 0.97 }}
        className="inline-flex"
      >
        {href ? (
          <Link
            href={href}
            prefetch={prefetch}
            onClick={onClick}
            aria-label={ariaLabel}
            className={className}
          >
            {children}
          </Link>
        ) : (
          <button
            type={type}
            onClick={onClick}
            aria-label={ariaLabel}
            className={className}
          >
            {children}
          </button>
        )}
      </motion.div>
    </div>
  );
}
