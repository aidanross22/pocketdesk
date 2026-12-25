'use client';

import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  tone: 'cyan' | 'violet' | 'white';
  alpha: number;
}

/**
 * Interactive 60fps HTML5 Canvas Topographic Particle & Light-Beam Field.
 * Warps and illuminates contour ridges around the cursor, degrading cleanly
 * to a single static architectural frame on mobile / low-power / reduced-motion.
 */
export function TopographicFieldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const isCoarse =
      window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const lowPower =
      isCoarse ||
      (typeof navigator !== 'undefined' &&
        (navigator.hardwareConcurrency || 8) <= 4);

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let t = 0;
    const pointer = { x: 0.5, y: 0.35, active: false, tx: 0.5, ty: 0.35 };

    let particles: Particle[] = [];

    const resize = () => {
      const parent = canvas.parentElement;
      width = parent?.clientWidth || window.innerWidth;
      height = parent?.clientHeight || 760;
      dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = lowPower ? 26 : Math.min(68, Math.max(36, Math.floor(width / 22)));
      particles = Array.from({ length: count }, (_, idx) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.06 - Math.random() * 0.14,
        size: idx % 7 === 0 ? 1.8 : 1.15,
        tone: idx % 5 === 0 ? 'cyan' : idx % 4 === 0 ? 'violet' : 'white',
        alpha: 0.18 + Math.random() * 0.45,
      }));
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      // Smooth cursor interpolation
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;
      const px = pointer.x * width;
      const py = pointer.y * height;

      // Topographic contour lines warped softly toward cursor
      const rows = lowPower ? 10 : 16;
      const stepX = lowPower ? 36 : 24;
      for (let r = 0; r < rows; r++) {
        const baseY = (height / (rows + 1)) * (r + 1) + 18;
        ctx.beginPath();
        let maxGlow = 0;

        for (let x = 0; x <= width + stepX; x += stepX) {
          const wave =
            Math.sin(x * 0.0042 + t * 0.75 + r * 0.55) * 18 +
            Math.cos(x * 0.009 - t * 0.42 + r * 0.9) * 8;
          const dx = x - px;
          const dy = baseY + wave - py;
          const dist = Math.hypot(dx, dy);
          const influence = Math.max(0, 1 - dist / 280);
          if (influence > maxGlow) maxGlow = influence;

          const warpY = baseY + wave - influence * influence * 26 * (dy > 0 ? -0.5 : 1);
          if (x === 0) ctx.moveTo(x, warpY);
          else ctx.lineTo(x, warpY);
        }

        const lineGrad = ctx.createLinearGradient(0, baseY, width, baseY);
        const cyanAlpha = (0.045 + maxGlow * 0.24).toFixed(3);
        const violetAlpha = (0.03 + maxGlow * 0.16).toFixed(3);
        lineGrad.addColorStop(0, 'rgba(255,255,255,0)');
        lineGrad.addColorStop(0.25, `rgba(124,58,237,${violetAlpha})`);
        lineGrad.addColorStop(0.5, `rgba(0,229,255,${cyanAlpha})`);
        lineGrad.addColorStop(0.75, `rgba(124,58,237,${violetAlpha})`);
        lineGrad.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = maxGlow > 0.35 ? 1.25 : 0.85;
        ctx.stroke();
      }

      // Faint diagonal telemetry beam tracking cursor X
      const beamGrad = ctx.createLinearGradient(px - 180, 0, px + 180, height * 0.85);
      beamGrad.addColorStop(0, 'rgba(0,229,255,0)');
      beamGrad.addColorStop(0.5, 'rgba(0,229,255,0.065)');
      beamGrad.addColorStop(1, 'rgba(124,58,237,0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(px - 120, 0);
      ctx.lineTo(px + 120, 0);
      ctx.lineTo(px + 340, height * 0.9);
      ctx.lineTo(px - 220, height * 0.9);
      ctx.closePath();
      ctx.fill();

      // Particles + proximity micro-links
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!prefersReduced && !lowPower) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y < -12) {
            p.y = height + 10;
            p.x = Math.random() * width;
          }
          if (p.x < -12) p.x = width + 10;
          if (p.x > width + 12) p.x = -10;
        }

        const dist = Math.hypot(p.x - px, p.y - py);
        const boost = Math.max(0, 1 - dist / 220);
        const alpha = Math.min(0.95, p.alpha + boost * 0.45);
        ctx.fillStyle =
          p.tone === 'cyan'
            ? `rgba(0,229,255,${alpha.toFixed(3)})`
            : p.tone === 'violet'
            ? `rgba(124,58,237,${alpha.toFixed(3)})`
            : `rgba(226,232,240,${(alpha * 0.7).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size + boost * 1.1, 0, Math.PI * 2);
        ctx.fill();

        if (!lowPower && boost > 0.2) {
          ctx.strokeStyle = `rgba(0,229,255,${(boost * 0.22).toFixed(3)})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(px, py);
          ctx.stroke();
        }
      }

      // Crisp small specular cursor reticle dot when fine pointer moves
      if (pointer.active && !lowPower) {
        ctx.strokeStyle = 'rgba(0,229,255,0.22)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(px, py, 26, 0, Math.PI * 2);
        ctx.stroke();
      }
    };

    const tick = () => {
      t += 0.012;
      drawFrame();
      rafId = window.requestAnimationFrame(tick);
    };

    const onMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointer.tx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      pointer.ty = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      pointer.active = e.clientY <= rect.bottom && e.clientY >= rect.top;
    };

    resize();
    drawFrame();

    if (!prefersReduced && !lowPower) {
      rafId = window.requestAnimationFrame(tick);
      window.addEventListener('mousemove', onMove, { passive: true });
    }
    window.addEventListener('resize', resize);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full opacity-95"
    />
  );
}
