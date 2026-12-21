# Resume Site

A reusable personal site. Each person gets a page at `/<handle>` (e.g. `/bobby-daly`) with two views:

- **Home**: who you are in one line, About, a showcase carousel of projects (each opens its SPAR stories), Present / Ongoing / Prior experience, and Contact with a résumé PDF.
- **World**: pick a monster, float down to a globe, then run the chronological tour or explore at your own pace, with a game-style console and minimap.

It's a static site (React + TypeScript + Vite) and deploys to GitHub Pages. The Resume and Timeline views are switched off (their code is still in `src/views/resume` and `src/views/timeline`; add them back in `src/views/index.ts`).

## Run it locally

```bash
npm install
npm run dev
```

Then open http://localhost:5173/bobby-daly.

Other commands: `npm test` (unit tests), `npm run build` (production build into `dist/`), `npm run preview` (serve the build).

## Edit profiles in the Studio

```bash
npm run studio
```

Then open http://localhost:5174. The Studio runs only on your computer and is never deployed. Changes save straight into `profiles/<handle>/`; commit and push to publish them.

- **Import**: upload a resume (PDF, Word or text). Claude extracts entries, bullets, skills and map locations; you review them before anything is saved.
- **Basics**: name, headline, links, skills, accent color, and the PDF behind "Download PDF".
- **Entries & media**: edit entries and bullets, set each map pin by clicking a map, upload photos and videos, and add links. "Add with summary" has Claude read an article and summarize it for the stories.
- **Questions** (optional): why you started and left each role, plus 2–10 bigger questions about how you think.
- **Stories**: Claude writes a SPAR story per bullet using your bullets, answers, notes and article summaries, and is told not to invent facts. "Add details" opens a short interview, then rewrites the story with what you said and saves your answers as notes. You can also edit any story by hand. Stories whose inputs changed are marked out of date.

The Studio's AI features need Claude credentials: run `ant auth login`, or copy `.env.example` to `.env` and fill in `ANTHROPIC_API_KEY`. Without them, everything except importing, link summaries and story writing still works. The model and every prompt live in `studio/server/claude.ts` and `studio/server/prompts.ts`.

From the command line, `npm run stories -- bobby-daly` writes any missing stories (add `--outdated` to refresh stale ones).

## Add a person

```bash
npm run new-profile "Michael Daly"
```

