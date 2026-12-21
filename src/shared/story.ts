import type { Bullet, Entry, SparStory } from "./schema/index.ts";
import { formatRange } from "./dates.ts";

export type ResolvedStory = SparStory & {
  /** True when built from the bullet alone (no AI-written story saved yet). */
  draft: boolean;
};

/** Words that usually introduce the outcome part of a resume bullet. */
const RESULT_SPLIT =
  /^(.*?)(?:,\s*|\s+[—–-]\s+|\s+)((?:resulting in|leading to|which|increasing|reducing|saving|growing|cutting|improving|raising|lifting|boosting)\b.*)$/i;

function sentence(text: string): string {
  const t = text.trim();
  if (!t) return t;
  const capped = t[0].toUpperCase() + t.slice(1);
  return /[.!?]$/.test(capped) ? capped : `${capped}.`;
}

/**
 * The story to show for a bullet: the saved SPAR story if there is one, otherwise a
 * plain draft built from the entry and bullet text. Empty parts are left blank so the
 * UI can hide them rather than invent anything.
 */
export function storyFor(entry: Entry, bullet: Bullet): ResolvedStory {
  if (bullet.story) return { ...bullet.story, draft: false };

  const context = sentence(
    `${entry.title} at ${entry.org} in ${entry.location.label}, ${formatRange(entry)}`,
  );
  const situation = entry.whyStarted ? `${context} ${sentence(entry.whyStarted)}` : context;

  const match = bullet.text.match(RESULT_SPLIT);
  const action = sentence(match ? match[1] : bullet.text);
  const result = match ? sentence(match[2]) : "";

  return { situation, problem: "", action, result, draft: true };
}

/** Small stable string hash (FNV-1a). Same result in the browser and in Node. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * Fingerprint of everything a bullet's story is written from. When it changes
 * (new notes, an edited bullet, a new article), the saved story is out of date.
 */
export function storyInputsHash(entry: Entry, bullet: Bullet): string {
  return hash(
    JSON.stringify([
      entry.title, entry.org, entry.location.label, entry.start, entry.end ?? null,
      entry.whyStarted ?? "", entry.whyLeft ?? "",
      bullet.text, bullet.notes ?? "",
      entry.media.filter((m) => m.summary).map((m) => m.summary),
    ]),
  );
}

export type StoryState = "missing" | "outdated" | "current" | "hand-written";

export function storyState(entry: Entry, bullet: Bullet): StoryState {
  if (!bullet.story) return "missing";
  if (!bullet.story.generatedFrom) return "hand-written";
  return bullet.story.generatedFrom === storyInputsHash(entry, bullet) ? "current" : "outdated";
}
