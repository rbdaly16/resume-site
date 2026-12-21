import { clampToMuseum, planPath, type MuseumLayout, type Point, type Pose } from "./layout";

/**
 * The live state of the museum: where the visitor and the guide are and where they're
 * heading. A plain mutable object, read and written every frame by the scene, and nudged
 * by the page (tour buttons, clicks) through the helpers below.
 */
export type Walker = Pose & { path: Point[]; finalYaw: number | null; moving: boolean };

export type World = {
  visitor: Walker;
  guide: Walker;
  /** Keys held down, by KeyboardEvent.code. */
  keys: Set<string>;
  /** On-screen joystick, -1…1 each way (y up is negative, like the screen). */
  joy: { x: number; y: number };
  /** Skip walking: jump straight to where you're going. */
  reduced: boolean;
  /**
   * Turning from dragging the scene (Street View style), in radians, not yet applied. The
   * controller adds it to the view each frame and zeroes it. Just moving the mouse does nothing.
   */
  drag: { yaw: number; pitch: number };
  /**
   * Where the view is locked, if anywhere: onto an exhibit's display, either zoomed in to fill
   * the screen ("Full screen", until released) or from where the visitor stands for `hold`
   * seconds after arriving (each tour step). Walking yourself releases it.
   */
  focus: { index: number; zoom: boolean; hold: number; endsAt?: number } | null;
  /** The guide's speech bubble, kept over his head by the scene each frame. */
  bubble: HTMLElement | null;
  /** Whether the guide is talking out loud (his mouth moves). */
  speaking: boolean;
  /** Where a point in the museum is on screen right now (CSS px over the canvas), or null if behind the camera. Set by the scene. */
  toScreen: ((x: number, y: number, z: number) => { x: number; y: number } | null) | null;
};

const walker = (p: Pose): Walker => ({ ...p, path: [], finalYaw: null, moving: false });

export function createWorld(layout: MuseumLayout, reduced: boolean): World {
  return {
    visitor: walker(layout.entrance),
    guide: walker(layout.guideHome),
    keys: new Set(),
    joy: { x: 0, y: 0 },
    reduced,
    drag: { yaw: 0, pitch: 0 },
    focus: null,
    bubble: null,
    speaking: false,
    toScreen: null,
  };
}

function sendTo(w: Walker, layout: MuseumLayout, target: Point | Pose, reduced: boolean) {
  const to = clampToMuseum(target, layout);
  const finalYaw = "yaw" in target ? target.yaw : null;
  if (reduced) {
    Object.assign(w, to, { path: [], finalYaw: null, moving: false });
    if (finalYaw !== null) w.yaw = finalYaw;
    return;
  }
  w.path = planPath(w, to, layout);
  w.finalYaw = finalYaw;
}

export const walkTo = (world: World, layout: MuseumLayout, target: Point | Pose) =>
  sendTo(world.visitor, layout, target, world.reduced);

export const guideTo = (world: World, layout: MuseumLayout, target: Pose) =>
  sendTo(world.guide, layout, target, world.reduced);

/** Turns `from` toward `to` by at most `step` radians, the short way round. */
export function turnToward(from: number, to: number, step: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d) <= step ? to : from + Math.sign(d) * step;
}

/** Moves a walker along its path for `dt` seconds. Returns true if it moved. */
export function followPath(w: Walker, layout: MuseumLayout, dt: number, speed: number): boolean {
  if (w.path.length) {
    const target = w.path[0];
    const dx = target.x - w.x;
    const dz = target.z - w.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.06) {
      w.x = target.x;
      w.z = target.z;
      w.path.shift();
      return true;
    }
    const want = Math.atan2(-dx, -dz);
    w.yaw = turnToward(w.yaw, want, 8 * dt);
    const facing = Math.max(0.25, Math.cos(want - w.yaw));
    const step = Math.min(dist, speed * facing * dt);
    const next = clampToMuseum({ x: w.x + (dx / dist) * step, z: w.z + (dz / dist) * step }, layout);
    w.x = next.x;
    w.z = next.z;
    return true;
  }
  if (w.finalYaw !== null) {
    w.yaw = turnToward(w.yaw, w.finalYaw, 6 * dt);
    if (w.yaw === w.finalYaw) w.finalYaw = null;
  }
  return false;
}
