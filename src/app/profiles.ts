import { parseProfile, type Profile } from "../shared/schema";

/**
 * Profiles live in /profiles/<handle>/profile.json. Each one is its own lazy chunk,
 * so adding people doesn't make anyone's page slower.
 */
const profileLoaders = import.meta.glob<{ default: unknown }>("/profiles/*/profile.json");

/** Local media files (profiles/<handle>/media/, including subfolders), resolved to their built URLs. */
const mediaUrls = import.meta.glob<string>("/profiles/*/media/**/*", {
  query: "?url",
  import: "default",
  eager: true,
});

const handleFromPath = (path: string) => path.split("/")[2];

export function listHandles(): string[] {
  return Object.keys(profileLoaders).map(handleFromPath).sort();
}

export type LoadResult =
  | { status: "ok"; profile: Profile }
  | { status: "not-found" }
  | { status: "invalid"; errors: string[] };

export async function loadProfile(handle: string): Promise<LoadResult> {
  const loader = profileLoaders[`/profiles/${handle}/profile.json`];
  if (!loader) return { status: "not-found" };
  const parsed = parseProfile((await loader()).default);
  return parsed.ok ? { status: "ok", profile: parsed.profile } : { status: "invalid", errors: parsed.errors };
}

/** Turns a media `src` into a usable URL: full URLs pass through, local paths are looked up. */
export function resolveMediaUrl(handle: string, src: string): string {
  if (/^(https?:)?\/\//.test(src) || src.startsWith("data:")) return src;
  return mediaUrls[`/profiles/${handle}/${src.replace(/^\.?\//, "")}`] ?? src;
}
