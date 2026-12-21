import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseProfile, type Profile } from "../src/shared/schema/profile.ts";
import { RESERVED_HANDLES, slugify } from "../src/shared/slug.ts";

export const PROFILES_DIR = join(import.meta.dirname, "..", "profiles");

export type ProfileCheck = { handle: string; profile?: Profile; errors: string[] };

/** Reads and validates every profiles/<handle>/profile.json on disk. */
export function checkAllProfiles(dir = PROFILES_DIR): ProfileCheck[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith(".") && !d.name.startsWith("_"))
    .map((d) => checkProfile(join(dir, d.name), d.name));
}

export function checkProfile(folder: string, handle: string): ProfileCheck {
  const file = join(folder, "profile.json");
  if (!existsSync(file)) return { handle, errors: ["missing profile.json"] };

  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    return { handle, errors: [`profile.json is not valid JSON: ${(e as Error).message}`] };
  }

  const parsed = parseProfile(raw);
  if (!parsed.ok) return { handle, errors: parsed.errors };
  const profile = parsed.profile;
  const errors: string[] = [];

  if (profile.handle !== handle) errors.push(`handle "${profile.handle}" must match its folder name "${handle}"`);
  if (RESERVED_HANDLES.has(handle)) errors.push(`"${handle}" is reserved; pick another folder name`);

  const localFiles = [
    ...profile.entries.flatMap((e) => e.media.map((m) => m.src)),
    ...(profile.home?.showcase ?? []).flatMap((item) => (item.image ? [item.image] : [])),
    ...(profile.home?.portrait ? [profile.home.portrait] : []),
    ...(profile.book?.photo ? [profile.book.photo] : []),
    ...profile.entries.flatMap((e) => (e.logo ? [e.logo] : [])),
    ...(profile.resumePdf ? [profile.resumePdf] : []),
    ...(profile.resumePreview ? [profile.resumePreview] : []),
  ].filter((src) => !/^(https?:)?\/\//.test(src) && !src.startsWith("data:"));
  for (const src of localFiles) {
    if (!existsSync(join(folder, src))) errors.push(`media file not found: ${src}`);
  }

  return { handle, profile, errors };
}

/** Placeholder profile every new person starts from (kept outside profiles/ so it's never published). */
export const TEMPLATE_DIR = join(import.meta.dirname, "..", "templates", "starter-profile");

const folderOf = (handle: string) => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(handle)) throw new Error(`Invalid handle "${handle}"`);
  return join(PROFILES_DIR, handle);
};

export function readProfileRaw(handle: string): unknown {
  return JSON.parse(readFileSync(join(folderOf(handle), "profile.json"), "utf8"));
}

/** Validates, then writes profile.json. Returns the errors instead of writing if invalid. */
export function writeProfile(handle: string, raw: unknown): { ok: true; profile: Profile } | { ok: false; errors: string[] } {
  const parsed = parseProfile(raw);
  if (!parsed.ok) return parsed;
  if (parsed.profile.handle !== handle) return { ok: false, errors: ["handle can't be changed here"] };
  writeFileSync(join(folderOf(handle), "profile.json"), JSON.stringify(raw, null, 2) + "\n");
  return parsed;
}

/** Copies the starter profile to profiles/<slug-of-name>/ with the new name. */
export function createProfile(name: string): string {
  const handle = slugify(name);
  if (!handle || RESERVED_HANDLES.has(handle)) throw new Error(`"${handle}" can't be used as a handle.`);
  const target = folderOf(handle);
  if (existsSync(target)) throw new Error(`profiles/${handle} already exists.`);
  cpSync(TEMPLATE_DIR, target, { recursive: true });
  const file = join(target, "profile.json");
  const profile = JSON.parse(readFileSync(file, "utf8"));
  profile.handle = handle;
  profile.name = name;
  writeFileSync(file, JSON.stringify(profile, null, 2) + "\n");
  return handle;
}

/** Saves an uploaded file into profiles/<handle>/media/ and returns its profile-relative path. */
export function saveMedia(handle: string, filename: string, data: Buffer): string {
  const dot = filename.lastIndexOf(".");
  const ext = dot > 0 ? filename.slice(dot).toLowerCase().replace(/[^.a-z0-9]/g, "") : "";
  const base = slugify(dot > 0 ? filename.slice(0, dot) : filename) || "file";
  const dir = join(folderOf(handle), "media");
  mkdirSync(dir, { recursive: true });
  let name = `${base}${ext}`;
  for (let i = 2; existsSync(join(dir, name)); i++) name = `${base}-${i}${ext}`;
  writeFileSync(join(dir, name), data);
  return `media/${name}`;
}

/** Absolute path of a media file, refusing anything outside the profile's media folder. */
export function mediaPath(handle: string, file: string): string | null {
  if (!/^[\w.-]+$/.test(file) || file.startsWith(".")) return null;
  const path = join(folderOf(handle), "media", file);
  return existsSync(path) ? path : null;
}
