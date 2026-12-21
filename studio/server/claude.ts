/**
 * Every Claude call the Studio makes goes through here: the model, settings and
 * error handling live in one place. Runs only on the owner's machine.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { z } from "zod";

export const MODEL = "claude-opus-5-5";

/**
 * If Claude declines a request, the API retries it on a suitable fallback model
 * inside the same call ("default" picks the model by the kind of decline).
 */
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

/**
 * Whether credentials look available: an API key or token in the environment
 * (or .env), or a saved `ant auth login` profile.
 */
export function aiConfigured(): boolean {
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN) return true;
  // A saved sign-in from `ant auth login` (only its existence is checked, never its contents).
  const configDir = process.env.ANTHROPIC_CONFIG_DIR ?? join(homedir(), ".config", "anthropic");
  const profile = process.env.ANTHROPIC_PROFILE ?? "default";
  return existsSync(join(configDir, "credentials", `${profile}.json`));
}

export class AiError extends Error {}

function explain(error: unknown): never {
  if (error instanceof AiError) throw error;
  if (error instanceof Anthropic.AuthenticationError)
    throw new AiError("Claude rejected the credentials. Check ANTHROPIC_API_KEY in .env, or run `ant auth login`.");
  if (error instanceof Anthropic.RateLimitError) throw new AiError("Claude is rate-limiting requests. Wait a minute and try again.");
  if (error instanceof Anthropic.BadRequestError) throw new AiError(`Claude couldn't process this request: ${error.message}`);
  if (error instanceof Anthropic.APIError) throw new AiError(`Claude API error ${error.status ?? ""}: ${error.message}`);
  if (error instanceof Error && /credentials|api key|apiKey|authToken/i.test(error.message))
    throw new AiError("No Claude credentials found. Add ANTHROPIC_API_KEY to .env, or run `ant auth login`.");
  throw error;
}

type Content = Anthropic.Beta.BetaContentBlockParam[] | string;
type Effort = "low" | "medium" | "high";

/** One request whose answer must match a zod schema. */
export async function structured<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  content: Content;
  effort?: Effort;
}): Promise<z.infer<S>> {
  try {
    const response = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      ...FALLBACK,
      output_config: { effort: opts.effort ?? "medium", format: betaZodOutputFormat(opts.schema) },
      system: opts.system,
      messages: [{ role: "user", content: opts.content }],
    });
    if (response.stop_reason === "refusal") throw new AiError("Claude declined this request.");
    if (response.stop_reason === "max_tokens") throw new AiError("Claude's answer was too long and got cut off. Try a smaller input.");
    if (!response.parsed_output) throw new AiError("Claude's answer didn't match the expected format. Try again.");
    return response.parsed_output as z.infer<S>;
  } catch (e) {
    explain(e);
  }
}

/** A plain conversational reply. */
export async function reply(opts: {
  system: string;
  messages: Anthropic.Beta.BetaMessageParam[];
  effort?: Effort;
}): Promise<string> {
  try {
    const response = await getClient().beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      ...FALLBACK,
      output_config: { effort: opts.effort ?? "low" },
      system: opts.system,
      messages: opts.messages,
    });
    if (response.stop_reason === "refusal") throw new AiError("Claude declined this request.");
    return response.content
      .flatMap((b) => (b.type === "text" ? [b.text] : []))
      .join("\n")
      .trim();
  } catch (e) {
    explain(e);
  }
}
