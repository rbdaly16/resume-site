/**
 * Writes SPAR stories with Claude for bullets that don't have one, from the command line.
 *   npm run stories -- bobby-daly              only missing stories
 *   npm run stories -- bobby-daly --outdated   also rewrite stories whose inputs changed
 * (The Studio's Stories tab does the same thing with buttons.)
 */
import { existsSync } from "node:fs";
import { checkAllProfiles, writeProfile } from "./profiles-fs.ts";
import { storyState } from "../src/shared/story.ts";
import { aiConfigured } from "../studio/server/claude.ts";
import { writeStory } from "../studio/server/ai.ts";

if (existsSync(".env")) process.loadEnvFile(".env");

const handle = process.argv[2];
const includeOutdated = process.argv.includes("--outdated");
const check = checkAllProfiles().find((c) => c.handle === handle);
if (!check) {
  console.error(`Usage: npm run stories -- <handle> [--outdated]   (no profile "${handle ?? ""}")`);
  process.exit(1);
}
if (!check.profile) {
  console.error(`profiles/${handle} has errors:\n  - ${check.errors.join("\n  - ")}`);
  process.exit(1);
}
if (!aiConfigured()) {
  console.error("No Claude credentials. Run `ant auth login`, or put ANTHROPIC_API_KEY in .env.");
  process.exit(1);
}

let profile = check.profile;
let written = 0;
for (const entry of profile.entries) {
  for (const bullet of entry.bullets) {
    const state = storyState(entry, bullet);
    if (state !== "missing" && !(includeOutdated && state === "outdated")) continue;
    process.stdout.write(`Writing: ${bullet.text.slice(0, 70)}… `);
    const story = await writeStory(profile, entry, bullet);
    profile = {
      ...profile,
      entries: profile.entries.map((e) =>
        e.id === entry.id ? { ...e, bullets: e.bullets.map((b) => (b.id === bullet.id ? { ...b, story } : b)) } : e,
      ),
    };
    const saved = writeProfile(handle, profile);
    if (!saved.ok) throw new Error(saved.errors.join("\n"));
    written++;
    console.log("done");
  }
}
console.log(written ? `Wrote ${written} stories into profiles/${handle}/profile.json` : "Every story is already up to date.");
