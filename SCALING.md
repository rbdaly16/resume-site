# Scaling log

A running record of how this project gets from "Bobby's site" to something any person can sign up for and use. Each entry says what we did for the MVP, why, and what would change at scale. Add to it as we build.

**Where we are:** a single-owner MVP. The public site is static on GitHub Pages; the owner edits through a local Studio that calls Claude with their own API key. Nothing about the data model or views assumes one person, so the path to multi-user is mostly adding a backend, not rewriting.

---

## The end-user flow we're aiming for

1. Sign up (email link or Google).
2. Upload a resume.
3. Paste LinkedIn and GitHub links (optional).
4. Get a live page at `<domain>/<your-name>` with the resume, timeline and world views, and AI-written stories.
5. Optionally fine-tune: fix details, add photos/articles, answer the "why" and philosophy questions, chat to deepen stories.

Steps 2–4 exist today in the Studio's **Setup** screen (`studio/src/tabs/SetupTab.tsx`) and in `npm run setup`. Steps 1 and the hosted version of 2–4 are the scaling work.

---

## Log

### 2026-12-21 — Voyage, round three

- The future door opens straight into the cockpit; the launch pad is gone (`Launchpad.tsx` and `useWalker.ts` stay for when walking comes back).
- Fixed: the globe was invisible on the first trip (a CSS rule went missing with the crash landing).
- "Skills gained" lists only skills no earlier stop listed (`newSkillsAt`, oldest stop first).
- Site-only extras per entry: `voyage.highlights` (extra "What I did" lines) and `voyage.skills`. Never on the résumé. Galway uses them for its coursework.
- All of a stop's photos show at once, side by side.
- Logos (`entry.logo`) show in the globe pins, the destination readout and next to the organisation on the left scroll. `MapPin.logo` is optional, so the world view can use it too.
- Tried 3-second trips; too fast for the globe tiles to load, so trips are back to the earlier pace (about 13 s first, 9–10 s after).
- A stop with one photo shows it large (the landmark steps down); any photo opens full size on click.
- Galway's site-only lines: coursework (Electronics, Thermal Physics, Astrophysics) and the Intercultural Immersion Project (bodhrán, Gaelic).

### 2026-12-21 — Voyage, round two

