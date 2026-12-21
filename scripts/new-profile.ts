/**
 * Creates a new profile from the starter template.
 *   npm run new-profile "Michael Daly"   →   profiles/michael-daly/
 * (The Studio has a button for this too.)
 */
import { createProfile } from "./profiles-fs.ts";

const name = process.argv.slice(2).join(" ").trim();
if (!name) {
  console.error('Usage: npm run new-profile "Full Name"');
  process.exit(1);
}
try {
  const handle = createProfile(name);
  console.log(`Created profiles/${handle}/ — edit it in the Studio (npm run studio) or in profile.json`);
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
