import { chronological, formatYearMonth } from "../../shared/dates";
import { LANDMARK_KINDS, VIGNETTES, type Bullet, type Entry } from "../../shared/schema";

/**
 * The voyage's plain logic: which stops, which landmark, which picture, which numbers to chart,
 * and the dates the time warp rolls through. No React here, so it's easy to test.
 */

export type Vignette = (typeof VIGNETTES)[number];
export type LandmarkKind = (typeof LANDMARK_KINDS)[number];
export type Landmark = { kind: LandmarkKind; label: string };

/** Every stop, oldest first. */
export const voyageStops = (entries: readonly Entry[]) => chronological(entries);

/** The landmark for a stop: the profile's choice, or a sensible stand-in. */
export function landmarkFor(entry: Entry): Landmark {
  const given = entry.voyage?.landmark;
  if (given) return given;
  const place = entry.location.label.split(",")[0];
  if (entry.kind === "education" || entry.kind === "course") return { kind: "gothic-tower", label: entry.org };
  return { kind: "skyline", label: place };
}

/** Words that pick the robot's pose, checked in this order. */
const POSE_WORDS: [Vignette, RegExp][] = [
  ["play", /\b(soccer|futsal|mountaineering|hiking|running|football|athlet)/i],
  ["study", /\b(bootcamp|honou?r society|dean's list|degree|fellow|coursework|certificate)/i],
  ["build", /\b(construction|complex|build of|infrastructure|install|federal grant)/i],
  ["code", /\b(developers?|software|platform|product|engineer|app\b|code)/i],
  ["teach", /\b(teach|student|classroom|literacy|educator|instruction|tutor)/i],
  ["chart", /\b(dashboards?|data|analy[sz]|metrics?|tracker|model|forecast|reporting)/i],
  ["present", /\b(present|bylaws|council|led|training|workshop|board)/i],
];

/** The picture for a bullet: the profile's choice, else the first matching pose. */
export function vignetteFor(bullet: Pick<Bullet, "text" | "vignette">, entry?: Pick<Entry, "kind">): Vignette {
  if (bullet.vignette) return bullet.vignette;
  for (const [pose, words] of POSE_WORDS) if (words.test(bullet.text)) return pose;
  return entry?.kind === "education" ? "study" : "wave";
}

export type Metric = {
  /** The number itself, e.g. 65 or 10000. */
  value: number;
  /** How it's written, e.g. "65%", "$10,000", "373,000+". */
  display: string;
  kind: "percent" | "money" | "count";
  /** The words around it, e.g. "increasing content mastery by 65%". */
  label: string;
};

const NUMBER = /(\$)?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(\s?%|\s?[MK]\b\+?|\+)?/g;

/** The clause a number sits in, cut down to a few words either side. */
function clauseAround(text: string, index: number, length: number): string {
  const before = text.slice(0, index);
  const after = text.slice(index + length);
  const start = Math.max(before.lastIndexOf(", "), before.lastIndexOf(" and "), before.lastIndexOf(" by developing"));
  const endMatch = after.search(/, | and | by | to | across | serving /);
  const head = before.slice(start + 1).replace(/^\s*(and\s+)?/, "").trim().split(/\s+/).slice(-5).join(" ");
  const tail = (endMatch >= 0 ? after.slice(0, endMatch) : after).trim().split(/\s+/).slice(0, 5).join(" ");
  return `${head} ${text.slice(index, index + length).trim()} ${tail}`.replace(/\s+/g, " ").replace(/[.;]$/, "").trim();
}

/** The numbers worth charting in a bullet: percentages, money and big counts. Years and law numbers are skipped. */
export function metricsOf(text: string, max = 3): Metric[] {
  const found: Metric[] = [];
  for (const m of text.matchAll(NUMBER)) {
    const [whole, dollar, digits, suffix = ""] = m;
    const index = m.index ?? 0;
    const value = Number(digits.replace(/,/g, ""));
    const prev = text.slice(Math.max(0, index - 5), index);
    const next = text.charAt(index + whole.length);
    if (/Act\s$|-$/.test(prev) || next === "-") continue; // "Public Act 25-125", "18-member", "12-month"
    if (!dollar && !suffix && /^\d{4}$/.test(digits) && value >= 1900 && value <= 2100) continue; // a year
    const s = suffix.trim();
    const kind: Metric["kind"] = s === "%" ? "percent" : dollar ? "money" : "count";
    if (kind === "count" && value < 5) continue;
    const scaled = s.startsWith("M") ? value * 1_000_000 : s.startsWith("K") ? value * 1_000 : value;
    found.push({ value: scaled, display: `${dollar ?? ""}${digits}${s.replace(/^\s/, "")}`, kind, label: clauseAround(text, index, whole.length) });
  }
  // Percentages first, then money, then the biggest counts.
  const rank = { percent: 0, money: 1, count: 2 };
  return found.sort((a, b) => rank[a.kind] - rank[b.kind] || b.value - a.value).slice(0, max);
}

/** A comma list like "Dean's List, Soccer Club, …" reads better as tags. */
export function listItems(text: string): string[] | null {
  const parts = text.split(/,\s*/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 3 || parts.some((p) => p.split(/\s+/).length > 10 || !/^[A-Z]/.test(p))) return null;
  return parts.map((p) => p.replace(/^and\s+/i, ""));
}

/** The calendar date a stop "starts" on. A bare year lands on the first of September. */
export function stopDate(value: string): Date {
  const [y, m] = value.split("-").map(Number);
  return new Date(y, m ? m - 1 : 8, 1);
}

/** What the console shows for a stop's date: "Sep 2012" or "2012". */
export const stopDateLabel = (entry: Pick<Entry, "start">) => formatYearMonth(entry.start);

/** The date shown by the time-warp counter at progress t (0..1), easing in and out. */
export function rollDate(from: Date, to: Date, t: number): Date {
  const p = Math.min(1, Math.max(0, t));
  const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  return new Date(from.getTime() + (to.getTime() - from.getTime()) * eased);
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
/** "SEP 01 2012", for the warp counter. */
export const counterText = (d: Date) => `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2, "0")} ${d.getFullYear()}`;

/** What Robot Bobby has picked up so far: one upgrade per stop reached, and a tool on his belt for each kind of work. */
export type Upgrades = { level: number; tools: Vignette[] };

/** The upgrade unlocked at each stop number (1 = first stop). Strength first, then sleekness. */
export const UPGRADE_NAMES = [
  "",
  "a tool belt",
  "shoulder plating",
  "power arms",
  "a data visor",
  "a jetpack",
  "a chest display",
  "a chrome finish",
  "a golden antenna",
  "a hologram aura",
] as const;

export const upgradeName = (level: number) => UPGRADE_NAMES[Math.min(level, UPGRADE_NAMES.length - 1)];

/** Robot Bobby after reaching stop `index` (0-based; -1 before the first stop). */
export function upgradesAt(stops: readonly Entry[], index: number): Upgrades {
  const tools: Vignette[] = [];
  for (const entry of stops.slice(0, index + 1)) {
    const poses = entry.bullets.map((b) => vignetteFor(b, entry)).filter((p) => p !== "wave");
    const pose = poses[0] ?? (entry.kind === "education" ? "study" : undefined);
    if (pose && !tools.includes(pose)) tools.push(pose);
  }
  return { level: Math.max(0, index + 1), tools };
}

/** Every skill a stop lists (its bullets', then any voyage-only ones), in order, without repeats. */
export function stopSkills(entry: Pick<Entry, "bullets" | "voyage">): string[] {
  return [...new Set([...entry.bullets.flatMap((b) => b.skills ?? []), ...(entry.voyage?.skills ?? [])])];
}

/** The skills first gained at stop `index`: its own, minus any an earlier stop (oldest first) already listed. */
export function newSkillsAt(stops: readonly Entry[], index: number): string[] {
  const seen = new Set(stops.slice(0, Math.max(0, index)).flatMap(stopSkills).map((s) => s.toLowerCase()));
  return stopSkills(stops[index]).filter((s) => !seen.has(s.toLowerCase()));
}
