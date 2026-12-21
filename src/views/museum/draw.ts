import { geoGraticule10, geoMercator, geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { kindInfo } from "../../shared/entryKinds";
import { yearsSpent } from "../../shared/dates";
import type { ExhibitSpot } from "./layout";
import { signYears } from "./layout";
import { metricsOf } from "../voyage/voyage";

/**
 * Everything written or drawn on the museum's walls is painted onto 2D canvases here and
 * then used as textures. System fonts only, so nothing is fetched from a font server.
 */

export const SERIF = `Georgia, "Times New Roman", serif`;
export const SANS = `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
export const GOLD = "#e8c77a";
export const NAVY = "#14213a";
export const INK = "#f6f1e6";

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();
/** Loads an image; resolves null rather than failing, so a missing logo never breaks a wall. */
export function loadImage(url: string): Promise<HTMLImageElement | null> {
  let p = imageCache.get(url);
  if (!p) {
    p = new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
    imageCache.set(url, p);
  }
  return p;
}

/** Natural size of an image; SVGs without a size count as square. */
function imageSize(img: HTMLImageElement): [number, number] {
  const w = img.naturalWidth || 100;
  const h = img.naturalHeight || w;
  return [w, h];
}

/** Draws `img` to fit inside the box, centred. Returns the drawn rect. */
export function drawContain(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const [iw, ih] = imageSize(img);
  const s = Math.min(w / iw, h / ih);
  const dw = iw * s;
  const dh = ih * s;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
  return { x: dx, y: dy, w: dw, h: dh };
}

/** Splits text into at most `maxLines` lines that fit `maxWidth`, ending in "…" if cut. */
export function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next;
      continue;
    }
    lines.push(line);
    line = words[i];
    if (lines.length === maxLines) {
      line = "";
      break;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) lines.length = maxLines;
  const used = lines.join(" ").split(/\s+/).length;
  if (used < words.length) {
    let last = lines[lines.length - 1];
    while (last.length && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last.replace(/[\s,;:–-]+$/, "")}…`;
  }
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** A white disc with the logo in it, or the kind's emoji when there's no logo. */
function logoBadge(ctx: CanvasRenderingContext2D, ex: ExhibitSpot, logo: HTMLImageElement | null, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = "#fff";
  ctx.fill();
  ctx.lineWidth = r * 0.08;
  ctx.strokeStyle = GOLD;
  ctx.stroke();
  if (logo) {
    const inner = r * 1.3;
    drawContain(ctx, logo, cx - inner / 2, cy - inner / 2, inner, inner);
  } else {
    ctx.font = `${r}px ${SANS}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(kindInfo(ex.entry.kind).emoji, cx, cy + r * 0.05);
  }
  ctx.restore();
}

/** The sign that sticks out from the wall: number, years, title, place, logo. 1024 × 512. */
export function drawBlade(ex: ExhibitSpot, logo: HTMLImageElement | null): HTMLCanvasElement {
  const [c, ctx] = canvas(1024, 512);
  const accent = kindInfo(ex.entry.kind).color;
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, 1024, 512);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, 996, 484);
  ctx.fillStyle = accent;
  ctx.fillRect(28, 28, 968, 14);

  logoBadge(ctx, ex, logo, 150, 230, 100);
  // Number tab under the logo.
  ctx.fillStyle = GOLD;
  roundRect(ctx, 100, 350, 100, 70, 16);
  ctx.fill();
  ctx.fillStyle = NAVY;
  ctx.font = `700 52px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(ex.number), 150, 387);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = GOLD;
  ctx.font = `700 64px ${SANS}`;
  ctx.fillText(signYears(ex.entry), 290, 130);
  ctx.fillStyle = INK;
  ctx.font = `700 54px ${SERIF}`;
  const lines = wrapLines(ctx, ex.entry.title, 690, 3);
  lines.forEach((l, i) => ctx.fillText(l, 290, 210 + i * 64));
  ctx.fillStyle = "#b9c4dc";
  ctx.font = `500 40px ${SANS}`;
  const place = wrapLines(ctx, `📍 ${ex.entry.location.label}`, 690, 1)[0];
  ctx.fillText(place, 290, 210 + lines.length * 64 + 30);
  return c;
}

