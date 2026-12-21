/**
 * The storybook's guide agent.
 *
 * POST /ask   { handle, guide, stopId, messages: [{ role, content }] }  →  { reply }
 * POST /find  { handle, guide, topic }  →  { reply, matches: [{ id, why }] }
 *             "Does he have experience with X?": the best-fitting chapters, best first.
 *
 * Guardrails, in the order they run:
 *   1. Only the site's own pages may call it (CORS allow-list).
 *   2. Questions are short and the conversation is capped.
 *   3. Each visitor gets a burst limit (6 a minute) and a daily limit.
 *   4. Once this month's estimated spend reaches the budget, it stops answering.
 *   5. The prompt only allows answers from the profile.
 */
import Anthropic from "@anthropic-ai/sdk";
import { FIND_SCHEMA, MAX_FIND_MATCHES, agentRules, findPrompt, personaPrompt, profileKnowledge, stopNote } from "../../src/shared/agentPrompt.ts";
import { displayName } from "../../src/shared/names.ts";
import { chronological } from "../../src/shared/dates.ts";
import { parseProfile, type Profile } from "../../src/shared/schema/index.ts";

interface Env {
	ANTHROPIC_API_KEY: string;
	ALLOWED_ORIGINS: string;
	MONTHLY_BUDGET_USD: string;
	DAILY_QUESTIONS_PER_VISITOR: string;
	USAGE: KVNamespace;
	BURST: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

const MODEL = "claude-opus-5-5";
// Claude Opus 5.5 prices, US dollars per million tokens. Used only to estimate spend for the budget.
const PRICE = { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 };
const MAX_TURNS = 12;
const MAX_QUESTION_CHARS = 600;
const MAX_ANSWER_CHARS = 2000;
const MAX_TOPIC_CHARS = 200;

/* ── Profiles are bundled into the Worker at build time ── */
const files = import.meta.glob<{ default: unknown }>("../../profiles/*/profile.json", { eager: true });
const profiles = new Map<string, Profile>();
for (const [path, mod] of Object.entries(files)) {
	const parsed = parseProfile(mod.default);
	if (parsed.ok) profiles.set(path.split("/").at(-2)!, parsed.profile);
}
const knowledgeCache = new Map<string, { rules: string; knowledge: string }>();
function promptParts(handle: string, profile: Profile) {
	let parts = knowledgeCache.get(handle);
	if (!parts) knowledgeCache.set(handle, (parts = { rules: agentRules(profile), knowledge: profileKnowledge(profile) }));
	return parts;
}

/* ── Helpers ── */
function corsHeaders(origin: string | null, env: Env): Record<string, string> {
	const allowed = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim());
	if (!origin || !allowed.includes(origin)) return {};
	return {
		"Access-Control-Allow-Origin": origin,
		"Access-Control-Allow-Methods": "POST, OPTIONS",
		"Access-Control-Allow-Headers": "Content-Type",
		"Access-Control-Max-Age": "86400",
		Vary: "Origin",
	};
}

const json = (body: unknown, status: number, headers: Record<string, string>) =>
	new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });

/** Visitors are counted by a hash of their IP address; the address itself is never stored. */
async function visitorKey(request: Request): Promise<string> {
	const ip = request.headers.get("CF-Connecting-IP") ?? "local";
	const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`book-agent:${ip}`));
	return [...new Uint8Array(digest).slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

type Turn = { role: "user" | "assistant"; content: string };
function readTurns(raw: unknown): Turn[] | null {
	if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_TURNS) return null;
	const turns: Turn[] = [];
	for (const [i, t] of raw.entries()) {
		if (!t || typeof t !== "object") return null;
		const { role, content } = t as Record<string, unknown>;
		const expected = i % 2 === 0 ? "user" : "assistant";
		if (role !== expected || typeof content !== "string" || !content.trim()) return null;
		if (content.length > (role === "user" ? MAX_QUESTION_CHARS : MAX_ANSWER_CHARS)) return null;
		turns.push({ role: expected, content: content.trim() });
	}
	return turns.at(-1)!.role === "user" ? turns : null;
}