- Doors: no fade-ins; the plain door now opens the PDF résumé full screen (`?view=pdf`, `src/views/pdf/`). The card résumé (`?view=resume`) is still there, unlinked.
- `TopBar` (`src/components/TopBar.tsx`): Contact menu (never the phone) and Résumé PDF, on the doors, the PDF view and the voyage.
- No walking. The launch pad's astronaut walks to the ship on its own when the ship is clicked; landings are one screen.
- Landings: left scroll = place, title, org, dates, skills gained (all the stop's `bullet.skills`), what I learned; centre = the stop's photos (from `entry.media`, rotating) over the parked ship and landmark; right scroll = the bullets, numbers in bold. Phones stack them.
- Trips: smooth touchdown instead of the crash. The globe draws the stops visited so far as pins joined by the route line, and the ship flies along it, turned to its heading (`headingDeg`).
- Robot Bobby lives in the bottom-right corner: a line per moment, click him (or the bubble) for a small chat window. The Ask button left the console.
- He grows one upgrade per stop reached (`upgradesAt`, `UPGRADE_NAMES`): tool belt, shoulder plating, power arms, data visor, jetpack, chest display, chrome finish, golden antenna, hologram aura. The belt holds one tool per kind of work done so far.

### 2026-12-21 — Voyage tweaks after first try

- Door signs ("Résumé", "Story") now sit above each door, not on it.
- Space only on the first trip, from today to Earth. Later trips fly over the globe from the last stop: climb, cross at a height that suits the distance, dive in (`flightPlan` in `Travel.tsx`).
- The date rolls during the flight itself; the separate time-warp tunnel is gone.
- The console is a curved, see-through dashboard along the bottom, buttons along the arc (`arcLayout`), readout in the middle. The landed ground sits just above it (`dashHeight` in `Landed.tsx` must match the CSS).
- Scrolls are always unrolled. New optional `bullet.skills` (up to 5) shows in bold at the top of each scroll.

### 2026-12-20 — Two doors and the Robot Bobby voyage
The site opens on a plain door (résumé) and a future door (an interactive voyage). The storybook is retired but kept. The agent gained a `robot` persona and its wording no longer assumes the book. See "Doors landing and the voyage" below.

### 2026-12-18 — World view went blank in a browser without WebGL2
- **MVP:** the 3D globe (MapLibre) needs WebGL2. In Bobby's browser it wasn't available, the map threw an error, and the whole page went blank. Now the world view falls back to a lightweight SVG globe (d3-geo, country outlines bundled, no tiles) with the same pins, route, tour, drag and zoom, and every view sits behind an error boundary so one failure can't blank the page.
- **At scale:** a share of visitors will have WebGL off (graphics acceleration disabled, older devices, some corporate machines). Track how often the fallback shows. Catch errors so they reach us instead of only the visitor's console.

### 2026-12-18 — One-step setup replaces the setup tabs
- **MVP:** Setup is three steps: upload a resume, paste LinkedIn/GitHub, view the site. Import, stories and placeholders are handled automatically (`studio/server/setup.ts`). The detailed tabs stay as optional fine-tuning.
- **Why:** the first version asked people to work through five tabs before seeing anything.
- **At scale:** the same `setupFromResume()` runs on the server behind a signup flow. It takes ~1 minute (1 import call + 1 call per bullet), so it should run as a background job with a progress screen ("Reading your resume… writing story 3 of 12") instead of one long HTTP request. Write stories in parallel (with a concurrency cap) to bring this under ~15 s.

### 2026-12-18 — Bobby's site built from `Daly_Resume_NYPA.pdf`
- **MVP:** imported with the real pipeline (`npm run setup -- bobby-daly <pdf>`): 7 entries, 12 stories. Found and fixed three issues that would hit every user:
  1. Degrees often list only an end year → start was filled with a dummy year. Now estimated from typical length (`estimateStart` in `studio/server/ai.ts`).
  2. Template placeholder links (bare linkedin.com) survived import → now dropped unless they point to a real profile page.
  3. Template placeholder philosophy answers survived → now dropped.
- **Also:** new profiles were copied from `profiles/bobby-daly`, which now holds real data. The starter moved to `templates/starter-profile/` (never published). Tests use the template, not anyone's live profile.
- **At scale:** keep a small set of anonymized sample resumes (different formats, countries, career shapes) as an import test set, and check each import against them before changing the prompt or model.

### 2026-12-18 — Privacy defaults for a public page
- **MVP:** resume import never stores a phone number, and the uploaded resume isn't published automatically. Bobby's public PDF (`resumePdf`) is a copy of his resume with the phone line truly removed from the file (the text deleted, not covered with a box, and the rest of the line re-centered), plus a first-page image (`resumePreview`) for the Contact section. `phone` exists as an opt-in field but is off for him. Email is shown because it's on the resume.
- **At scale:** make "public PDF" a step in setup: show the first page, let the user tick what to remove (phone, street address), remove it for real (PyMuPDF redaction or regenerate the PDF from the profile), and render the preview image automatically. Never cover text with a black box; the text stays in the file and can be copied out.
- **At scale:** a "what's public" review screen before publishing, with contact fields off by default; strip personal data from any PDF we host (or let users upload a separate public PDF); never put the resume file anywhere public by default. Add an "unpublish/delete my page" button that removes data and media.

### 2026-12-18 — LinkedIn and GitHub are just links (for now)
- **MVP:** both are saved as buttons on the resume page. Nothing is fetched.
- **Why:** LinkedIn blocks automated reading of profiles and its terms forbid scraping, so we can't import from a LinkedIn URL. GitHub has a public API.
- **At scale:**
  - LinkedIn: offer "upload your LinkedIn PDF" (LinkedIn's own *Save to PDF* export) and run it through the same resume import, merging rather than replacing. Or "Sign in with LinkedIn" for basic profile fields only.
  - GitHub: read public repos through the GitHub API (name, description, stars, languages, README) and suggest a "Projects" section, or attach repos to the entries they relate to. Unauthenticated limit is 60 requests/hour per IP, so a hosted version needs a GitHub app token and caching.

### 2026-12-18 — Home page: statement, About, showcase carousel, Contact
- **MVP:** a new Home view (now the default at `/<handle>`) reads an optional `home` block in `profile.json`: a one-line statement with rotating focus areas, About paragraphs and a headshot, a 2–8 slide showcase (skill + project + photo + link to the story or a live site), then Contact. Profiles without `home` still get a hero built from the headline and summary. Showcase photos and the headshot are checked at build time like other media.
- **Skill names should match in form** (all "Verb-ing Object"), so it reads as one list. A good job for Claude: suggest 5 skills and the best project for each from the stories, phrased consistently.
- **At scale:** add a Home tab to Studio (statement, about, drag-to-reorder slides, photo upload with cropping to 16:9 and 4:5). Resize photos at build time (several widths plus WebP) so a 5-slide carousel doesn't download 20 MB on a phone. Offer a public résumé PDF upload separate from the import PDF (see privacy).

---

## Architecture: what changes from MVP to multi-user

| Piece | MVP today | Multi-user version |
| --- | --- | --- |
| Accounts | None; one owner edits locally | Email-link or Google sign-in; each account owns one handle |
| Profile data | `profiles/<handle>/profile.json` in git | A database row per profile (same JSON schema in `src/shared/schema/`), with version history |
| Media | `profiles/<handle>/media/` in git | Object storage (e.g. Cloudflare R2 or S3) with size/type limits and image resizing |
| Public pages | Pre-built per handle on each deploy | Rendered or cached on request (a Worker reads the profile by handle), so a new signup is live instantly without a rebuild |
| Studio | Local Vite app + local API (`studio/server/api.ts`) | Same React screens served behind login; the API routes move to the server almost unchanged |
| Claude calls | Owner's own API key in `.env` | Platform key held server-side; per-user quotas and rate limits; usage tracked per account |
| Handles | Folder names | Unique, claimed at signup; reserved words (`RESERVED_HANDLES` in `src/shared/slug.ts`); renames keep a redirect |

What already carries over unchanged: the profile schema and validation, the three views and view registry, entry kinds, the story logic and freshness tracking (`src/shared/story.ts`), the prompts (`studio/server/prompts.ts`), and the setup pipeline.

## Costs to plan for

- **Claude:** per signup, about 1 import call plus 1 call per bullet (typically 10–20 calls). Each call measured here was well under a cent on Claude Opus 5.5; a full setup is likely a few cents to low tens of cents. Re-measure with real usage logs before pricing, and consider caching the shared system prompt.
- **Map tiles:** OpenFreeMap is free with no key but has no service guarantee; at scale, use a paid tile provider or self-host tiles.
- **Hosting:** static pages are nearly free; storage and egress for videos are the main cost, so cap upload sizes and prefer YouTube/Vimeo links for long videos.

## Risks and guardrails to add before opening signups

- **Made-up facts in stories:** prompts forbid inventing facts. Add an automated check that every number in a story appears in the bullet, notes or answers, and flag stories that fail.
- **Abuse:** uploaded files and fetched links are untrusted. Scan uploads, limit sizes and types (already done locally), block private network addresses when fetching links, and rate-limit AI routes.
- **Impersonation:** someone could upload another person's resume. Require a verified email, and offer a takedown/report path.
- **Ask-me agent (later):** must answer only from the profile's own data, say it's an AI, and let the owner turn it off.

## Open questions

- Product name and domain (working title "Who Are You?").
- Free vs paid: what's included (AI story rewrites, custom domain, video hosting)?
- Should the visitor-facing agent be per-profile opt-in from day one?

## The Museum of Journeys (future door, 3D)
- The future door now opens **the museum** (`views/museum`, `?view=museum`). The voyage is kept at `?view=voyage`.
- **Layout:** a foyer with a big wall map (every stop numbered, with logos and a legend; no route lines, they were noise), then the "Education & Career" hall. Each logo badge's area grows with the years spent there (`yearsSpent` in `src/shared/dates.ts`; radius ∝ √years, clamped), and badges are kept inside the map's frame. Clicking a stop starts the tour at that stop (you walk over, Robot Bobby comes along with Next/Back); clicking anywhere else on the map shows it full screen, the same zoom-lock the displays use (`MAP_FOCUS`).
  - Exhibits are in date order. Education and courses are on the left; everything else is career, on the right.
  - Each exhibit has a blade sign sticking out from the wall (number, years, title, place, logo). The display's left column holds the wall label (title, org, dates, place) and, under it, a framed mini map of the place (bottom-left corner of the display). A "Skills gained" strip runs along the bottom just outside the frame, one row of chips (only skills no earlier stop listed; the font shrinks to fit). On the right, "What I did" (site-only highlights, then the bullets) is split around a row of tiles: the first half of the lines above, the rest plus "One thing I learned" (as a quote) below, in one shared font size. The tiles (up to five photos: the owner's first, keeping one credited landmark; the rest are in the full card) are: framed photos (click to enlarge, with credit), project cards (click opens the link), and a small chart. Just left of the display, a small plaque holds the photo credits in small print.
  - **Display lines** (site only): `voyage.lines` replaces the display's "What I did" (highlights + bullets) with lines written for the site, e.g. "Leadership: …". The résumé keeps its bullets.
  - **Click for more:** a media item's `full` is a fuller image shown when it's clicked, e.g. a cropped before/after that opens the whole research poster.
  - **Project links** (site only): `voyage.projects` (title, url, note) with an optional `voyage.projectsLabel` heading (default "Projects"; the MBA uses "Entrepreneurial Experience"). They show as wall cards and as links in the guide's bubble.
  - **Charts** (site only): `voyage.chart` is `{ kind: "stats" | "recloser", title, stats: [{ value, label }] }`, for stops without photos of their own. Only use numbers the bullets state (a test checks this).
- **Robot Bobby is the docent.** He's the owner in robot form (brown hair over his visor) and tells the story in the first person, as "I". (For a while he was a plain museum robot speaking in the third person; the owner switched back.) His speech bubble is a chat bubble kept over his head every frame (at the screen's edge, with his face on it, when he's out of view). At each stop he says "This is X.", then the stop's site-only `voyage.funFact` behind a conversational lead-in that changes from stop to stop ("One thing I remember from here: …", "Here's something I still think about: …"; left out when there's no fun fact; a stop's `voyage.funFactLead` overrides it, and `""` means no lead-in, as at Holy Cross), then its `voyage.bridge`, a site-only first-person line on how it led to the next stop. Reply goes to the agent as the `docent` persona, which speaks as the owner like the other guides (the persona's `thirdPerson` flag is still there for a guide who isn't the owner). He also reads his bubble aloud with the browser's built-in speech (Chrome's "Google US English" where available, otherwise a similar natural US voice, a shade lower; `voice.ts`; audition voices at `/tools/voice-picker.html` in dev): each new stop or answer cuts in, walking off or going full screen doesn't. He starts muted, so nobody gets surprise audio; M (or the 🔊 Unmute / 🔇 Mute button by the bubble's ×, also beside Exit full screen) is the switch: muted, he stays quiet everywhere, tour steps and answers included, until M is pressed again, which reads the current line. The choice is saved in localStorage (`museum-guide-muted`). S already walks backward, hence M. His mouth moves while he talks. The tour buttons (Next/Back/End, or Take the tour) and **Reply** sit at the bottom of the bubble. Letter keys work too, shown on each button: Y (yes, show me around), E (explore, or end the tour), N (next), B (back), T (take the tour), R (reply). Reply opens a text box right there; the question goes to the agent and his answer comes back in the bubble (with an "AI guide · answers from Bobby's story · can make mistakes" note). Moving to another stop puts him back on his story. He waves only while greeting you in the foyer. When you explore on your own he walks over to whichever exhibit you stop at.
- **Skills progress bar** (`SkillsBar.tsx`): "Skills gained → Current status" sits in the middle of the top bar (under it on narrow screens). The first time the visitor stops at an exhibit (after about 0.65 s, so walking past doesn't count), on the tour or exploring, that stop's skills lift off its wall strip and fly up into the bar, which fills by that many (total = every stop's new skills). The strip keeps its chips. Start points come from projecting the strip into screen space (`world.toScreen`, set by the scene's controller). Reduced motion fills the bar without the flight. It fades out in full screen. Progress resets on reload.
- **Full screen:** each display has a "Full screen" badge on the wall just above its top-right corner. Clicking it (or anywhere on the display that isn't a photo or link) locks the view onto that display and moves in until it fills the screen (the bubble steps aside). Clicking the badge again, Esc, the "Exit full screen" button or walking leaves.
- **Tour lock:** each Next/Back (or arrow) locks the view onto the display while the visitor walks there and for 1.5 s after arriving (timed by the clock, so slow frames don't stretch it), then hands it back without a jump.
- **First person, and the mouse leaves the view alone:** the camera is the visitor's eyes. Just moving the mouse never turns it (people wanted to point at things without the screen swinging). Drag the scene to look around, Street View style: drag right and the view swings left; drag up or down to tip it a little, and walking levels it out again. A drag never counts as a click. Clicking things still works: the floor walks you there, a display goes full screen, a photo opens.
- **Street View arrows** (`StepArrows.tsx`): a ring lying "on the floor" at the bottom of the screen with two arrows, pointing the way to the stop before and the stop after the one you're at (`stepTargets` in `layout.ts`, tested; the foyer's are the map and the first exhibit). They turn as you look around, show the stop's name on hover, and walk you there on click, facing the display on arrival. On the tour they're the same as Next/Back. Hidden while you're being walked somewhere, in full screen, and while chatting.
- Keys: arrow keys or WASD walk relative to the view (left and right step sideways); Shift + left / right turn. Touch screens get the joystick, and dragging works there too. Exhibit stands are 3.9 m from the wall and 1 m to the right of the display's middle, so a whole display fits on screen with the guide just past its right edge. Stopped at an exhibit, the view tips up a touch; it never turns to frame things. Reduced motion jumps instead of walking.
- The tour ends with an invitation to get your own hallway added, with the owner's email.
- **Any profile works:** `museum/layout.ts` places everything from the entries alone and grows the hall to fit (tested). The map fans out stops that share a place.
- **Tech:** three.js through `@react-three/fiber`. All shapes are built in code; every sign and label is painted on a canvas with system fonts. No model or font files, and nothing is fetched from other sites.
  - The museum chunk is about 257 KB gzipped and loads only behind the door. The country shapes (`world-atlas` 50m) load with it.
  - Photos are shrunk to 768 px before going to the GPU.
  - Without WebGL2, the museum shows the same exhibits as a page of cards.
- **Photos from Wikimedia Commons:** each exhibit has a landmark photo saved in `media/landmarks/`, with `credit`, `license` and `sourceUrl` on the media item (new optional schema fields). Credits show on the wall plaque, in the reading card, in the lightbox, and on the voyage's photos. Keep the credit line for any CC BY / CC BY-SA photo.
- **GitHub Pages:** works as is, as static files plus WebGL. Checked with a `BASE_PATH=/resume-site/` build. The agent's `ALLOWED_ORIGINS` already includes `https://rbdaly16.github.io`.
- **Later:**
  - a Studio field for credits;
  - textures loaded only near the visitor, for very long careers;
  - a minimap of the hall;
  - doors at the end of the hall for "Next steps".

## Doors landing and the voyage
- `/<handle>` now opens on **two doors** (`views/doors`) under the statement "Times are changing…". The plain old door opens the plain résumé (`?view=resume`); the future door opens **the voyage** (`?view=voyage`). The storybook is retired but kept, at `?view=book`; Home and World stay at `?view=home` / `?view=world`.
- **The voyage** (`views/voyage`), hosted by Robot Bobby: launch pad (walk the astronaut with ← → or a tap, click the ship) → cockpit console (Start the journey / Next destination, Map, Ask Bobby, Music) → for each stop a trip (destination readout, time warp rolling the date from today or the last stop, planets, a real MapLibre globe zooming in step by step, crash) → the landing scene (crashed ship, one drawn landmark, one big scroll per bullet with a robot picture and auto charts, then "One thing I learned"). After the last stop the console offers "Where I'm headed" (`book.nextSteps`).
- **Works for any profile with no extra data.** Optional per-entry `voyage: { landmark: { kind, label }, sky }` and per-bullet `vignette` override the defaults. Landmarks are generic drawn shapes (`dome`, `gothic-tower`, `capitol`, `spires`, `twin-towers`, `meeting-house`, `field`, `streetcar`, `substation`, `skyline`); add a shape in `voyage/landmarks.tsx`. Poses are picked from the bullet's words and charts from its numbers (`voyage/voyage.ts`, tested).
- Cost/weight: the voyage is lazy-loaded (≈14 KB gzipped) and MapLibre (≈300 KB gzipped) loads only when the first trip starts. Map tiles come from OpenFreeMap (free, no key); at real traffic, check their fair-use terms or host tiles. Without WebGL2 the trip falls back to the SVG globe. Music is synthesised in the browser (no files) and off by default. Reduced-motion visitors skip straight to each landing.
- Later: Studio fields for landmark and vignette; more landmark shapes; keyboard focus order through the scrolls; sound effects.

## Storybook (book view, retired)
- No longer the landing page; reachable with `?view=book`.
- Pages are one generated list (cover, then the map as a two-page spread — one page on phones — then the chapters, each starting on a left page), so any profile gets a book with no extra setup. Optional `book: {title, subtitle, photo}` in profile.json overrides the cover.
- Org seals use `entry.logo` when present and fall back to a monogram. For other people, logos should be uploaded in the Studio (a "Logo" field per entry) rather than fetched automatically.
- The table of contents is a side menu (`ContentsMenu`) that scrolls, so long careers fit. On the map, seals carry their stop number; 15+ stops in one region will crowd, so group them by decade or zoom per region at that point.
- **Bookends** (optional, in `book`): `about` opens the book after the cover (About Me with photo, then My passion / My focus with tags), and `nextSteps` closes it as the last chapter (where they hope to go, goals, and contact links). Both feed the agent's knowledge too.
- **Chapters** are always four pages: (1) logo, where and when, Highlights; (2) photos — or a "Greetings from" postcard — with `entry.learned` at the bottom under a heading set per entry (`learnedTitle`) or for the whole book (`book.learnedTitle`, default "One thing I learned"); (3–4) the story, split by paragraph across both pages.
- **Journey:** turning the page past the map greets the visitor ("Hi! I'm Bobby and I enjoy …" — built from each guide's `hobby` in `journey/guides.tsx`) and offers a guide monster for the tour, or "Skip the tour". Leaving the tour opens the book at the stop the visitor was on.
- **Hear the story:** the first page of each chapter (and About Me / Next Steps) has a button that has the chosen guide read the chapter's story aloud while the visitor looks at the highlights, using the browser's own voices (free, nothing leaves the device; prefers a British male voice such as "Daniel"). Voices differ by device. A premium neural voice would need a paid TTS API behind the agent Worker, with its own budget.
- **Future idea — walk into the book:** a small explorable world where the visitor walks their guide between the school and work places and each one tells its story. The World view (`?view=world`) is a starting point.

## Guide agent ("Ask the Hiker")
- Lives in `agent/`: a Cloudflare Worker (managed with the `cf` CLI) that keeps the Claude API key as a secret. The site stays on GitHub Pages and calls it at `VITE_AGENT_URL` (`.env.development` / `.env.production`, public addresses only).
- It answers as the person, in the first person, and says it's an AI version of them if asked. It knows only what's in `profile.json`, written out by `src/shared/agentPrompt.ts` (rules + knowledge are cached for an hour, so follow-up questions cost under a cent). Profiles are bundled into the Worker at build time, so redeploy the agent after profile edits.
- Guardrails: CORS allow-list (`ALLOWED_ORIGINS`), 6 questions/minute and 40/day per visitor (IP hashed, never stored), a monthly budget (`MONTHLY_BUDGET_USD`, estimated from token usage), and a prompt that refuses off-topic requests. Also set a hard spend limit in the Claude Console.
- `POST /find` answers "Does he have experience with X?" with a short reply plus up to 3 chapters (structured output), shown in the greeting and the contents menu. It shares the same limits and budget as the chat.
- At scale: one Worker serves every profile (it picks by handle). Move the usage counters from KV to a Durable Object if exact budgets matter, and let each owner switch their agent off in the Studio.