/** The wall label: kind, title, org, dates, place, skills gained. 1024 × 954. */
export function drawPanel(ex: ExhibitSpot, logo: HTMLImageElement | null): HTMLCanvasElement {
  const [c, ctx] = canvas(1024, PANEL_H);
  const { entry } = ex;
  const accent = kindInfo(entry.kind).color;
  ctx.fillStyle = "#fbf8f1";
  ctx.fillRect(0, 0, 1024, PANEL_H);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 1024, 18);

  let y = 86;
  ctx.fillStyle = "#6b6252";
  ctx.font = `700 34px ${SANS}`;
  ctx.fillText(`${ex.number} · ${ex.side === "left" ? "EDUCATION" : "CAREER"}`.toUpperCase(), 64, y);
  y += 84;
  ctx.fillStyle = "#1b1a17";
  ctx.font = `700 60px ${SERIF}`;
  for (const l of wrapLines(ctx, entry.title, 896, 3)) {
    ctx.fillText(l, 64, y);
    y += 70;
  }
  y += 18;
  if (logo) drawContain(ctx, logo, 64, y - 6, 120, 84);
  ctx.fillStyle = "#2c2a25";
  ctx.font = `600 42px ${SANS}`;
  const orgX = logo ? 210 : 64;
  const orgLines = wrapLines(ctx, entry.org, 1024 - orgX - 64, 2);
  orgLines.forEach((l, i) => ctx.fillText(l, orgX, y + 46 + i * 50));
  y += Math.max(110, orgLines.length * 50 + 60);
  ctx.fillStyle = "#6b6252";
  ctx.font = `500 38px ${SANS}`;
  ctx.fillText(`${formatDates(ex)}  ·  ${entry.location.label}`, 64, y);
  y += 40;
  ctx.fillStyle = GOLD;
  ctx.fillRect(64, y, 896, 4);
  return c;
}
export const PANEL_H = 640;

type Run = { text: string; bold: boolean };
/** A line's words, with the numbers marked bold (the same numbers the résumé view bolds). */
function boldRuns(text: string): Run[] {
  const marks = metricsOf(text, 10).map((m) => m.display);
  if (!marks.length) return [{ text, bold: false }];
  const escaped = marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text
    .split(new RegExp(`(${escaped.join("|")})`))
    .filter(Boolean)
    .map((part) => ({ text: part, bold: marks.includes(part) }));
}

