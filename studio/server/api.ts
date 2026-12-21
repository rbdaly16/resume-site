/**
 * The Studio's local API. Mounted on the Studio's dev server only; never built or deployed.
 *
 *   GET  /api/status                        → { ai, profiles }
 *   POST /api/profiles            {name}    → { handle }
 *   GET  /api/profiles/:h                   → raw profile.json
 *   PUT  /api/profiles/:h         profile   → saves if valid, else 422 { errors }
 *   POST /api/profiles/:h/media?filename=   → body is the file; → { src }
 *   GET  /api/profiles/:h/media/:file       → the file
 *   POST /api/profiles/:h/setup?filename=   → body is a resume; imports it, writes stories, saves; → { profile, written, failed }
 *   POST /api/profiles/:h/import?filename=  → body is a resume; → draft (not saved)
 *   POST /api/profiles/:h/link    {url}     → link summary (not saved)
 *   POST /api/profiles/:h/story   {entryId, bulletId}          → saves a new story; → profile
 *   POST /api/profiles/:h/stories {mode: "missing"|"outdated"} → writes several; → { profile, written, failed }
 *   POST /api/profiles/:h/chat    {entryId, bulletId, turns}   → { reply }
 *   POST /api/profiles/:h/chat/apply {entryId, bulletId, turns} → saves notes + story; → profile
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { createReadStream } from "node:fs";
import { extname } from "node:path";
import type { Profile } from "../../src/shared/schema/profile.ts";
import { storyState } from "../../src/shared/story.ts";
import { checkAllProfiles, createProfile, mediaPath, readProfileRaw, saveMedia, writeProfile } from "../../scripts/profiles-fs.ts";
import { aiConfigured, AiError } from "./claude.ts";
import * as ai from "./ai.ts";
import { setupFromResume } from "./setup.ts";

const MAX_UPLOAD = 50 * 1024 * 1024;
const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".webp": "image/webp",
  ".svg": "image/svg+xml", ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime", ".pdf": "application/pdf",
};

class HttpError extends Error {
  constructor(public status: number, message: string, public extra?: object) {
    super(message);
  }
}

async function readBody(req: IncomingMessage, limit = MAX_UPLOAD): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, `File is larger than ${limit / 1024 / 1024} MB.`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const readJson = async <T>(req: IncomingMessage): Promise<T> => {
  try {
    return JSON.parse((await readBody(req, 2 * 1024 * 1024)).toString("utf8"));
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, "Request body isn't valid JSON.");
  }
};

function loadValid(handle: string): Profile {
  const check = checkAllProfiles().find((c) => c.handle === handle);
  if (!check) throw new HttpError(404, `No profile "${handle}".`);
  if (!check.profile) throw new HttpError(422, "Fix this profile's errors first.", { errors: check.errors });
  return check.profile;
}

function save(handle: string, profile: Profile): Profile {
  const result = writeProfile(handle, profile);
  if (!result.ok) throw new HttpError(422, "The profile has errors.", { errors: result.errors });
  return result.profile;
}

function findBullet(profile: Profile, entryId: string, bulletId: string) {
  const entry = profile.entries.find((e) => e.id === entryId);
  const bullet = entry?.bullets.find((b) => b.id === bulletId);
  if (!entry || !bullet) throw new HttpError(404, "That bullet no longer exists. Save and reload.");
  return { entry, bullet };
}

function setBullet(profile: Profile, entryId: string, bullet: Profile["entries"][number]["bullets"][number]): Profile {
  return {
    ...profile,
    entries: profile.entries.map((e) =>
      e.id === entryId ? { ...e, bullets: e.bullets.map((b) => (b.id === bullet.id ? bullet : b)) } : e,
    ),
  };
}

type Ctx = { req: IncomingMessage; url: URL; handle: string };
type Route = { method: string; pattern: RegExp; run: (ctx: Ctx, m: RegExpMatchArray) => Promise<unknown> };

const routes: Route[] = [
  {
    method: "GET",
    pattern: /^\/api\/status$/,
    run: async () => ({
      ai: aiConfigured(),
      profiles: checkAllProfiles().map((c) => ({ handle: c.handle, name: c.profile?.name ?? c.handle, errors: c.errors })),
    }),
  },
  {
    method: "POST",
    pattern: /^\/api\/profiles$/,
    run: async ({ req }) => {
      const { name } = await readJson<{ name?: string }>(req);
      if (!name?.trim()) throw new HttpError(400, "Enter a name.");
      try {
        return { handle: createProfile(name.trim()) };
      } catch (e) {
        throw new HttpError(409, (e as Error).message);
      }
    },
  },
  { method: "GET", pattern: /^\/api\/profiles\/([\w-]+)$/, run: async ({ handle }) => readProfileRaw(handle) },
  {
    method: "PUT",
    pattern: /^\/api\/profiles\/([\w-]+)$/,
    run: async ({ req, handle }) => {
      const result = writeProfile(handle, await readJson(req));
      if (!result.ok) throw new HttpError(422, "Not saved: the profile has errors.", { errors: result.errors });
      return { ok: true };
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/profiles\/([\w-]+)\/media$/,
    run: async ({ req, url, handle }) => {
      const filename = url.searchParams.get("filename");
      if (!filename) throw new HttpError(400, "Missing filename.");
      if (!TYPES[extname(filename).toLowerCase()]) throw new HttpError(415, "Upload an image (jpg, png, gif, webp, svg), a video (mp4, webm, mov) or a PDF.");
      return { src: saveMedia(handle, filename, await readBody(req)) };
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/profiles\/([\w-]+)\/setup$/,
    run: async ({ req, url, handle }) => {
      const file = await readBody(req, 32 * 1024 * 1024);
      return setupFromResume(loadValid(handle), url.searchParams.get("filename") ?? "", file, (p) => save(handle, p));
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/profiles\/([\w-]+)\/import$/,
    run: async ({ req, url }) => ai.importResume(url.searchParams.get("filename") ?? "", await readBody(req, 32 * 1024 * 1024)),
  },
  {
    method: "POST",
    pattern: /^\/api\/profiles\/([\w-]+)\/link$/,
    run: async ({ req, handle }) => ai.captureLink((await readJson<{ url: string }>(req)).url, loadValid(handle)),
  },
  {
    method: "POST",
    pattern: /^\/api\/profiles\/([\w-]+)\/story$/,
    run: async ({ req, handle }) => {
      const { entryId, bulletId } = await readJson<{ entryId: string; bulletId: string }>(req);
      const profile = loadValid(handle);
      const { entry, bullet } = findBullet(profile, entryId, bulletId);
      const story = await ai.writeStory(profile, entry, bullet);
      // Re-read in case the file changed while Claude was writing.
      const latest = loadValid(handle);
      findBullet(latest, entryId, bulletId);
      return save(handle, setBullet(latest, entryId, { ...findBullet(latest, entryId, bulletId).bullet, story }));
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/profiles\/([\w-]+)\/stories$/,
    run: async ({ req, handle }) => {
      const { mode } = await readJson<{ mode: "missing" | "outdated" }>(req);
      let profile = loadValid(handle);
      const todo = profile.entries.flatMap((entry) =>
        entry.bullets
          .filter((b) => {
            const state = storyState(entry, b);
            return state === "missing" || (mode === "outdated" && state === "outdated");
          })
          .map((b) => ({ entryId: entry.id, bulletId: b.id })),
      );
      let written = 0;
      const failed: string[] = [];
      for (const { entryId, bulletId } of todo) {
        try {
          const { entry, bullet } = findBullet(profile, entryId, bulletId);
          const story = await ai.writeStory(profile, entry, bullet);
          profile = save(handle, setBullet(loadValid(handle), entryId, { ...findBullet(loadValid(handle), entryId, bulletId).bullet, story }));
          written++;
        } catch (e) {
          if (e instanceof AiError && /credentials|rejected/.test(e.message)) throw e;
          failed.push(`${bulletId}: ${(e as Error).message}`);
        }
      }
      return { profile, written, failed };
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/profiles\/([\w-]+)\/chat$/,
    run: async ({ req, handle }) => {
      const { entryId, bulletId, turns } = await readJson<{ entryId: string; bulletId: string; turns: ai.ChatTurn[] }>(req);
      const profile = loadValid(handle);
      const { entry, bullet } = findBullet(profile, entryId, bulletId);
      return { reply: await ai.interviewReply(profile, entry, bullet, turns) };
    },
  },
  {
    method: "POST",
    pattern: /^\/api\/profiles\/([\w-]+)\/chat\/apply$/,
    run: async ({ req, handle }) => {
      const { entryId, bulletId, turns } = await readJson<{ entryId: string; bulletId: string; turns: ai.ChatTurn[] }>(req);
      const profile = loadValid(handle);
      const { entry, bullet } = findBullet(profile, entryId, bulletId);
      const updated = await ai.applyInterview(profile, entry, bullet, turns);
      return save(handle, setBullet(loadValid(handle), entryId, updated));
    },
  },
];

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(body));
};

export async function handleApi(req: IncomingMessage, res: ServerResponse, next: () => void) {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (!url.pathname.startsWith("/api/")) return next();

  // Serve media files directly.
  const media = url.pathname.match(/^\/api\/profiles\/([\w-]+)\/media\/([^/]+)$/);
  if (media && req.method === "GET") {
    const path = mediaPath(media[1], decodeURIComponent(media[2]));
    if (!path) return send(res, 404, { error: "Not found" });
    res.setHeader("content-type", TYPES[extname(path).toLowerCase()] ?? "application/octet-stream");
    return void createReadStream(path).pipe(res);
  }

  for (const route of routes) {
    const m = url.pathname.match(route.pattern);
    if (!m || route.method !== req.method) continue;
    try {
      send(res, 200, await route.run({ req, url, handle: m[1] }, m));
    } catch (e) {
      if (e instanceof HttpError) send(res, e.status, { error: e.message, ...e.extra });
      else if (e instanceof AiError) send(res, 502, { error: e.message });
      else {
        console.error(e);
        send(res, 500, { error: (e as Error).message || "Something went wrong." });
      }
    }
    return;
  }
  send(res, 404, { error: "Unknown API route" });
}
