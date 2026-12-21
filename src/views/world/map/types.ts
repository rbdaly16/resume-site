import type { EntryKind } from "../../../shared/entryKinds";

/**
 * The globe, behind an interface, so the map library can be swapped
 * (e.g. MapLibre today, Google Maps later) without touching the world view.
 */
export type MapPin = {
  number: number;
  lng: number;
  lat: number;
  kind: EntryKind;
  title: string;
  /** Logo image URL; shown in the pin instead of the kind's emoji. */
  logo?: string;
};
export type Camera = { lng: number; lat: number; zoom: number };

export interface WorldMap {
  /** Draws numbered pins joined by a route line, in order. */
  setPins(pins: MapPin[], onClick: (index: number) => void): void;
  /** Highlights one pin (by index in the pins array), or none. */
  setActive(index: number | null): void;
  flyTo(camera: Camera, durationMs: number): void;
  destroy(): void;
}

export type CreateWorldMap = (container: HTMLElement, start: Camera) => WorldMap;