/** Lays out bulleted lines with bold numbers; returns the drawn height (draws only if `draw`). */
function layBullets(ctx: CanvasRenderingContext2D, lines: string[], size: number, x: number, y: number, width: number, draw: boolean, learned?: string): number {
  const lineH = size * 1.28;
  const font = (bold: boolean) => `${bold ? 800 : 400} ${size}px ${SANS}`;
  let cy = y;
  for (const line of lines) {
    const words = boldRuns(line).flatMap((r) => r.text.split(/(\s+)/).filter(Boolean).map((w) => ({ w, bold: r.bold })));
    let cx = x + size * 1.1;
    cy += lineH;
    if (draw) {
      ctx.fillStyle = "#b08a3e";
      ctx.beginPath();
      ctx.arc(x + size * 0.35, cy - size * 0.33, size * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const { w, bold } of words) {
      ctx.font = font(bold);
      const ww = ctx.measureText(w).width;
      if (/^\s+$/.test(w)) {
        if (cx > x + size * 1.1) cx += ww;
        continue;
      }
      if (cx + ww > x + width && cx > x + size * 1.1) {
        cx = x + size * 1.1;
        cy += lineH;
      }
      if (draw) {
        ctx.fillStyle = "#1b1a17";
        ctx.fillText(w, cx, cy);
      }
      cx += ww;
    }
    cy += size * 0.45;
  }
  if (learned) {
    ctx.font = `italic ${size}px ${SERIF}`;
    cy += size * 0.3;
    for (const l of wrapLines(ctx, `“${learned}”`, width, 6)) {
      cy += lineH;
      if (draw) {
        ctx.fillStyle = "#5a4a2a";
        ctx.fillText(l, x, cy);
      }
    }
  }
  return cy - y;
}

/** Canvas width of a "What I did" panel; heights follow each panel's shape on the wall. */
export const BULLETS_W = 1600;
const HEAD = 86;

/** "What I did" split around the photos: the first half of the lines above, the rest and the lesson below. */
export function splitBullets(lines: string[], learned?: string): { top: string[]; bottom: string[]; learned?: string } {
  const half = Math.ceil(lines.length / 2);
  return { top: lines.slice(0, half), bottom: lines.slice(half), learned };
}

/** One font size that fits both panels, so the two halves read as one text. */
export function bulletsFontSize(split: ReturnType<typeof splitBullets>, topH: number, bottomH: number): number {
  const [, ctx] = canvas(8, 8);
  const width = BULLETS_W - 112;
  let size = 48;
  const fits = () =>
    layBullets(ctx, split.top, size, 56, HEAD, width, false) <= topH - HEAD - 20 &&
    layBullets(ctx, split.bottom, size, 56, 16, width, false, split.learned) <= bottomH - 36;
  while (size > 20 && !fits()) size -= 2;
  return size;
}

/** A "What I did" panel: the heading (on the top half only), the lines with numbers in bold, then the lesson. */
export function drawBullets(lines: string[], learned: string | undefined, H: number, size: number, heading: boolean): HTMLCanvasElement {
  const [c, ctx] = canvas(BULLETS_W, H);
  ctx.fillStyle = "#fbf8f1";
  ctx.fillRect(0, 0, BULLETS_W, H);
  if (heading) {
    ctx.fillStyle = "#8a6a1f";
    ctx.font = `800 34px ${SANS}`;
    ctx.fillText("WHAT I DID", 56, 70);
  }
  layBullets(ctx, lines, size, 56, heading ? HEAD : 16, BULLETS_W - 112, true, learned);
  return c;
}

/** The small-print photo credits, for a little plaque beside the display. 512 × 372. */
export function drawCredits(lines: string[]): HTMLCanvasElement {
  const [c, ctx] = canvas(512, 372);
  ctx.fillStyle = "#e9dcc0";
  ctx.fillRect(0, 0, 512, 372);
  ctx.strokeStyle = "#b08a3e";
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 364);
  ctx.fillStyle = "#3b3324";
  ctx.font = `700 26px ${SERIF}`;
  ctx.fillText("Photo credits", 28, 52);
  ctx.font = `400 21px ${SANS}`;
  let y = 92;
  for (const line of lines) {
    for (const l of wrapLines(ctx, line, 456, 3)) {
      ctx.fillText(l, 28, y);
      y += 26;
    }
    y += 12;
    if (y > 350) break;
  }
  return c;
}

/**
 * "Skills gained" as one strip of chips, for a plaque just below the display's frame.
 * STRIP_SIZE wide and tall; the font shrinks until every chip fits on the one row.
 */
