import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

/**
 * The storybook's guide agent. It holds the Claude API key (a secret, never in the repo)
 * and answers visitors' questions using only what's in profiles/<handle>/profile.json.
 */
export default defineConfig({
	worker: {
		name: "book-agent",
		compatibilityDate: "2026-12-16",
		entrypoint,
		observability: { enabled: true, logs: { enabled: true } },
		env: {
			ANTHROPIC_API_KEY: bindings.secret(),
			// Sites allowed to call the agent (comma-separated). Add the GitHub Pages address here.
			ALLOWED_ORIGINS: bindings.text("https://rbdaly16.github.io,http://localhost:5173,http://127.0.0.1:5173"),
			// Stop answering for the rest of the month once estimated spend reaches this many US dollars.
			MONTHLY_BUDGET_USD: bindings.text("10"),
			// Questions one visitor (IP address) can ask per day.
			DAILY_QUESTIONS_PER_VISITOR: bindings.text("40"),
			// Running totals for the budget and the per-visitor daily limit.
			USAGE: bindings.kv({ id: "9ac1cbd5b0374319b81c98a941ae7be4" }),
			// Burst limit: at most 6 questions per visitor per minute.
			BURST: bindings.rateLimit({ namespace: "1001", simple: { limit: 6, period: 60 } }),
		},
	},
});
