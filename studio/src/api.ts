import type { Profile, Bullet } from "../../src/shared/schema";

export type ProfileSummary = { handle: string; name: string; errors: string[] };
export type Status = { ai: boolean; profiles: ProfileSummary[] };
export type ChatTurn = { role: "user" | "assistant"; content: string };
export type ImportedResume = Pick<Profile, "name" | "headline" | "location" | "tagline" | "summary" | "email" | "links" | "entries" | "skills">;
export type CapturedLink = { url: string; title: string; summary: string; type: "article" | "link"; entryId: string | null };

export class ApiError extends Error {
  constructor(message: string, public errors: string[] = []) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown, raw?: Blob): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: raw ? { "content-type": raw.type || "application/octet-stream" } : body ? { "content-type": "application/json" } : {},
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, data.errors);
  return data as T;
}

const p = (handle: string) => `/api/profiles/${handle}`;

export const api = {
  status: () => call<Status>("GET", "/api/status"),
  create: (name: string) => call<{ handle: string }>("POST", "/api/profiles", { name }),
  load: (handle: string) => call<unknown>("GET", p(handle)),
  save: (handle: string, profile: Profile) => call<{ ok: true }>("PUT", p(handle), profile),
  upload: (handle: string, file: File) =>
    call<{ src: string }>("POST", `${p(handle)}/media?filename=${encodeURIComponent(file.name)}`, undefined, file),
  setup: (handle: string, file: File) =>
    call<{ profile: Profile; written: number; failed: string[] }>("POST", `${p(handle)}/setup?filename=${encodeURIComponent(file.name)}`, undefined, file),
  importResume: (handle: string, file: File) =>
    call<ImportedResume>("POST", `${p(handle)}/import?filename=${encodeURIComponent(file.name)}`, undefined, file),
  captureLink: (handle: string, url: string) => call<CapturedLink>("POST", `${p(handle)}/link`, { url }),
  writeStory: (handle: string, entryId: string, bulletId: string) =>
    call<Profile>("POST", `${p(handle)}/story`, { entryId, bulletId }),
  writeStories: (handle: string, mode: "missing" | "outdated") =>
    call<{ profile: Profile; written: number; failed: string[] }>("POST", `${p(handle)}/stories`, { mode }),
  chat: (handle: string, entryId: string, bulletId: string, turns: ChatTurn[]) =>
    call<{ reply: string }>("POST", `${p(handle)}/chat`, { entryId, bulletId, turns }),
  applyChat: (handle: string, entryId: string, bulletId: string, turns: ChatTurn[]) =>
    call<Profile>("POST", `${p(handle)}/chat/apply`, { entryId, bulletId, turns }),
};

/** URL to show a media item inside the Studio. */
export function studioMediaUrl(handle: string, src: string): string {
  if (/^(https?:)?\/\//.test(src) || src.startsWith("data:")) return src;
  return `${p(handle)}/media/${encodeURIComponent(src.replace(/^media\//, ""))}`;
}

export type { Profile, Bullet };