export function drawSkillsStrip(skills: string[]): HTMLCanvasElement {
  const [W, H] = STRIP_SIZE;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#fbf8f1";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 0, W, 5);
  ctx.fillRect(0, H - 5, W, 5);
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#8a6a1f";
  ctx.font = `700 34px ${SANS}`;
  const label = "SKILLS GAINED";
  ctx.fillText(label, STRIP_PAD, H / 2 + 1);
  const x0 = STRIP_PAD + ctx.measureText(label).width + 36;
  let size = 38;
  const widths = () => {
    ctx.font = `700 ${size}px ${SANS}`;
    return skills.map((t) => ctx.measureText(t).width + size * 1.2);
  };
  let ws = widths();
  while (size > 20 && x0 + ws.reduce((a, w) => a + w + 14, 0) > W - STRIP_PAD) {
    size -= 2;
    ws = widths();
  }
  let x = x0;
  const chipH = Math.min(H - 22, size * 1.7);
  skills.forEach((t, i) => {
    ctx.fillStyle = "#efe6cf";
    roundRect(ctx, x, (H - chipH) / 2, ws[i], chipH, chipH / 2);
    ctx.fill();
    ctx.fillStyle = "#3b3324";
    ctx.fillText(t, x + size * 0.6, H / 2 + 1);
    x += ws[i] + 14;
  });
  return c;
}
export const STRIP_SIZE: [number, number] = [2048, 96];
const STRIP_PAD = 40;

const DATE_FMT = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
function formatDates(ex: ExhibitSpot) {
  const f = (v: string) => (v.length === 4 ? v : DATE_FMT.format(new Date(`${v}-01T00:00:00Z`)));
  const { start, end, endLabel } = ex.entry;
  return `${f(start)} – ${end ? `${endLabel ? `${endLabel} ` : ""}${f(end)}` : "Present"}`;
}

// --- Maps --------------------------------------------------------------------------------

type WorldShapes = { land: GeoPermissibleObjects; borders: GeoPermissibleObjects };
let world: Promise<WorldShapes> | null = null;
/** Country shapes, loaded once (from the bundle, not the network). */
export function loadWorld(): Promise<WorldShapes> {
  world ??= import("world-atlas/countries-50m.json").then((mod) => {
    const topo = (mod.default ?? mod) as unknown as Topology<{ countries: GeometryCollection }>;
    return {
      land: feature(topo, topo.objects.countries) as GeoPermissibleObjects,
      borders: mesh(topo, topo.objects.countries, (a, b) => a !== b) as GeoPermissibleObjects,
    };
  });
  return world;
}

/** A clickable spot on the wall map, in canvas pixels. */
export type MapHit = { index: number; x: number; y: number; w: number; h: number };

export const WALL_MAP_SIZE = [2600, 1300] as const;

/**
 * The foyer's big map: every stop numbered, with logos and the route between them,
 * plus a legend of stops down the right side. Returns the canvas and the clickable spots.
 */
