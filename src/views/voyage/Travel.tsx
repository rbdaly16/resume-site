import { useEffect, useMemo, useRef, useState } from "react";
import type { Entry } from "../../shared/schema";
import type { MapPin, WorldMap } from "../world/map/types";
import { Spaceship } from "./art";
import { counterText, rollDate, stopDate, stopDateLabel } from "./voyage";

type Stage = "planets" | "globe" | "land";
type Step = { lng: number; lat: number; zoom: number; ms: number; alt: string };
type Place = { lat: number; lng: number };

/** How long each stage lasts, in ms. Space is only on the first trip, from the present day to Earth. */
const PLANETS_MS = 3800;
const ZOOM_IN = [
  { zoom: 2.6, ms: 1700, alt: "8,400 km" },
  { zoom: 5.5, ms: 1700, alt: "900 km" },
  { zoom: 9.5, ms: 1800, alt: "40 km" },
  { zoom: 14.5, ms: 2000, alt: "600 m" },
];
const LAND_MS = 1600;

/** Great-circle distance in km. */
function distanceKm(a: Place, b: Place) {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The flight plan over the globe. From space: zoom in on the stop step by step. From another stop:
 * climb, cross the map along the route line at a height that suits the distance, then dive in.
 */
export function flightPlan(to: Place, prev: Place | null): Step[] {
  if (!prev) return ZOOM_IN.map((z) => ({ ...to, ...z }));
  const km = distanceKm(prev, to);
  const cruise = km > 3000 ? { zoom: 2.2, alt: "9,000 km" } : km > 400 ? { zoom: 4.2, alt: "2,000 km" } : km > 40 ? { zoom: 7, alt: "250 km" } : { zoom: 10, alt: "30 km" };
  const cross = km > 3000 ? 3200 : 2400;
  return [
    { ...prev, zoom: cruise.zoom, ms: 1800, alt: cruise.alt },
    { ...to, zoom: cruise.zoom, ms: cross, alt: cruise.alt },
    { ...to, zoom: 9.5, ms: 1600, alt: "40 km" },
    { ...to, zoom: 14.5, ms: 1800, alt: "600 m" },
  ];
}

/**
 * Which way the ship points on screen, in degrees (0 = right, 90 = down), flying from one place to
 * another. Worked out in Web Mercator, the same space the camera and the route line move through.
 */
export function headingDeg(from: Place, to: Place): number {
  const merc = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
  let dLng = to.lng - from.lng;
  if (dLng > 180) dLng -= 360;
  if (dLng < -180) dLng += 360;
  const dx = (dLng * Math.PI) / 180;
  const dy = -(merc(to.lat) - merc(from.lat));
  return (Math.atan2(dy, dx) * 180) / Math.PI;
}

/** The date counter, rolling from one date to another over the whole flight. */
function DateRoll({ from, to, final, ms }: { from: Date; to: Date; final: string; ms: number }) {
  const [text, setText] = useState(counterText(from));
  const [done, setDone] = useState(false);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / ms;
      setText(counterText(rollDate(from, to, t)));
      if (t < 1) raf = requestAnimationFrame(tick);
      else setDone(true);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, ms]);
  return (
    <div className={`warp-date ${done ? "done" : ""}`} aria-hidden>
      <span className="warp-date-label">{done ? "Arrived in" : to < from ? "Travelling back in time" : "Travelling forward in time"}</span>
      <span className="warp-date-value">{done ? final.toUpperCase() : text}</span>
    </div>
  );
}

/** Planets sliding past on the way in, then Earth swelling to fill the screen. */
function SolarSystem() {
  return (
    <div className="solar" aria-hidden>
      <div className="vy-stars drifting fast" />
      <span className="planet neptune" />
      <span className="planet saturn">
        <span className="saturn-ring" />
      </span>
      <span className="planet jupiter" />
      <span className="planet mars" />
      <span className="planet moon" />
      <span className="planet earth" />
    </div>
  );
}

/**
 * One trip. The first one leaves the present, passes the planets and zooms in on Earth; later ones
 * fly over the globe from the last stop along the route line. Either way the date rolls while the ship travels, then it touches down.
 */
