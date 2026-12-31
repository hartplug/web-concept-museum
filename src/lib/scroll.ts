import { useEffect, useRef, type RefObject } from 'react';
import Lenis from 'lenis';
import { reducedMotion } from './env';
import { clamp } from './math';

let active: Lenis | null = null;

/** Eased wheel scrolling for the concepts whose brief asks for Lenis. */
export function useLenis(options: { lerp?: number; wheelMultiplier?: number } = {}) {
  useEffect(() => {
    if (reducedMotion()) return;
    const lenis = new Lenis({ smoothWheel: true, ...options });
    active = lenis;
    let id = 0;
    const loop = (t: number) => {
      lenis.raf(t);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(id);
      lenis.destroy();
      active = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** In-page navigation that cooperates with Lenis and reduced motion. */
export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  if (active) active.scrollTo(el);
  else el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
}

/** Progress 0..1 of a tall section whose inner stage is sticky. */
export const pinProgress = (el: HTMLElement) =>
  clamp(-el.getBoundingClientRect().top / Math.max(1, el.offsetHeight - window.innerHeight));

export const pageProgress = () =>
  clamp(window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight));

/** Runs a callback every frame while the page is visible. */
export function useFrame(cb: (t: number, dt: number) => void) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    let id = 0;
    let last = performance.now();
    const loop = (now: number) => {
      id = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!stage.visible) return;
      ref.current(now / 1000, dt);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
}

/** Set by the parent gallery through postMessage. */
export const stage = { visible: true };

/** Adds .in to every [data-reveal] while it is on screen. Replays in both directions. */
export function useReveal(root: RefObject<HTMLElement | null>, { once = false, margin = '0px 0px -10% 0px', threshold = 0.12 } = {}) {
  useEffect(() => {
    const els = root.current?.querySelectorAll('[data-reveal]') ?? [];
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            if (once) io.unobserve(e.target);
          } else if (!once) e.target.classList.remove('in');
        }),
      { rootMargin: margin, threshold },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