export function drawWallMap(
  exhibits: readonly ExhibitSpot[],
  logos: (HTMLImageElement | null)[],
  shapes: WorldShapes,
  title: string,
): { canvas: HTMLCanvasElement; hits: MapHit[] } {
  const [W, H] = WALL_MAP_SIZE;
  const [c, ctx] = canvas(W, H);
  const hits: MapHit[] = [];
  const legendW = 820;
  const mapW = W - legendW;

  // Frame and backdrop.
  ctx.fillStyle = "#0e1c31";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = INK;
  ctx.font = `700 76px ${SERIF}`;
  ctx.fillText(title, 70, 110);
  ctx.fillStyle = "#9fb0cf";
  ctx.font = `500 38px ${SANS}`;
  ctx.fillText("Every stop, numbered in order. Click a stop to walk to its exhibit, or the map to enlarge it.", 70, 170);

  const pins = exhibits.map((e) => [e.entry.location.lng, e.entry.location.lat] as [number, number]);
  const projection = geoNaturalEarth1().fitExtent(
    [
      [170, 330],
      [mapW - 170, H - 170],
    ],
    { type: "MultiPoint", coordinates: pins },
  );
  const path = geoPath(projection, ctx);
  ctx.save();
  ctx.beginPath();
  ctx.rect(40, 210, mapW - 60, H - 250);
  ctx.clip();
  ctx.fillStyle = "#18365a";
  ctx.fillRect(40, 210, mapW - 60, H - 250);
  ctx.beginPath();
  path(geoGraticule10());
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  path(shapes.land);
  ctx.fillStyle = "#3d6a57";
  ctx.fill();
  ctx.beginPath();
  path(shapes.borders);
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Pins at (nearly) the same spot are fanned out around it, with leader lines.
  const pts = pins.map((p) => projection(p) ?? [0, 0]);
  const groups: number[][] = [];
  pts.forEach((p, i) => {
    const g = groups.find((g) => Math.hypot(pts[g[0]][0] - p[0], pts[g[0]][1] - p[1]) < 90);
    if (g) g.push(i);
    else groups.push([i]);
  });
  // Each badge's area grows with the years spent there (radius ∝ √years), within limits.
  const radius = exhibits.map((ex) => Math.min(72, Math.max(28, 34 * Math.sqrt(yearsSpent(ex.entry)))));
  for (const g of groups) {
    const [cx, cy] = g.reduce(([x, y], i) => [x + pts[i][0] / g.length, y + pts[i][1] / g.length], [0, 0]);
    g.forEach((i, k) => {
      const angle = -Math.PI / 2 + (k / g.length) * Math.PI * 2;
      const R = radius[i];
      const spread = g.length === 1 ? 0 : 70 + g.length * 14 + Math.max(...g.map((j) => radius[j])) - 46;
      // Kept inside the map's frame (with room for the number tag at the top right).
      const bx = Math.min(Math.max(cx + Math.cos(angle) * spread, 40 + R + 12), mapW - 20 - R * 1.6);
      const by = Math.min(Math.max(cy + Math.sin(angle) * spread, 210 + R * 1.6), H - 40 - R - 12);
      ctx.strokeStyle = "rgba(232,199,122,0.9)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.arc(pts[i][0], pts[i][1], 8, 0, Math.PI * 2);
      ctx.fill();
      logoBadge(ctx, exhibits[i], logos[i], bx, by, R);
      numberTag(ctx, exhibits[i].number, bx + R * 0.8, by - R * 0.8);
      hits.push({ index: i, x: bx - R, y: by - R, w: R * 2, h: R * 2 });
    });
  }
  ctx.restore();

  // Legend.
  const lx = mapW + 10;
  ctx.fillStyle = "#13253f";
  ctx.fillRect(lx, 210, legendW - 50, H - 250);
  const rowH = Math.min(118, (H - 290) / Math.max(exhibits.length, 1));
  exhibits.forEach((ex, i) => {
    const y = 240 + i * rowH;
    numberTag(ctx, ex.number, lx + 50, y + rowH / 2);
    ctx.fillStyle = INK;
    ctx.font = `700 ${Math.round(rowH * 0.3)}px ${SANS}`;
    ctx.fillText(wrapLines(ctx, ex.entry.org, legendW - 200, 1)[0], lx + 100, y + rowH * 0.45);
    ctx.fillStyle = "#9fb0cf";
    ctx.font = `500 ${Math.round(rowH * 0.24)}px ${SANS}`;
    ctx.fillText(`${signYears(ex.entry)} · ${ex.entry.location.label}`, lx + 100, y + rowH * 0.8);
    hits.push({ index: i, x: lx, y, w: legendW - 50, h: rowH });
  });
  return { canvas: c, hits };
}