function costOf(usage: Anthropic.Beta.BetaUsage): number {
	const m = 1_000_000;
	return (
		(usage.input_tokens * PRICE.input +
			(usage.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite +
			(usage.cache_read_input_tokens ?? 0) * PRICE.cacheRead +
			usage.output_tokens * PRICE.output) /
		m
	);
}

/* ── The Worker ── */
type Allowed = { visitor: string; dayKey: string; askedToday: number; monthKey: string; spent: number };

/** Burst, daily and monthly limits. Returns the error response, or the counters to update. */
async function checkLimits(request: Request, env: Env, cors: Record<string, string>): Promise<Response | Allowed> {
	const visitor = await visitorKey(request);
	const burst = await env.BURST.limit({ key: visitor });
	if (!burst.success) return json({ error: "slow_down" }, 429, cors);
	const day = new Date().toISOString().slice(0, 10);
	const dayKey = `q:${day}:${visitor}`;
	const askedToday = Number((await env.USAGE.get(dayKey)) ?? 0);
	if (askedToday >= Number(env.DAILY_QUESTIONS_PER_VISITOR)) return json({ error: "daily_limit" }, 429, cors);
	const monthKey = `spend:${day.slice(0, 7)}`;
	const spent = Number((await env.USAGE.get(monthKey)) ?? 0);
	if (spent >= Number(env.MONTHLY_BUDGET_USD)) return json({ error: "resting" }, 503, cors);
	return { visitor, dayKey, askedToday, monthKey, spent };
}

/** One call to Claude with the cached rules + profile, then the guide's persona. Records the spend. */
async function callClaude(
	env: Env,
	ctx: ExecutionContext,
	allowed: Allowed,
	handle: string,
	profile: Profile,
	guide: string | undefined,
	messages: Anthropic.Beta.BetaMessageParam[],
	format?: Anthropic.Beta.BetaJSONOutputFormat,
): Promise<Anthropic.Beta.BetaMessage> {
	const { rules, knowledge } = promptParts(handle, profile);
	const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
	const response = await client.beta.messages.create({
		model: MODEL,
		max_tokens: 2000,
		// If Claude declines, the API retries on a suitable fallback model inside the same call.
		betas: ["server-side-fallback-2026-07-01"],
		fallbacks: "default",
		output_config: { effort: "low", ...(format ? { format } : {}) },
		system: [
			// Rules + profile are identical for every visitor and every guide, so they're cached.
			{ type: "text", text: `${rules}\n\n<knowledge>\n${knowledge}</knowledge>`, cache_control: { type: "ephemeral", ttl: "1h" } },
			{ type: "text", text: personaPrompt(guide, displayName(profile).split(" ")[0]) },
		],
		messages,
	});
	const cost = costOf(response.usage);
	ctx.waitUntil(
		Promise.all([
			env.USAGE.put(allowed.monthKey, String(allowed.spent + cost), { expirationTtl: 60 * 60 * 24 * 62 }),
			env.USAGE.put(allowed.dayKey, String(allowed.askedToday + 1), { expirationTtl: 60 * 60 * 48 }),
		]),
	);
	console.log(
		JSON.stringify({
			event: format ? "found" : "answered",
			handle,
			cost: Number(cost.toFixed(5)),
			cached: response.usage.cache_read_input_tokens ?? 0,
			stop: response.stop_reason,
		}),
	);
	return response;
}

const textOf = (response: Anthropic.Beta.BetaMessage) =>
	response.content
		.flatMap((b) => (b.type === "text" ? [b.text] : []))
		.join("\n")
		.trim();

export default {
	async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
		const cors = corsHeaders(request.headers.get("Origin"), env);
		const url = new URL(request.url);

		if (request.method === "OPTIONS") return new Response(null, { status: cors["Access-Control-Allow-Origin"] ? 204 : 403, headers: cors });
		if (url.pathname === "/health") return json({ ok: true }, 200, cors);
		if ((url.pathname !== "/ask" && url.pathname !== "/find") || request.method !== "POST") return json({ error: "not_found" }, 404, cors);
		if (!cors["Access-Control-Allow-Origin"]) return json({ error: "origin_not_allowed" }, 403, {});

		let body: Record<string, unknown>;
		try {
			body = (await request.json()) as Record<string, unknown>;
		} catch {
			return json({ error: "bad_request" }, 400, cors);
		}
		const handle = typeof body.handle === "string" ? body.handle : "";
		const profile = profiles.get(handle);
		const guide = typeof body.guide === "string" ? body.guide : undefined;
		if (!profile) return json({ error: "bad_request" }, 400, cors);

		/* ── "Does he have experience with X?" ── */
		if (url.pathname === "/find") {
			const topic = typeof body.topic === "string" ? body.topic.trim() : "";
			if (!topic || topic.length > MAX_TOPIC_CHARS) return json({ error: "bad_request" }, 400, cors);
			const allowed = await checkLimits(request, env, cors);
			if (allowed instanceof Response) return allowed;
			let response: Anthropic.Beta.BetaMessage;
			try {
				response = await callClaude(env, ctx, allowed, handle, profile, guide, [{ role: "user", content: findPrompt(profile, topic) }], {
					type: "json_schema",
					schema: FIND_SCHEMA as unknown as Record<string, unknown>,
				});
			} catch (error) {
				console.error("Claude request failed", error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
				return json({ error: "unavailable" }, 502, cors);
			}
			if (response.stop_reason === "refusal") return json({ reply: "That's not something I can help with, but ask me about any part of the journey!", matches: [] }, 200, cors);
			try {
				const found = JSON.parse(textOf(response)) as { reply: string; matches: { stop: number; why: string }[] };
				// Stops are numbered in time order, as in the knowledge; send back chapter ids.
				const ordered = chronological(profile.entries);
				const seen = new Set<string>();
				const matches = found.matches
					.map((m) => ({ entry: ordered[m.stop - 1], why: m.why }))
					.filter((m) => m.entry && !seen.has(m.entry.id) && seen.add(m.entry.id))
					.slice(0, MAX_FIND_MATCHES)
					.map((m) => ({ id: m.entry.id, why: m.why }));
				return json({ reply: found.reply, matches }, 200, cors);
			} catch {
				return json({ error: "unavailable" }, 502, cors);
			}
		}

		/* ── A question in the chat ── */
		const turns = readTurns(body.messages);
		if (!turns) return json({ error: "bad_request" }, 400, cors);
		const allowed = await checkLimits(request, env, cors);
		if (allowed instanceof Response) return allowed;
		const stopId = typeof body.stopId === "string" ? body.stopId : undefined;
		const messages: Anthropic.Beta.BetaMessageParam[] = turns.map((t, i) => ({
			role: t.role,
			content: i === turns.length - 1 ? `${stopNote(profile, stopId)}${t.content}` : t.content,
		}));
		let response: Anthropic.Beta.BetaMessage;
		try {
			response = await callClaude(env, ctx, allowed, handle, profile, guide, messages);
		} catch (error) {
			console.error("Claude request failed", error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error);
			return json({ error: "unavailable" }, 502, cors);
		}
		if (response.stop_reason === "refusal") return json({ reply: "That's not something I can help with. Want to hear more about this stop instead?" }, 200, cors);
		const reply = textOf(response);
		if (!reply) return json({ error: "unavailable" }, 502, cors);
		return json({ reply }, 200, cors);
	},
} satisfies ExportedHandler<Env>;
