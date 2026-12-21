/** The Studio's AI features. Each takes plain data and returns plain data; api.ts wires them to HTTP. */
import mammoth from "mammoth";
import { z } from "zod";
import type Anthropic from "@anthropic-ai/sdk";
import { ENTRY_KIND_IDS } from "../../src/shared/entryKinds.ts";
import type { Entry, Bullet, Profile, SparStory } from "../../src/shared/schema/profile.ts";
import { slugify } from "../../src/shared/slug.ts";
import { formatRange } from "../../src/shared/dates.ts";
import { storyInputsHash } from "../../src/shared/story.ts";
import { AiError, reply, structured } from "./claude.ts";
import * as prompts from "./prompts.ts";

/* ---------- Resume import ---------- */

const ResumeDraft = z.object({
  name: z.string(),
  headline: z.string(),
  location: z.string(),
  tagline: z.string(),
  summary: z.string(),
  email: z.string(),
  links: z.array(z.object({ label: z.string(), url: z.string() })),
  entries: z.array(
    z.object({
      kind: z.enum(ENTRY_KIND_IDS),
      title: z.string(),
      org: z.string(),
      locationLabel: z.string(),
      lat: z.number(),
      lng: z.number(),
      start: z.string(),
      end: z.string().nullable(),
      endLabel: z.string().nullable(),
      summary: z.string().nullable(),
      bullets: z.array(z.string()),
    }),
  ),
  skills: z.array(z.object({ label: z.string(), items: z.array(z.string()) })),
});

export type ImportedResume = Pick<Profile, "name" | "headline" | "location" | "tagline" | "summary" | "email" | "links" | "entries" | "skills">;

const MONTH = /^\d{4}(-(0[1-9]|1[0-2]))?$/;
const fixDate = (d: string | null) => {
  if (!d) return null;
  const m = d.trim().match(/^(\d{4})(?:[-/](\d{1,2}))?/);
  if (!m) return null;
  const value = m[2] ? `${m[1]}-${m[2].padStart(2, "0")}` : m[1];
  return MONTH.test(value) ? value : m[1];
};

/**
 * A start year for an entry whose resume gives only an end date: the end year minus a
 * typical length (2 years for graduate degrees, 4 for bachelor's, 1 otherwise).
 */
export function estimateStart(kind: string, title: string, end: string | null): string {
  const endYear = end ? Number(end.slice(0, 4)) : new Date().getFullYear();
  const years =
    kind !== "education" ? 1
    : /master|mba|m\.?s\b|m\.?a\b|ph\.?d|doctor|j\.?d\b|graduate/i.test(title) ? 2
    : /bachelor|b\.?a\b|b\.?s\b|undergrad/i.test(title) ? 4
    : 1;
  return String(endYear - years);
}

export async function importResume(filename: string, data: Buffer): Promise<ImportedResume> {
  const lower = filename.toLowerCase();
  let content: Anthropic.Beta.BetaContentBlockParam[];
  if (lower.endsWith(".pdf")) {
    content = [
      { type: "document", source: { type: "base64", media_type: "application/pdf", data: data.toString("base64") } },
      { type: "text", text: "Here is my resume. Extract it." },
    ];
  } else if (lower.endsWith(".docx")) {
    const { value } = await mammoth.extractRawText({ buffer: data });
    content = [{ type: "text", text: `Here is my resume. Extract it.\n\n<resume>\n${value}\n</resume>` }];
  } else if (/\.(txt|md)$/.test(lower)) {
    content = [{ type: "text", text: `Here is my resume. Extract it.\n\n<resume>\n${data.toString("utf8")}\n</resume>` }];
  } else {
    throw new AiError("Upload a PDF, Word (.docx) or text file.");
  }

  const draft = await structured({ schema: ResumeDraft, system: prompts.IMPORT_RESUME, content, effort: "medium" });

  const usedIds = new Set<string>();
  const uniqueId = (base: string) => {
    let id = base || "entry";
    for (let i = 2; usedIds.has(id); i++) id = `${base}-${i}`;
    usedIds.add(id);
    return id;
  };

  const entries: Entry[] = draft.entries.map((e) => {
    const id = uniqueId(slugify(`${e.org} ${e.title}`).slice(0, 48));
    return {
      id,
      kind: e.kind,
      title: e.title || "Untitled",
      org: e.org || "Unknown",
      location: {
        label: e.locationLabel || "Unknown",
        lat: Math.max(-90, Math.min(90, e.lat)),
        lng: Math.max(-180, Math.min(180, e.lng)),
      },
      start: fixDate(e.start) ?? estimateStart(e.kind, e.title, fixDate(e.end)),
      end: fixDate(e.end),
      ...(e.endLabel ? { endLabel: e.endLabel } : {}),
      ...(e.summary ? { summary: e.summary } : {}),
      bullets: e.bullets.filter(Boolean).map((text, i) => ({ id: `${id}-b${i + 1}`, text })),
      media: [],
    };
  });

  return {
    name: draft.name,
    headline: draft.headline,
    location: draft.location || undefined,
    tagline: draft.tagline || undefined,
    summary: draft.summary || undefined,
    email: draft.email || undefined,
    links: draft.links.filter((l) => l.url),
    entries,
    skills: draft.skills.filter((s) => s.items.length),
  };
}

/* ---------- Link / article capture ---------- */

