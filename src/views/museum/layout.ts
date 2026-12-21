import { chronological } from "../../shared/dates";
import type { EntryKind } from "../../shared/entryKinds";
import type { Entry } from "../../shared/schema";

/**
 * Where everything in the museum goes. Pure functions, no three.js, so they can be tested.
 *
 * Units are metres. The visitor enters the foyer from the south (+z) looking north (-z).
 * The big map hangs on the foyer's north wall; the "Education & Career" hallway opens beside
 * it and runs north. Exhibits line both hallway walls, oldest first: education on the left,
 * everything else (career) on the right.
 */

export type Rect = { x0: number; x1: number; z0: number; z1: number };
export type Point = { x: number; z: number };
/** A spot to stand at, facing `yaw` (0 = looking north, along -z). */
export type Pose = Point & { yaw: number };
export type Side = "left" | "right";

export type ExhibitSpot = {
  entry: Entry;
  /** 1-based, in chronological order; matches the numbers on the map. */
  number: number;
  side: Side;
  /** Centre of the exhibit along the hallway. */
  z: number;
  /** The wall the exhibit hangs on. */
  wallX: number;
  /** Rotation of the exhibit so it faces into the hallway. */
  rotY: number;
  /** Where a visitor stands to read it. */
  stand: Pose;
};

export type MuseumLayout = {
  foyer: Rect;
  hall: Rect;
  hallX: number;
  hallHalf: number;
  hallLength: number;
  foyerHeight: number;
  hallHeight: number;
  /** The wall map on the foyer's north wall. */
  map: { x: number; y: number; width: number; height: number; stand: Pose };
  entrance: Pose;
  guideHome: Pose;
  exhibits: ExhibitSpot[];
};

/** Kinds shown on the education (left) side. Everything else is career. */
export const EDUCATION_KINDS: readonly EntryKind[] = ["education", "course"];
export const sideFor = (kind: EntryKind): Side => (EDUCATION_KINDS.includes(kind) ? "left" : "right");

const HALL_X = 6;
const HALL_HALF = 3.5;
/** Exhibits on the same wall are at least this far apart (an exhibit is 6.2 m wide, plus its credit plaque). */
const SAME_SIDE_GAP = 7.4;
/** Consecutive exhibits, on either wall, step at least this far down the hall. */
const ANY_SIDE_GAP = 3;
const FIRST_AT = 4.5;
const STAND_OFF_WALL = 3.9;
/** The stand sits a little to the visitor's right of the display's middle, leaving room for the guide there. */
const STAND_SHIFT = 1.0;

export function museumLayout(entries: readonly Entry[]): MuseumLayout {
  const ordered = chronological(entries);
  let along = 0;
  const lastOnSide: Record<Side, number> = { left: -Infinity, right: -Infinity };
  const exhibits: ExhibitSpot[] = ordered.map((entry, i) => {
    const side = sideFor(entry.kind);
    along = Math.max(i === 0 ? FIRST_AT : along + ANY_SIDE_GAP, lastOnSide[side] + SAME_SIDE_GAP, FIRST_AT);
    lastOnSide[side] = along;
    const dir = side === "left" ? 1 : -1; // which way the exhibit faces, in x
    const wallX = HALL_X - dir * HALL_HALF;
    return {
      entry,
      number: i + 1,
      side,
      z: -along,
      wallX,
      rotY: (dir * Math.PI) / 2,
      stand: { x: wallX + dir * STAND_OFF_WALL, z: -along - dir * STAND_SHIFT, yaw: (dir * Math.PI) / 2 },
    };
  });
  const hallLength = along + 5.5;
  return {
    foyer: { x0: -12, x1: 12, z0: 0, z1: 16 },
    // The hallway rect reaches into the foyer so the two walkable areas overlap at the doorway.
    hall: { x0: HALL_X - HALL_HALF, x1: HALL_X + HALL_HALF, z0: -hallLength, z1: 2 },
    hallX: HALL_X,
    hallHalf: HALL_HALF,
    hallLength,
    foyerHeight: 7.5,
    hallHeight: 4.6,
    map: { x: -4.6, y: 3.9, width: 13, height: 6.5, stand: { x: -4.6, z: 9, yaw: 0 } },
    entrance: { x: 0, z: 11, yaw: 0 },
    guideHome: { x: 2.6, z: 7.5, yaw: Math.PI },
    exhibits,
  };
}

const inside = (p: Point, r: Rect, m: number) => p.x >= r.x0 + m && p.x <= r.x1 - m && p.z >= r.z0 + m && p.z <= r.z1 - m;