export function Travel({
  entry,
  from,
  prev,
  pins,
  logo,
  onArrive,
}: {
  entry: Entry;
  from: Date;
  prev: Place | null;
  /** Stops drawn on the globe and joined by the route line, ending with this one. */
  pins: MapPin[];
  /** The destination's logo URL, shown in the readout. */
  logo?: string;
  onArrive: () => void;
}) {
  const space = !prev;
  const [stage, setStage] = useState<Stage>(space ? "planets" : "globe");
  const [zoomStep, setZoomStep] = useState(-1);
  const [ready, setReady] = useState(false);
  const globeEl = useRef<HTMLDivElement>(null);
  const world = useRef<WorldMap | null>(null);
  const maxZoom = useRef(14.5);
  const to = useMemo(() => stopDate(entry.start), [entry.start]);
  const { lat, lng } = entry.location;
  const plan = useMemo(() => flightPlan({ lat, lng }, prev), [lat, lng, prev]);
  const flightMs = (space ? PLANETS_MS : 0) + plan.reduce((t, s) => t + s.ms, 0);
  const pinsRef = useRef(pins);
  const heading = prev ? headingDeg(prev, { lat, lng }) : 0;
  const arrived = useRef(false);
  const arrive = useRef(onArrive);
  arrive.current = onArrive;

  // Build the globe straight away: hidden behind space on the first trip, at the last stop otherwise.
  useEffect(() => {
    let live = true;
    (async () => {
      const { supportsWebGL2, createSvgWorld } = await import("../world/map/svgGlobe");
      if (!live || !globeEl.current) return;
      const start = prev ? { ...prev, zoom: 14.5 } : { lng: lng + 50, lat: lat * 0.4, zoom: 0.9 };
      if (supportsWebGL2()) {
        const { createMapLibreWorld } = await import("../world/map/maplibre");
        if (!live || !globeEl.current) return;
        world.current = createMapLibreWorld(globeEl.current, start);
      } else {
        maxZoom.current = 5;
        world.current = createSvgWorld(globeEl.current, { ...start, zoom: Math.min(start.zoom, 5) });
      }
      world.current.setPins(pinsRef.current, () => {});
      world.current.setActive(pinsRef.current.length - 1);
      setReady(true);
    })();
    return () => {
      live = false;
      world.current?.destroy();
      world.current = null;
    };
  }, [lat, lng, prev]);

  // The stage timeline. Space runs on its own clock; the globe flight waits for the globe.
  useEffect(() => {
    if (!space && !ready) return;
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    let t = 0;
    if (space) {
      t = PLANETS_MS;
      at(t, () => setStage("globe"));
    }
    plan.forEach((step, i) => {
      at(t, () => {
        setZoomStep(i);
        world.current?.flyTo({ lng: step.lng, lat: step.lat, zoom: Math.min(step.zoom, maxZoom.current) }, step.ms);
      });
      t += step.ms;
    });
    at(t, () => setStage("land"));
    t += LAND_MS;
    at(t, () => {
      if (!arrived.current) {
        arrived.current = true;
        arrive.current();
      }
    });
    return () => timers.forEach(window.clearTimeout);
    // On the first trip `ready` flips mid-flight; the timeline must not restart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [space ? false : ready, plan]);

  const alt = plan[zoomStep]?.alt;

  return (
    <div className={`travel stage-${stage} ${space ? "from-space" : "over-earth"}`}>
      <div className="travel-globe" ref={globeEl} aria-hidden />
      {stage === "planets" && <SolarSystem />}

      {stage === "globe" && (
        <div className="travel-hud" aria-hidden>
          <span className="travel-reticle" />
          {alt && <span className="travel-alt">ALT {alt}</span>}
        </div>
      )}

      <div className={`travel-ship ${stage}`} aria-hidden>
        <div
          className="travel-ship-heading"
          style={{
            transform:
              stage === "globe" && prev
                ? `rotate(${heading}deg)${Math.abs(heading) > 90 ? " scaleY(-1)" : ""}`
                : undefined,
          }}
        >
          <Spaceship flame={stage !== "land"} withPilot />
        </div>
      </div>
      {stage === "land" && <div className="land-glow" aria-hidden />}

      <div className="travel-destination" role="status">
        <span className="travel-destination-label">Destination</span>
        <strong className="vy-typed">{entry.location.label}</strong>
        <span className="travel-destination-org">
          {logo && <img className="vy-logo" src={logo} alt="" />}
          {stopDateLabel(entry)} · {entry.org}
        </span>
      </div>

      {(space || ready) && <DateRoll from={from} to={to} final={stopDateLabel(entry)} ms={flightMs - 400} />}
    </div>
  );
}