const LinkSummary = z.object({
  title: z.string(),
  summary: z.string(),
  type: z.enum(["article", "link"]),
  entryId: z.string().nullable(),
});
export type CapturedLink = z.infer<typeof LinkSummary> & { url: string };

/** Text of a page, without scripts, styles or tags. */
function pageText(html: string): { title: string; text: string } {
  const title =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)?.[1] ??
    html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ??
    "";
  const text = html
    .replace(/<(script|style|noscript|svg|nav|footer)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  return { title: title.trim(), text };
}

const MAX_PAGE_CHARS = 60_000;

export async function captureLink(url: string, profile: Profile): Promise<CapturedLink> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new AiError("That doesn't look like a web address.");
  }
  if (!/^https?:$/.test(parsed.protocol)) throw new AiError("Only http and https links can be added.");

  let res: Response;
  try {
    res = await fetch(parsed, { signal: AbortSignal.timeout(15_000), headers: { "user-agent": "resume-site-studio" } });
  } catch {
    throw new AiError("Couldn't reach that page. Check the address, or add it without a summary.");
  }
  if (!res.ok) throw new AiError(`That page answered with an error (${res.status}). You can still add it without a summary.`);
  const { title, text } = pageText(await res.text());
  const truncated = text.length > MAX_PAGE_CHARS;

  const entries = profile.entries.map((e) => `- ${e.id}: ${e.title} at ${e.org} (${formatRange(e)})`).join("\n");
  const result = await structured({
    schema: LinkSummary,
    system: prompts.CAPTURE_LINK,
    effort: "low",
    content: `My resume entries:\n${entries}\n\nPage: ${url}\nPage title: ${title}\n${truncated ? "(The page is long; this is its first part.)\n" : ""}<page>\n${text.slice(0, MAX_PAGE_CHARS)}\n</page>`,
  });
  const entryId = profile.entries.some((e) => e.id === result.entryId) ? result.entryId : null;
  return { ...result, entryId, url };
}

/* ---------- Stories ---------- */

const Spar = z.object({ situation: z.string(), problem: z.string(), action: z.string(), result: z.string() });

function storyMaterial(profile: Profile, entry: Entry, bullet: Bullet): string {
  const articles = entry.media.filter((m) => m.summary).map((m) => `- ${m.caption ?? m.src}: ${m.summary}`);
  const others = entry.bullets.filter((b) => b.id !== bullet.id).map((b) => `- ${b.text}`);
  return [
    `Person: ${profile.name}${profile.headline ? `, ${profile.headline}` : ""}`,
    `Role: ${entry.title} at ${entry.org}, ${entry.location.label}, ${formatRange(entry)}`,
    entry.summary && `About the role: ${entry.summary}`,
    entry.whyStarted && `Why they started: ${entry.whyStarted}`,
    entry.whyLeft && `Why they moved on: ${entry.whyLeft}`,
    others.length && `Other bullets from this role (context only):\n${others.join("\n")}`,
    articles.length && `Linked articles:\n${articles.join("\n")}`,
    bullet.notes && `Extra details the person gave:\n${bullet.notes}`,
    `\nThe bullet to turn into a story:\n"${bullet.text}"`,
  ]
    .filter(Boolean)
    .join("\n");
}

const stamp = (entry: Entry, bullet: Bullet, story: z.infer<typeof Spar>): SparStory => ({
  ...story,
  generatedFrom: storyInputsHash(entry, bullet),
  updatedAt: new Date().toISOString().slice(0, 10),
});

export async function writeStory(profile: Profile, entry: Entry, bullet: Bullet): Promise<SparStory> {
  const story = await structured({ schema: Spar, system: prompts.WRITE_STORY, content: storyMaterial(profile, entry, bullet) });
  return stamp(entry, bullet, story);
}

export type ChatTurn = { role: "user" | "assistant"; content: string };

export async function interviewReply(profile: Profile, entry: Entry, bullet: Bullet, turns: ChatTurn[]): Promise<string> {
  const current = bullet.story
    ? `\n\nThe current story:\nSituation: ${bullet.story.situation}\nProblem: ${bullet.story.problem}\nAction: ${bullet.story.action}\nResult: ${bullet.story.result}`
    : "";
  const opener: ChatTurn = { role: "user", content: `${storyMaterial(profile, entry, bullet)}${current}\n\nPlease interview me to add detail to this story.` };
  return reply({ system: prompts.INTERVIEW, messages: [opener, ...turns] });
}

const Applied = z.object({ notes: z.string(), story: Spar });

/** Turns an interview into saved notes and a rewritten story. Returns the updated bullet. */
export async function applyInterview(profile: Profile, entry: Entry, bullet: Bullet, turns: ChatTurn[]): Promise<Bullet> {
  if (!turns.some((t) => t.role === "user")) throw new AiError("Answer at least one question first.");
  const transcript = turns.map((t) => `${t.role === "user" ? "Me" : "Interviewer"}: ${t.content}`).join("\n\n");
  const result = await structured({
    schema: Applied,
    system: prompts.APPLY_INTERVIEW,
    content: `${storyMaterial(profile, entry, bullet)}\n\n<interview>\n${transcript}\n</interview>`,
  });
  const notes = [bullet.notes, result.notes.trim()].filter(Boolean).join("\n\n");
  const updated: Bullet = { ...bullet, notes };
  return { ...updated, story: stamp(entry, updated, result.story) };
}
