import type { Entry } from "./schema/index.ts";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2023-04" → "Apr 2023", "2023" → "2023". */
export function formatYearMonth(value: string): string {
  const [y, m] = value.split("-");
  return m ? `${MONTHS[Number(m) - 1]} ${y}` : y;
}

export function formatRange(entry: Pick<Entry, "start" | "end" | "endLabel">, short = false): string {
  const fmt = short ? (v: string) => v.slice(0, 4) : formatYearMonth;
  const end = entry.end ? fmt(entry.end) : "Present";
  const endText = entry.endLabel ? `${entry.endLabel} ${end}` : end;
  if (entry.end && fmt(entry.start) === fmt(entry.end) && !entry.endLabel) return fmt(entry.start);
  return `${fmt(entry.start)} – ${endText}`;
}

/** Sortable key: "2023" sorts as January 2023. */
export function dateKey(value: string): string {
  return value.length === 4 ? `${value}-01` : value;
}

/**
 * Roughly how many years an entry spans: "2012"–"2016" is 4, "2023-04"–"2023-10" is 0.5.
 * No end means it's still going, so it counts up to `now`. Never less than `min`.
 */
export function yearsSpent(entry: Pick<Entry, "start" | "end">, now = new Date(), min = 0.5): number {
  const months = (v: string) => {
    const [y, m] = v.split("-");
    return Number(y) * 12 + (m ? Number(m) - 1 : 0);
  };
  const end = entry.end ? months(entry.end) : now.getUTCFullYear() * 12 + now.getUTCMonth();
  return Math.max(min, (end - months(entry.start)) / 12);
}

/** Entries oldest first (ties broken by end date, then title). */
export function chronological<T extends Pick<Entry, "start" | "end" | "title">>(entries: readonly T[]): T[] {
  return [...entries].sort(
    (a, b) =>
      dateKey(a.start).localeCompare(dateKey(b.start)) ||
      dateKey(a.end ?? "9999").localeCompare(dateKey(b.end ?? "9999")) ||
      a.title.localeCompare(b.title),
  );
}

export type ExperienceGroup = "present" | "ongoing" | "prior";

/**
 * Sorts an entry into Present (a current role), Ongoing (still in progress but not a role,
 * like a degree you're finishing) or Prior (finished). Needs no extra data from the owner.
 */
export function experienceGroup(entry: Pick<Entry, "kind" | "end" | "endLabel">): ExperienceGroup {
  const unfinished = !entry.end || Boolean(entry.endLabel);
  if (!unfinished) return "prior";
  return entry.kind === "education" || entry.kind === "course" || entry.kind === "other" || entry.endLabel ? "ongoing" : "present";
}
