import type { Entry, Profile } from "../../shared/schema";
import { chronological } from "../../shared/dates";

export type Stop = {
  /** 1-based number shown on the pin. */
  number: number;
  entry: Entry;
  lng: number;
  lat: number;
};

/** Pins closer than this (degrees) are nudged apart so both stay clickable. */
const OVERLAP = 0.05;
const NUDGE = 0.35;

/**
 * The tour: one stop per entry, oldest first. Entries in the same place get their pins
 * fanned out in a small circle so they don't sit on top of each other.
 */
export function buildStops(profile: Pick<Profile, "entries">): Stop[] {
  const placed: Stop[] = [];
  chronological(profile.entries).forEach((entry, i) => {
    const { lng, lat } = entry.location;
    const twins = placed.filter(
      (s) => Math.abs(s.entry.location.lng - lng) < OVERLAP && Math.abs(s.entry.location.lat - lat) < OVERLAP,
    ).length;
    const angle = (twins * 2 * Math.PI) / 6;
    placed.push({
      number: i + 1,
      entry,
      lng: twins ? lng + NUDGE * Math.cos(angle) : lng,
      lat: twins ? lat + NUDGE * Math.sin(angle) : lat,
    });
  });
  return placed;
}

/** A view of the globe that shows every stop: centered on them, zoomed to their spread. */
export function overviewOf(stops: Pick<Stop, "lng" | "lat">[]): { lng: number; lat: number; zoom: number } {
  if (!stops.length) return { lng: 0, lat: 20, zoom: 1.2 };
  const lngs = stops.map((s) => s.lng);
  const lats = stops.map((s) => s.lat);
  const spread = Math.max(Math.max(...lngs) - Math.min(...lngs), (Math.max(...lats) - Math.min(...lats)) * 1.6);
  const zoom = spread > 120 ? 1.2 : spread > 60 ? 1.8 : spread > 25 ? 2.6 : spread > 8 ? 3.6 : 5;
  return {
    lng: (Math.max(...lngs) + Math.min(...lngs)) / 2,
    lat: (Math.max(...lats) + Math.min(...lats)) / 2,
    zoom,
  };
}