(Or use "Create profile" in the Studio.) This copies the starter profile to `profiles/michael-daly/`. Edit `profile.json` there and put photos, short videos and PDFs in its `media/` folder; the page is `/michael-daly`. The build checks every profile and stops with a clear message if something is wrong (a bad date, a missing media file, a handle that doesn't match its folder).

Key fields in `profile.json`:
- `entries[].kind`: `education`, `job`, `internship`, `founder`, `volunteer`, `award` or `other` (sets the emoji and color).
- `entries[].location`: `label`, `lat`, `lng` (used for the globe).
- `entries[].bullets[].story`: an optional SPAR story. Without one, the site shows a short version built from the bullet.
- `entries[].whyStarted` / `whyLeft`, `philosophy[]` (up to 10): optional answers that feed the stories now and the AI agent later.
- `entries[].media[]`: `image`, `video` (file, YouTube or Vimeo), `article` or `link`.

## The landing page: two doors

`/<handle>` opens on two doors: a plain one to the PDF résumé (`?view=pdf`, from `resumePdf`) and a futuristic one to **the museum** (`?view=museum`): a 3D foyer with a map of every stop and an "Education & Career" hall with an exhibit per entry (education on the left, career on the right), plus Robot Bobby as the tour guide. It is first person: drag to look around (just moving the mouse leaves the view alone); walk with the Street View-style arrows at the bottom of the screen, a click on the floor, the arrow keys/WASD (Shift + ← → turns), or the on-screen joystick on phones. Optional site-only fields per entry feed the exhibits: `voyage.funFact` (a fun tidbit the guide shares about that stop) and `voyage.bridge` (how this stop led to the next), both written in the first person, since Robot Bobby speaks as you; he also reads his bubble aloud (M mutes or unmutes him), `voyage.projects` + `voyage.projectsLabel` (link cards, e.g. `{ "title": "Vision Zero Chicago", "url": "https://github.com/…", "note": "Crash analysis" }`) and `voyage.chart` (`{ "kind": "stats", "title": "…", "stats": [{ "value": "30%", "label": "faster implementation time" }] }`, numbers from the bullets only). Photos that aren't yours can carry a credit: `{ "credit": "Jane Doe", "license": "CC BY-SA 4.0", "sourceUrl": "https://commons.wikimedia.org/wiki/File:…" }` on the media item. The earlier space trip is still at **the voyage** (`?view=voyage`), hosted by Robot Bobby. It works from the profile as is; optionally give each entry a landmark and sky:

```json
"voyage": { "landmark": { "kind": "dome", "label": "Galway Cathedral" }, "sky": "#8fa9c4" }
```

and a bullet a picture with `"vignette": "teach"` (`wave`, `teach`, `chart`, `build`, `code`, `present`, `study`, `play`). Otherwise they're picked from the words. Add `"skills": ["Power BI", "Data Visualization"]` to a bullet to list them under "Skills gained" on that stop's scroll. Images in an entry's `media` show in the middle of its landing. For lines that belong on the site but not the résumé, use `"voyage": { "highlights": ["Studied Electronics, Thermal Physics and Astrophysics"], "skills": ["Electronics"] }`. A skill shows under "Skills gained" only at the first stop that lists it. The storybook (`?view=book`), Home (`?view=home`) and World (`?view=world`) views are still there.

## The home page

`?view=home` shows the Home view. Without a `home` block it builds a hero from the headline and summary. Add one to `profile.json` for the full page:

```json
"home": {
  "statement": "A creative problem solver advancing community development through",
  "focusAreas": ["education", "energy"],
  "about": ["First paragraph.", "Second paragraph."],
  "portrait": "media/headshot.jpg",
  "showcase": [
    { "id": "grants", "skill": "Managing Grants & Construction", "project": "Peace Corps · Uganda",
      "description": "One sentence with the result.", "image": "media/uganda.jpg", "entryId": "<an entry id>",
      "link": { "label": "Visit the site", "url": "https://…" } }
  ]
}
```

The focus areas rotate at the end of the statement. Showcase photos look best at 16:9 (they're cropped to 4:3 on phones). The Experience section (Present / Ongoing / Prior) is worked out from entry dates. Set `resumePdf` (e.g. `"media/resume-public.pdf"`) to show a "Résumé (PDF)" button; use a copy without your phone number.

## Where things live

| Path | What |
| --- | --- |
| `profiles/<handle>/` | Each person's data and media |
| `src/shared/schema/` | The profile format (zod), shared by the site, scripts and tests |
| `src/shared/entryKinds.ts` | Entry types → emoji, color, label. Add a type here. |
| `src/views/index.ts` | The list of views. Add a view here; each lives in its own folder. |
| `src/views/museum/` | The museum: the 3D scene (`Scene.tsx`), wall painting (`draw.ts`), and the tested layout and movement logic (`layout.ts`, `world.ts`) |
| `src/views/voyage/` | The voyage: scenes, Robot Bobby, landmarks, music, and the tested logic in `voyage.ts` |
| `src/views/world/map/` | The globe behind a small interface (MapLibre now; swappable) |
| `src/views/world/characters.tsx` | The monster characters |
| `scripts/vite-plugin-profiles.ts` | Validates profiles and pre-builds a page per handle for GitHub Pages |
| `studio/src/tabs.ts` | The Studio's sections. Add a section here. |
| `studio/server/` | The Studio's local API, Claude calls and prompts |

## Deploy to GitHub Pages

1. Push this repo to GitHub.
2. In the repo's **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Every push to `main` runs the tests, builds, and deploys (`.github/workflows/deploy.yml`). The site appears at `https://<user>.github.io/<repo>/bobby-daly`, or `https://<your-domain>/bobby-daly` with a custom domain.

## Coming next

- **Ask-me agent and self-serve sign-up**: these need a small server added beside Pages.

## Guide agent (optional)
The journey's "Ask the guide" chat talks to a small Cloudflare Worker in `agent/` that holds the Claude API key.
- Local: put `ANTHROPIC_API_KEY=...` in `agent/.dev.vars` (git-ignored), then `npm --prefix agent run dev` (port 8787). The site's `.env.development` already points there.
- Deploy: `cd agent && npx cf deploy --secrets-file .dev.vars`, add the site's address to `ALLOWED_ORIGINS` in `agent/cloudflare.config.ts`, and put the Worker's URL in `.env.production` as `VITE_AGENT_URL`.
