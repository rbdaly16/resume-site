import { useEffect, useRef, useState } from "react";
import { MAP_STOP, stepTargets, type MuseumLayout } from "./layout";
import type { World } from "./world";

type Targets = { back: number | null; next: number | null };

/**
 * Street View-style arrows on a ring "on the floor" at the bottom of the screen. Each one points
 * the way to the stop before or after the one you're at, turning as you look around; clicking
 * one walks you there. Hidden while you're being walked somewhere.
 */
export function StepArrows({
  layout,
  world,
  hidden,
  onStep,
}: {
  layout: MuseumLayout;
  world: World;
  hidden: boolean;
  onStep: (target: number) => void;
}) {
  const [targets, setTargets] = useState<Targets>({ back: null, next: null });
  const [walking, setWalking] = useState(false);
  const [hover, setHover] = useState<"back" | "next" | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let raf = 0;
    let last: Targets = { back: null, next: null };
    let lastWalking = false;
    const pos = (t: number) => (t === MAP_STOP ? layout.map.stand : layout.exhibits[t].stand);
    const aim = (el: HTMLButtonElement | null, t: number | null) => {
      if (!el || t === null) return;
      const v = world.visitor;
      const p = pos(t);
      // 0 = straight ahead; positive = to the left (yaw turns left as it grows).
      let rel = Math.atan2(-(p.x - v.x), -(p.z - v.z)) - v.yaw;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      el.style.setProperty("--a", `${-rel}rad`);
    };
    const tick = () => {
      const v = world.visitor;
      const t = stepTargets(v, layout);
      if (t.back !== last.back || t.next !== last.next) {
        last = t;
        setTargets(t);
      }
      const w = v.path.length > 0 || v.finalYaw !== null;
      if (w !== lastWalking) {
        lastWalking = w;
        setWalking(w);
      }
      aim(backRef.current, t.back);
      aim(nextRef.current, t.next);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [layout, world]);

  const name = (t: number) => (t === MAP_STOP ? "The map" : layout.exhibits[t].entry.org.split(",")[0]);
  const arrow = (which: "back" | "next", t: number | null, ref: React.RefObject<HTMLButtonElement | null>) =>
    t === null ? null : (
      <button
        ref={ref}
        type="button"
        className={`msa-arrow msa-${which}`}
        aria-label={`${which === "next" ? "Next" : "Back"}: ${name(t)}`}
        onClick={() => onStep(t)}
        onPointerEnter={() => setHover(which)}
        onPointerLeave={() => setHover((h) => (h === which ? null : h))}
      >
        <svg viewBox="0 0 40 30" aria-hidden="true">
          <path d="M4 26 L20 6 L36 26 L20 18 Z" />
        </svg>
      </button>
    );

  const caption = hover === "back" && targets.back !== null ? `‹ Back: ${name(targets.back)}` : hover === "next" && targets.next !== null ? `Next: ${name(targets.next)} ›` : null;
  return (
    <div className={`museum-steps${hidden || walking ? " is-hidden" : ""}`}>
      <div className="msa-ring">
        {arrow("back", targets.back, backRef)}
        {arrow("next", targets.next, nextRef)}
      </div>
      <p className="msa-caption" aria-live="polite">
        {caption ?? "\u00a0"}
      </p>
    </div>
  );
}
