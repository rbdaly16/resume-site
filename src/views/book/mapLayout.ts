import { useEffect, useState } from "react";
import { geoGraticule10, geoInterpolate, geoNaturalEarth1, geoPath, type GeoPath, type GeoProjection } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Entry } from "../../shared/schema";

/** The book's maps are drawn in a 400 × 400 box (wider for the two-page map) and scaled by CSS. */
export const MAP_W = 400;
export const MAP_H = 400;
export const BADGE_R = 11;
const PAD_DEG = 14;
const CLUSTER_PX = 24;

export type Land = { land: GeoJSON.FeatureCollection; borders: GeoJSON.MultiLineString };
let landCache: Promise<Land> | null = null;
function loadLand(): Promise<Land> {
  landCache ??= import("world-atlas/countries-110m.json").then((mod) => {
    const topo = (mod.default ?? mod) as unknown as Topology<{ countries: GeometryCollection; land: GeometryCollection }>;
    return {
      land: feature(topo, topo.objects.land) as GeoJSON.FeatureCollection,
      borders: mesh(topo, topo.objects.countries, (a, b) => a !== b) as GeoJSON.MultiLineString,
    };
  });
  return landCache;
}

export function useLand(): Land | null {
  const [land, setLand] = useState<Land | null>(null);
  useEffect(() => {
    let live = true;
    loadLand().then((l) => live && setLand(l));
    return () => {
      live = false;
    };
  }, []);
  return land;
}

/** A place on the map: (px, py) is the true spot, (x, y) is where its seal is drawn. */
export type Marker = { entry: Entry; x: number; y: number; px: number; py: number };

export type MapLayout = {
  width: number;
  height: number;
  projection: GeoProjection;
  path: GeoPath;
  route: string;
  graticule: string;
  markers: Marker[];
};

/**
 * Zooms the map to fit every place, draws the route between them in order, and fans out
 * seals that would overlap so each one can still be clicked.
 */
export function layoutMap(entries: Entry[], size: { width: number; height: number } = { width: MAP_W, height: MAP_H }): MapLayout {
  const { width, height } = size;
  const lngs = entries.map((e) => e.location.lng);
  const lats = entries.map((e) => e.location.lat);
  const [w, e, s, n] = [Math.min(...lngs) - PAD_DEG, Math.max(...lngs) + PAD_DEG, Math.min(...lats) - PAD_DEG, Math.max(...lats) + PAD_DEG];
  const projection = geoNaturalEarth1().fitExtent(
    [[24, 24], [width - 24, height - 24]],
    { type: "MultiPoint", coordinates: [[w, s], [e, n], [w, n], [e, s]] },
  );
  const path = geoPath(projection);
  const route = path({ type: "LineString", coordinates: entries.map((x) => [x.location.lng, x.location.lat]) }) ?? "";

  const points = entries.map((entry) => {
    const [px, py] = projection([entry.location.lng, entry.location.lat]) ?? [0, 0];
    return { entry, px, py };
  });
  const groups: (typeof points)[] = [];
  for (const p of points) {
    const g = groups.find((grp) => {
      const cx = grp.reduce((a, q) => a + q.px, 0) / grp.length;
      const cy = grp.reduce((a, q) => a + q.py, 0) / grp.length;
      return Math.hypot(cx - p.px, cy - p.py) < CLUSTER_PX;
    });
    if (g) g.push(p);
    else groups.push([p]);
  }
  const markers: Marker[] = groups.flatMap((grp) => {
    if (grp.length === 1) return [{ ...grp[0], x: grp[0].px, y: grp[0].py }];
    const cx = grp.reduce((a, q) => a + q.px, 0) / grp.length;
    const cy = grp.reduce((a, q) => a + q.py, 0) / grp.length;
    // Room for each seal plus its number tag.
    const r = Math.max(BADGE_R * 1.8, (grp.length * (BADGE_R * 2 + 9)) / (2 * Math.PI));
    return grp.map((q, i) => {
      const angle = -Math.PI / 2 + (i * 2 * Math.PI) / grp.length;
      return { ...q, x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
    });
  });
  return { width, height, projection, path, route, markers, graticule: path(geoGraticule10()) ?? "" };
}

/** Points (in map pixels) along the great-circle route from one place to another. */
export function legPoints(projection: GeoProjection, from: Entry, to: Entry, steps = 60): [number, number][] {
  const interp = geoInterpolate([from.location.lng, from.location.lat], [to.location.lng, to.location.lat]);
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const p = projection(interp(i / steps));
    if (p) pts.push([p[0], p[1]]);
  }
  return pts;
}