function numberTag(ctx: CanvasRenderingContext2D, n: number, x: number, y: number) {
  ctx.save();
  ctx.fillStyle = "#c2410c";
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = `800 30px ${SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(n), x, y + 1);
  ctx.restore();
}

/** A small map zoomed in on one place, with a little world map in the corner. 768 × 480. */
export function drawMiniMap(ex: ExhibitSpot, shapes: WorldShapes): HTMLCanvasElement {
  const [W, H] = [768, 480];
  const [c, ctx] = canvas(W, H);
  const { lng, lat, label } = ex.entry.location;
  const projection = geoMercator().center([lng, lat]).scale(2600).translate([W / 2, H / 2]);
  const path = geoPath(projection, ctx);
  ctx.fillStyle = "#cfe3ef";
  ctx.fillRect(0, 0, W, H);
  ctx.beginPath();
  path(shapes.land);
  ctx.fillStyle = "#eae3cf";
  ctx.fill();
  ctx.beginPath();
  path(shapes.borders);
  ctx.strokeStyle = "#a89c80";
  ctx.lineWidth = 2;
  ctx.stroke();

  // The highlighted place.
  const glow = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 90);
  glow.addColorStop(0, "rgba(220,38,38,0.45)");
  glow.addColorStop(1, "rgba(220,38,38,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#dc2626";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(W / 2, H / 2, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = `700 34px ${SANS}`;
  const tw = ctx.measureText(label).width;
  ctx.fillStyle = "rgba(20,33,58,0.88)";
  roundRect(ctx, W / 2 - tw / 2 - 18, H / 2 + 30, tw + 36, 52, 12);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.fillText(label, W / 2, H / 2 + 67);
  ctx.textAlign = "left";

  // Where in the world: a tiny world map, bottom-left.
  const iw = 220;
  const ih = 120;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillRect(14, H - ih - 14, iw, ih);
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 3;
  ctx.strokeRect(14, H - ih - 14, iw, ih);
  const small = geoNaturalEarth1().fitExtent(
    [
      [20, H - ih - 8],
      [14 + iw - 6, H - 20],
    ],
    { type: "Sphere" },
  );
  const sp = geoPath(small, ctx);
  ctx.beginPath();
  sp(shapes.land);
  ctx.fillStyle = "#9aa7b8";
  ctx.fill();
  const dot = small([lng, lat]);
  if (dot) {
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(dot[0], dot[1], 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = NAVY;
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);
  return c;
}

/** A photo shrunk onto a canvas no bigger than `max` px, to keep GPU memory small. */
export function shrinkImage(img: HTMLImageElement, max = 768): HTMLCanvasElement {
  const [iw, ih] = imageSize(img);
  const s = Math.min(1, max / Math.max(iw, ih));
  const [c, ctx] = canvas(Math.round(iw * s), Math.round(ih * s));
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/** A plain sign: big words, an optional smaller line under them. */
export function drawSign(text: string, sub: string | null, w = 2048, h = 512, bg = NAVY): HTMLCanvasElement {
  const [c, ctx] = canvas(w, h);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 12;
  ctx.strokeRect(18, 18, w - 36, h - 36);
  ctx.fillStyle = GOLD;
  ctx.textAlign = "center";
  ctx.font = `700 ${Math.round(h * 0.32)}px ${SERIF}`;
  ctx.fillText(text, w / 2, sub ? h * 0.52 : h * 0.62, w - 100);
  if (sub) {
    ctx.fillStyle = INK;
    ctx.font = `500 ${Math.round(h * 0.13)}px ${SANS}`;
    ctx.fillText(sub, w / 2, h * 0.8, w - 100);
  }
  return c;
}

/** Repeating floor tiles. */
export function drawTiles(a: string, b: string, kind: "checker" | "planks"): HTMLCanvasElement {
  const [c, ctx] = canvas(256, 256);
  if (kind === "checker") {
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? a : b;
        ctx.fillRect(i * 128, j * 128, 128, 128);
      }
    ctx.strokeStyle = "rgba(0,0,0,0.12)";
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, 256, 256);
  } else {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? a : b;
      ctx.fillRect(0, i * 32, 256, 32);
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(0, i * 32, 256, 2);
      ctx.fillRect(((i * 97) % 256) | 0, i * 32, 2, 32);
    }
  }
  return c;
}

// --- Project cards and charts (tiles beside the photos) -----------------------------------------

export const TILE_SIZE = [1024, 704] as const;

/** A card for a project link: the heading (e.g. "Entrepreneurial Experience"), its title, a line on it and where it lives. */
export function drawProjectCard(label: string, title: string, note: string | undefined, url: string): HTMLCanvasElement {
  const [W, H] = TILE_SIZE;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.fillStyle = GOLD;
  ctx.font = `700 34px ${SANS}`;
  ctx.fillText(label.toUpperCase(), 56, 92);
  ctx.fillStyle = INK;
  ctx.font = `700 76px ${SERIF}`;
  let y = 196;
  for (const l of wrapLines(ctx, title, W - 112, 2)) {
    ctx.fillText(l, 56, y);
    y += 86;
  }
  if (note) {
    ctx.font = `400 40px ${SANS}`;
    ctx.fillStyle = "#cfd8ea";
    for (const l of wrapLines(ctx, note, W - 112, 3)) {
      ctx.fillText(l, 56, y + 10);
      y += 52;
    }
  }
  // "Visit" button with the site's address.
  let host = url;
  try {
    const u = new URL(url);
    host = (u.hostname + u.pathname).replace(/^www\./, "").replace(/\/$/, "");
  } catch {
    /* keep the raw text */
  }
  ctx.font = `700 38px ${SANS}`;
  let text = `Open ↗  ${host}`;
  if (ctx.measureText(text).width > W - 172) text = `Open ↗  ${host.split("/")[0]}`;
  const bw = Math.min(W - 112, ctx.measureText(text).width + 60);
  roundRect(ctx, 56, H - 140, bw, 84, 42);
  ctx.fillStyle = "#c2410c";
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(wrapLines(ctx, text, bw - 60, 1)[0], 86, H - 85);
  return c;
}

export type WallChart = { kind: "stats" | "recloser"; title: string; stats: { value: string; label: string }[] };

/** A small chart for the wall: big numbers from the bullets, or how a smart recloser works. */
export function drawChart(chart: WallChart): HTMLCanvasElement {
  const [W, H] = TILE_SIZE;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = "#fbf8f1";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#b08a3e";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);
  ctx.fillStyle = "#3b3324";
  let ts = 46;
  ctx.font = `700 ${ts}px ${SERIF}`;
  while (ts > 28 && ctx.measureText(chart.title).width > W - 100) ctx.font = `700 ${(ts -= 2)}px ${SERIF}`;
  ctx.fillText(wrapLines(ctx, chart.title, W - 100, 1)[0], 50, 80);

  if (chart.kind === "recloser") {
    drawRecloser(ctx, 50, 110, W - 100, 330);
    statRow(ctx, chart.stats, 50, 470, W - 100, 200, 4);
  } else {
    statRow(ctx, chart.stats, 50, 120, W - 100, H - 160, 2);
  }
  return c;
}

/** Stats in a grid: a big number with a short label under it. */
function statRow(ctx: CanvasRenderingContext2D, stats: WallChart["stats"], x: number, y: number, w: number, h: number, cols: number) {
  const rows = Math.ceil(stats.length / cols) || 1;
  const cw = w / cols;
  const rh = h / rows;
  const big = Math.min(rh * 0.42, cw * 0.3, 110);
  stats.forEach((s, i) => {
    const cx = x + (i % cols) * cw + cw / 2;
    const cy = y + Math.floor(i / cols) * rh;
    ctx.textAlign = "center";
    ctx.fillStyle = "#c2410c";
    ctx.font = `800 ${big}px ${SANS}`;
    let size = big;
    while (ctx.measureText(s.value).width > cw - 24 && size > 24) {
      size -= 4;
      ctx.font = `800 ${size}px ${SANS}`;
    }
    ctx.fillText(s.value, cx, cy + big * 1.05);
    ctx.fillStyle = "#3b3324";
    const ls = Math.max(22, Math.min(36, big * 0.36));
    ctx.font = `500 ${ls}px ${SANS}`;
    wrapLines(ctx, s.label, cw - 30, 2).forEach((l, j) => ctx.fillText(l, cx, cy + big * 1.05 + ls * 1.4 * (j + 1)));
    ctx.textAlign = "left";
  });
}

/** A power line with a smart recloser on it, in three steps: a fault, a quick trip, power back. */
function drawRecloser(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const lineY = y + 90;
  // Substation.
  ctx.fillStyle = "#5c6b80";
  ctx.fillRect(x, lineY - 50, 110, 100);
  ctx.strokeStyle = "#2b3545";
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) ctx.strokeRect(x + 12 + i * 32, lineY - 36, 24, 50);
  ctx.fillStyle = "#3b3324";
  ctx.font = `600 24px ${SANS}`;
  ctx.fillText("Substation", x, lineY + 82);
  // The line and poles.
  ctx.strokeStyle = "#2b3545";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + 110, lineY);
  ctx.lineTo(x + w, lineY);
  ctx.stroke();
  for (const px of [x + 230, x + 470, x + 700, x + w - 40]) {
    ctx.fillStyle = "#7a5539";
    ctx.fillRect(px - 6, lineY - 10, 12, 110);
  }
  // Recloser box on the line.
  const rx = x + 330;
  roundRect(ctx, rx - 50, lineY - 34, 100, 68, 12);
  ctx.fillStyle = "#1f8a5b";
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = `700 22px ${SANS}`;
  ctx.textAlign = "center";
  ctx.fillText("Smart", rx, lineY - 4);
  ctx.fillText("recloser", rx, lineY + 22);
  ctx.fillStyle = "#3b3324";
  ctx.font = `600 24px ${SANS}`;
  ctx.textAlign = "left";
  // A branch on the line: the fault.
  const fx = x + 590;
  ctx.strokeStyle = "#6b4a2a";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(fx - 60, lineY - 70);
  ctx.lineTo(fx + 40, lineY + 10);
  ctx.stroke();
  ctx.fillStyle = "#f5b301";
  ctx.beginPath();
  for (const [dx, dy] of [[0, -28], [10, -6], [26, -10], [8, 10], [18, 34], [-4, 12], [-22, 18], [-8, -4]]) ctx.lineTo(fx + dx, lineY + dy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#3b3324";
  ctx.fillText("Fault", fx - 30, lineY + 82);
  // Houses with lit windows: the lights stay on.
  for (const hx of [x + w - 200, x + w - 110]) {
    ctx.fillStyle = "#c9b48a";
    ctx.fillRect(hx, lineY + 30, 70, 56);
    ctx.fillStyle = "#8a4b2a";
    ctx.beginPath();
    ctx.moveTo(hx - 8, lineY + 32);
    ctx.lineTo(hx + 35, lineY - 2);
    ctx.lineTo(hx + 78, lineY + 32);
    ctx.fill();
    ctx.fillStyle = "#ffd75e";
    ctx.fillRect(hx + 12, lineY + 46, 18, 18);
    ctx.fillRect(hx + 40, lineY + 46, 18, 18);
  }
  // Three steps.
  const steps = ["1. A branch hits the line", "2. The recloser trips in a blink", "3. Fault clears, power comes back"];
  ctx.font = `600 27px ${SANS}`;
  steps.forEach((s, i) => {
    ctx.fillStyle = i === 2 ? "#1f8a5b" : "#3b3324";
    wrapLines(ctx, s, w / 3 - 20, 2).forEach((l, j) => ctx.fillText(l, x + (w / 3) * i, y + h - 60 + j * 34));
  });
}

/** A little "Full screen" button for a display's top-right corner. 512 × 170. */
export function drawExpandBadge(): HTMLCanvasElement {
  const [c, ctx] = canvas(512, 170);
  roundRect(ctx, 6, 6, 500, 158, 79);
  ctx.fillStyle = NAVY;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 8;
  ctx.stroke();
  // Four corner arrows: the usual "expand" mark.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  const x = 62;
  const y = 50;
  const s = 70;
  const k = 24;
  for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + s, y, -1, 1], [x, y + s, 1, -1], [x + s, y + s, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * k);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * k, cy);
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  ctx.font = `700 50px ${SANS}`;
  ctx.fillText("Full screen", 162, 103);
  return c;
}
