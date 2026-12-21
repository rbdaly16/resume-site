import { useCallback, useEffect, useRef, useState } from "react";

/** The window's size, kept current. */
export function useViewport() {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return size;
}

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/**
 * Walks the visitor's astronaut left and right: hold ← → (or A D), or call walkTo(x) after a tap.
 * Positions are in scene pixels between min and max.
 */
export function useWalker({
  start,
  min,
  max,
  speed = 300,
  enabled = true,
  keyboard = true,
}: {
  start: number;
  min: number;
  max: number;
  speed?: number;
  enabled?: boolean;
  /** Let the visitor steer with the arrow keys. Off: only walkTo moves the walker. */
  keyboard?: boolean;
}) {
  const [state, setState] = useState({ x: start, facing: 1 as 1 | -1, walking: false });
  const x = useRef(start);
  const facing = useRef<1 | -1>(1);
  const target = useRef<number | null>(null);
  const arrive = useRef<(() => void) | null>(null);
  const keys = useRef({ left: false, right: false });
  const bounds = useRef({ min, max });
  bounds.current = { min, max };

  useEffect(() => {
    if (!enabled || !keyboard) return;
    const set = (e: KeyboardEvent, down: boolean) => {
      if (typing(e.target)) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.current.left = down;
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.current.right = down;
      else return;
      e.preventDefault();
    };
    const down = (e: KeyboardEvent) => set(e, true);
    const up = (e: KeyboardEvent) => set(e, false);
    const blur = () => (keys.current = { left: false, right: false });
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      blur();
    };
  }, [enabled, keyboard]);

  useEffect(() => {
    if (!enabled) return;
    let raf = 0;
    let last = performance.now();
    let wasWalking = false;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const dir = Number(keys.current.right) - Number(keys.current.left);
      let walking = false;
      if (dir !== 0) {
        target.current = null;
        arrive.current = null;
        x.current += dir * speed * dt;
        facing.current = dir > 0 ? 1 : -1;
        walking = true;
      } else if (target.current !== null) {
        const diff = target.current - x.current;
        const stepLen = speed * dt;
        if (Math.abs(diff) <= stepLen) {
          x.current = target.current;
          target.current = null;
          const done = arrive.current;
          arrive.current = null;
          done?.();
        } else {
          x.current += Math.sign(diff) * stepLen;
          facing.current = diff > 0 ? 1 : -1;
          walking = true;
        }
      }
      const { min: lo, max: hi } = bounds.current;
      x.current = Math.max(lo, Math.min(hi, x.current));
      if (walking || wasWalking) setState({ x: x.current, facing: facing.current, walking });
      wasWalking = walking;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [enabled, speed]);

  const walkTo = useCallback((to: number, onArrive?: () => void) => {
    const { min: lo, max: hi } = bounds.current;
    target.current = Math.max(lo, Math.min(hi, to));
    arrive.current = onArrive ?? null;
  }, []);

  return { ...state, walkTo };
}