/** The nearest point to `p` that is inside the museum, `margin` metres clear of the walls. */
export function clampToMuseum(p: Point, layout: Pick<MuseumLayout, "foyer" | "hall">, margin = 0.45): Point {
  const rects = [layout.foyer, layout.hall];
  if (rects.some((r) => inside(p, r, margin))) return p;
  let best = p;
  let bestD = Infinity;
  for (const r of rects) {
    const q = {
      x: Math.min(Math.max(p.x, r.x0 + margin), r.x1 - margin),
      z: Math.min(Math.max(p.z, r.z0 + margin), r.z1 - margin),
    };
    const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
    if (d < bestD) [best, bestD] = [q, d];
  }
  return best;
}

const inHall = (p: Point) => p.z < 0;

/** Waypoints from `from` to `to`, going through the hallway's doorway when crossing between rooms. */
export function planPath(from: Point, to: Point, layout: Pick<MuseumLayout, "hallX">): Point[] {
  if (inHall(from) === inHall(to)) return [to];
  const foyerSide = { x: layout.hallX, z: 1.2 };
  const hallSide = { x: layout.hallX, z: -1.2 };
  return inHall(to) ? [foyerSide, hallSide, to] : [hallSide, foyerSide, to];
}

/** The exhibit whose reading spot is within `radius` of `p`, or -1. */
export function nearestExhibit(p: Point, exhibits: readonly ExhibitSpot[], radius = 2.6): number {
  let best = -1;
  let bestD = radius * radius;
  exhibits.forEach((ex, i) => {
    const d = (ex.stand.x - p.x) ** 2 + (ex.stand.z - p.z) ** 2;
    if (d <= bestD) [best, bestD] = [i, d];
  });
  return best;
}

/** The map's stop, for `stepTargets`. */
export const MAP_STOP = -1;

/**
 * Where the Street View-style arrows lead from `p`: the stop before and the stop after the one
 * you're at (or nearest to), in tour order. `MAP_STOP` is the wall map; null means no arrow.
 */
export function stepTargets(p: Point, layout: Pick<MuseumLayout, "exhibits" | "map">): { back: number | null; next: number | null } {
  const n = layout.exhibits.length;
  if (n === 0) return { back: null, next: null };
  // In the foyer (south of the hallway): the map is "here", the first exhibit is next.
  if (p.z > 0) {
    const atMap = Math.hypot(p.x - layout.map.stand.x, p.z - layout.map.stand.z) < 3.2;
    return { back: atMap ? null : MAP_STOP, next: 0 };
  }
  const cur = nearestExhibit(p, layout.exhibits, Infinity);
  return { back: cur > 0 ? cur - 1 : MAP_STOP, next: cur < n - 1 ? cur + 1 : null };
}

/** Where the guide waits during a tour stop: ahead and to the right of the visitor, facing them. */
export function guideSpotFor(visitor: Pose): Pose {
  const fx = -Math.sin(visitor.yaw);
  const fz = -Math.cos(visitor.yaw);
  // Ahead and to the visitor's right, just past the display's edge, so he's in view (first person) with his bubble.
  const rx = -fz;
  const rz = fx;
  const x = visitor.x + rx * 2.4 + fx * 2.6;
  const z = visitor.z + rz * 2.4 + fz * 2.6;
  return { x, z, yaw: Math.atan2(-(visitor.x - x), -(visitor.z - z)) };
}

/** Tour stops: the map first, then every exhibit in order. */
export function tourStops(layout: MuseumLayout): Pose[] {
  return [layout.map.stand, ...layout.exhibits.map((e) => e.stand)];
}

/** Where the guide waits at each tour stop. At the map it stands by the hallway, pointing the way. */
export function guideStops(layout: MuseumLayout): Pose[] {
  const { stand } = layout.map;
  const atMap = { x: layout.hallX - layout.hallHalf - 1.6, z: 5.5, yaw: 0 };
  atMap.yaw = Math.atan2(-(stand.x - atMap.x), -(stand.z - atMap.z));
  return [atMap, ...layout.exhibits.map((e) => guideSpotFor(e.stand))];
}

/** Years for a blade sign, e.g. "2012 – 2016" or "2025 – Now". */
export function signYears(entry: Pick<Entry, "start" | "end" | "endLabel">): string {
  const end = entry.end ? entry.end.slice(0, 4) : null;
  const start = entry.start.slice(0, 4);
  if (end === start) return start;
  return `${start} – ${end ?? "Now"}`;
}
