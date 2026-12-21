/**
 * The one-step setup: a resume goes in, a finished profile (with stories) comes out.
 * Used by the Studio's Setup screen and by `npm run setup`.
 */
import type { Profile } from "../../src/shared/schema/profile.ts";
import { storyState } from "../../src/shared/story.ts";
import { importResume, writeStory, type ImportedResume } from "./ai.ts";

/** Labels the setup screen uses for the two links it asks for. */
export const LINK_LABELS = { linkedin: "LinkedIn", github: "GitHub" } as const;

/**
 * Replaces the resume-derived parts of a profile. Keeps the handle, theme, answered
 * questions, and any LinkedIn/GitHub links already entered on the setup screen.
 */
export function applyResume(profile: Profile, resume: ImportedResume): Profile {
  const kept = profile.links.filter((l) => Object.values(LINK_LABELS).includes(l.label as never) && isProfileUrl(l.url));
  const fromResume = resume.links.filter((l) => !kept.some((k) => k.label.toLowerCase() === l.label.toLowerCase()));
  return {
    ...profile,
    name: resume.name || profile.name,
    headline: resume.headline,
    location: resume.location,
    tagline: resume.tagline,
    summary: resume.summary,
    email: resume.email,
    links: [...kept, ...fromResume],
    skills: resume.skills,
    entries: resume.entries,
    resumePdf: undefined,
    resumePreview: undefined,
    // Template answers start with "Placeholder"; real answers are kept.
    philosophy: profile.philosophy.filter((q) => q.answer.trim() && !/^placeholder/i.test(q.answer.trim())),
    // Keep the home page, minus showcase slides whose entry didn't survive the re-import.
    home: profile.home && {
      ...profile.home,
      showcase: profile.home.showcase.filter((s) => !s.entryId || resume.entries.some((e) => e.id === s.entryId)),
    },
  };
}

/** True for a link to a specific page (linkedin.com/in/you), not just a site's home page. */
export function isProfileUrl(url: string): boolean {
  try {
    return new URL(url).pathname.replace(/\/+$/, "").length > 1;
  } catch {
    return false;
  }
}

export type SetupProgress = (message: string) => void;

/** Writes every missing story, saving after each one so progress is never lost. */
export async function writeMissingStories(
  start: Profile,
  save: (p: Profile) => Profile,
  progress: SetupProgress = () => {},
): Promise<{ profile: Profile; written: number; failed: string[] }> {
  let profile = start;
  const todo = profile.entries.flatMap((e) => e.bullets.filter((b) => storyState(e, b) === "missing").map((b) => [e.id, b.id] as const));
  let written = 0;
  const failed: string[] = [];
  for (const [i, [entryId, bulletId]] of todo.entries()) {
    const entry = profile.entries.find((e) => e.id === entryId)!;
    const bullet = entry.bullets.find((b) => b.id === bulletId)!;
    progress(`Writing story ${i + 1} of ${todo.length}: ${bullet.text.slice(0, 60)}…`);
    try {
      const story = await writeStory(profile, entry, bullet);
      profile = save({
        ...profile,
        entries: profile.entries.map((e) =>
          e.id === entryId ? { ...e, bullets: e.bullets.map((b) => (b.id === bulletId ? { ...b, story } : b)) } : e,
        ),
      });
      written++;
    } catch (e) {
      failed.push(`${bullet.text.slice(0, 40)}…: ${(e as Error).message}`);
    }
  }
  return { profile, written, failed };
}

/** Resume file → profile saved → stories written. */
export async function setupFromResume(
  profile: Profile,
  filename: string,
  data: Buffer,
  save: (p: Profile) => Profile,
  progress: SetupProgress = () => {},
) {
  progress("Reading your resume…");
  const resume = await importResume(filename, data);
  const imported = save(applyResume(profile, resume));
  return writeMissingStories(imported, save, progress);
}
