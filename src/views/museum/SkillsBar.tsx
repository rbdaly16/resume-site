import { useEffect, useMemo, useRef, useState } from "react";
import type { MuseumLayout } from "./layout";
import { BOARD_W, STRIP_Y } from "./Scene";
import type { World } from "./world";

type Flyer = { key: string; label: string; x: number; y: number; dx: number; dy: number; delay: number };

/** How long the visitor stands at a stop before its skills fly up (walking past doesn't count). */
const DWELL_MS = 650;
const FLIGHT_MS = 950;
const STAGGER_MS = 110;

/**
 * The "Skills gained" progress bar across the top. The first time the visitor stops at an
 * exhibit, that exhibit's skills lift off the strip under its display and fly up into the bar,
 * which fills toward "Current status". The strip on the wall keeps its chips.
 */
export function SkillsBar({
  layout,
  skills,
  near,
  world,
  hidden,
}: {
  layout: MuseumLayout;
  skills: string[][];
  near: number;
  world: World;
  hidden: boolean;
}) {
  const total = useMemo(() => skills.reduce((n, s) => n + s.length, 0), [skills]);
  const [collected, setCollected] = useState<number[]>([]);
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [pulse, setPulse] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);
  const seen = useRef(new Set<number>());

  const filled = collected.reduce((n, i) => n + (skills[i]?.length ?? 0), 0);
  const pct = total ? (filled / total) * 100 : 0;
  const filledRef = useRef(filled);
  filledRef.current = filled;
  const totalRef = useRef(total);
  totalRef.current = total;

  useEffect(() => {
    if (near < 0 || near >= layout.exhibits.length || seen.current.has(near)) return;
    const list = skills[near] ?? [];
    if (list.length === 0) return;
    const index = near;
    const timers: number[] = [];
    const land = () => {
      setCollected((c) => (c.includes(index) ? c : [...c, index]));
      setPulse((p) => p + 1);
    };
    timers.push(
      window.setTimeout(() => {
        seen.current.add(index);
        const bar = barRef.current?.getBoundingClientRect();
        const stage = document.querySelector(".museum-stage")?.getBoundingClientRect();
        if (world.reduced || !world.toScreen || !bar || !stage) return land();
        // Fly toward where the fill will end once this stop's skills are in.
        const after = filledRef.current + list.length;
        const tx = bar.left + (bar.width * after) / Math.max(1, totalRef.current);
        const ty = bar.top + bar.height / 2;
        const spot = layout.exhibits[index];
        const dir = spot.side === "left" ? 1 : -1;
        const step = BOARD_W / (list.length + 1);
        const out: Flyer[] = list.map((label, k) => {
          const lx = -BOARD_W / 2 + step * (k + 1);
          const p = world.toScreen!(spot.wallX + dir * 0.05, STRIP_Y, spot.z - lx * dir);
          const x = Math.min(stage.right - 40, Math.max(stage.left + 40, stage.left + (p?.x ?? stage.width / 2)));
          const y = Math.min(stage.bottom - 30, Math.max(stage.top + 30, stage.top + (p?.y ?? stage.height * 0.8)));
          return { key: `${index}-${k}`, label, x, y, dx: tx - x, dy: ty - y, delay: k * STAGGER_MS };
        });
        setFlyers((f) => [...f, ...out]);
        const done = FLIGHT_MS + (list.length - 1) * STAGGER_MS;
        timers.push(window.setTimeout(land, done - 120));
        timers.push(window.setTimeout(() => setFlyers((f) => f.filter((x) => !x.key.startsWith(`${index}-`))), done + 50));
      }, DWELL_MS),
    );
    // Leaving before the dwell ends cancels it; once launched, the chips finish their flight.
    return () => {
      if (!seen.current.has(index)) timers.forEach(clearTimeout);
    };
  }, [near, layout, skills, world]);

  if (total === 0) return null;
  const done = filled >= total;
  return (
    <>
      <div className={`museum-skills-bar${hidden ? " is-hidden" : ""}${done ? " is-done" : ""}`} aria-label={`Skills gained: ${filled} of ${total}`} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={filled}>
        <span className="msb-label">Skills gained</span>
        <div className="msb-track" ref={barRef}>
          <div className="msb-fill" style={{ width: `${pct}%` }} />
          {pulse > 0 && <div className="msb-flash" key={pulse} style={{ left: `${pct}%` }} />}
        </div>
        <span className="msb-end">{done ? "Current status ✓" : "Current status"}</span>
        <span className="msb-count">
          {filled}/{total}
        </span>
      </div>
      {flyers.length > 0 && (
        <div className="museum-flyers" aria-hidden="true">
          {flyers.map((f) => (
            <span
              key={f.key}
              className="skill-flyer"
              style={{ left: f.x, top: f.y, animationDelay: `${f.delay}ms`, animationDuration: `${FLIGHT_MS}ms`, ["--dx" as string]: `${f.dx}px`, ["--dy" as string]: `${f.dy}px` }}
            >
              {f.label}
            </span>
          ))}
        </div>
      )}
    </>
  );
}
