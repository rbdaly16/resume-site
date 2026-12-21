/** "Bobby Daly" → "bobby-daly". Strips accents and anything that isn't a letter or digit. */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Handles that would collide with site routes or files. */
export const RESERVED_HANDLES = new Set(["assets", "profiles", "studio", "api", "404", "index", "about"]);
