/** Talks to the guide agent (the Cloudflare Worker in /agent). */

export type ChatTurn = { role: "user" | "assistant"; content: string };

/** The agent's address, set at build time. Empty means the "Ask" button is hidden. */
export const AGENT_URL = (import.meta.env.VITE_AGENT_URL as string | undefined)?.replace(/\/$/, "") ?? "";

const MAX_TURNS = 12;

export class GuideError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export async function askGuide(opts: { handle: string; guide: string; stopId: string; turns: ChatTurn[] }): Promise<string> {
  // Send only the recent conversation, starting on a visitor question.
  let turns = opts.turns.slice(-MAX_TURNS);
  if (turns[0]?.role === "assistant") turns = turns.slice(1);
  let res: Response;
  try {
    res = await fetch(`${AGENT_URL}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ handle: opts.handle, guide: opts.guide, stopId: opts.stopId, messages: turns }),
    });
  } catch {
    throw new GuideError("offline");
  }
  const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
  if (!res.ok || !data.reply) throw new GuideError(data.error ?? "unavailable");
  return data.reply;
}

export type Found = { reply: string; matches: { id: string; why: string }[] };

/** "Does he have experience with X?" → a short answer and the best-fitting chapters, best first. */
export async function findExperience(opts: { handle: string; guide: string; topic: string }): Promise<Found> {
  let res: Response;
  try {
    res = await fetch(`${AGENT_URL}/find`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts),
    });
  } catch {
    throw new GuideError("offline");
  }
  const data = (await res.json().catch(() => ({}))) as Partial<Found> & { error?: string };
  if (!res.ok || typeof data.reply !== "string") throw new GuideError(data.error ?? "unavailable");
  return { reply: data.reply, matches: Array.isArray(data.matches) ? data.matches : [] };
}
