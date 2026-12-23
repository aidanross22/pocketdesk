'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { ReactLenis, useLenis, type LenisRef } from 'lenis/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger);
}

export function SmoothScrollProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const lenisRef = useRef<LenisRef>(null);
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;

    const update = () => setPrefersReduced(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (prefersReduced) {
      document.documentElement.style.scrollBehavior = '';
      return;
    }

    // Prevent browser native CSS smooth scrolling from fighting Lenis + GSAP RAF
    document.documentElement.style.scrollBehavior = 'auto';

    function updateRaf(time: number) {
      lenisRef.current?.lenis?.raf(time * 1000);
    }

    gsap.ticker.add(updateRaf);
    gsap.ticker.lagSmoothing(0);

    const lenis = lenisRef.current?.lenis;
    if (lenis) {
      lenis.on('scroll', ScrollTrigger.update);
    }

    return () => {
      gsap.ticker.remove(updateRaf);
      if (lenis) {
        lenis.off('scroll', ScrollTrigger.update);
      }
      document.documentElement.style.scrollBehavior = '';
    };
  }, [prefersReduced]);

  if (prefersReduced) {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
  }

  return (
    <MotionConfig reducedMotion="user">
      <ReactLenis
        root
        ref={lenisRef}
        options={{
          autoRaf: false,
          lerp: 0.085,
          smoothWheel: true,
        }}
      >
        {children}
      </ReactLenis>
    </MotionConfig>
  );
}

export function useMarketingScrollTo() {
  const lenis = useLenis();

  return (target: string | number) => {
    if (lenis) {
      lenis.scrollTo(target, {
        offset: typeof target === 'string' ? -84 : 0,
        duration: 1.05,
      });
      return;
    }

    if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: 'smooth' });
      return;
    }

    const id = target.startsWith('#') ? target.slice(1) : target;
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };
}
