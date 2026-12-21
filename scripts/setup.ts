/**
 * Builds a profile from a resume in one step: imports it, then writes every story.
 *   npm run setup -- bobby-daly ~/Desktop/resume.pdf
 */
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { checkAllProfiles, writeProfile } from "./profiles-fs.ts";
import { aiConfigured } from "../studio/server/claude.ts";
import { setupFromResume } from "../studio/server/setup.ts";

if (existsSync(".env")) process.loadEnvFile(".env");

const [handle, file] = process.argv.slice(2);
const check = checkAllProfiles().find((c) => c.handle === handle);
if (!check?.profile || !file || !existsSync(file)) {
  console.error("Usage: npm run setup -- <handle> <resume.pdf|.docx|.txt>   (the profile must exist: npm run new-profile)");
  process.exit(1);
}
if (!aiConfigured()) {
  console.error("No Claude credentials. Put ANTHROPIC_API_KEY in .env, or run `ant auth login`.");
  process.exit(1);
}

const save = (p: Parameters<typeof writeProfile>[1]) => {
  const r = writeProfile(handle, p);
  if (!r.ok) throw new Error(`Profile invalid:\n${r.errors.join("\n")}`);
  return r.profile;
};

const result = await setupFromResume(check.profile, basename(file), readFileSync(file), save, (m) => console.log(m));
console.log(`\nDone: ${result.profile.entries.length} entries, ${result.written} stories written.`);
if (result.failed.length) console.log(`Failed:\n  ${result.failed.join("\n  ")}`);
