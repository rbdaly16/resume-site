import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Plugin, ResolvedConfig } from "vite";
import { checkAllProfiles, type ProfileCheck } from "./profiles-fs.ts";
import { displayName } from "../src/shared/names.ts";

const escapeHtml = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * 1. Validates every profile when the build starts (the build fails on errors; dev only warns).
 * 2. After the build, writes dist/<handle>/index.html for each profile so GitHub Pages
 *    serves /<handle> directly, with the right title, and dist/404.html as the fallback.
 */
export function profilesPlugin(): Plugin {
  let config: ResolvedConfig;
  let checks: ProfileCheck[] = [];

  return {
    name: "profiles",
    configResolved(c) {
      config = c;
    },
    buildStart() {
      checks = checkAllProfiles();
      const bad = checks.filter((c) => c.errors.length);
      if (!bad.length) return;
      const message = bad.map((c) => `profiles/${c.handle}:\n  - ${c.errors.join("\n  - ")}`).join("\n");
      if (config.command === "build") this.error(`Invalid profiles\n${message}`);
      else this.warn(`Invalid profiles\n${message}`);
    },
    writeBundle() {
      const outDir = config.build.outDir;
      const shell = readFileSync(join(outDir, "index.html"), "utf8");
      writeFileSync(join(outDir, "404.html"), shell);
      for (const { handle, profile } of checks) {
        if (!profile) continue;
        const name = displayName(profile);
        const title = escapeHtml(profile.headline ? `${name} — ${profile.headline}` : name);
        const description = escapeHtml(profile.home?.intro ?? profile.tagline ?? profile.headline ?? `${name}'s site`);
        const html = shell
          .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
          .replace(/<meta name="description" content=".*?">/, `<meta name="description" content="${description}">`)
          .replace("</head>", `  <meta property="og:title" content="${title}">\n  <meta property="og:description" content="${description}">\n</head>`);
        mkdirSync(join(outDir, handle), { recursive: true });
        writeFileSync(join(outDir, handle, "index.html"), html);
      }
    },
  };
}
