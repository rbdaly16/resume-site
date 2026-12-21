import { describe, expect, it, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { parseProfile, type Profile } from "../src/shared/schema";
import { storyState } from "../src/shared/story";

// Stand-in for Claude: each test sets what the next structured() call returns.
const next = vi.hoisted(() => ({ value: undefined as unknown, lastContent: undefined as unknown }));
vi.mock("../studio/server/claude.ts", async (orig) => ({
  ...(await orig<typeof import("../studio/server/claude.ts")>()),
  structured: vi.fn(async (opts: { content: unknown }) => {
    next.lastContent = opts.content;
    return next.value;
  }),
  reply: vi.fn(async () => "What was the hardest part?"),
}));

const ai = await import("../studio/server/ai.ts");
const { applyResume, isProfileUrl } = await import("../studio/server/setup.ts");

const parsed = parseProfile(JSON.parse(readFileSync("templates/starter-profile/profile.json", "utf8")));
if (!parsed.ok) throw new Error("starter profile invalid");
const profile: Profile = parsed.profile;
const entry = profile.entries.find((e) => e.id === "previous-job")!;
const bullet = entry.bullets[0];

beforeEach(() => {
  next.value = undefined;
});

describe("resume import", () => {
  it("turns Claude's draft into valid entries with unique ids and cleaned dates", async () => {
    const draftEntry = {
      kind: "job", title: "Analyst", org: "Acme", locationLabel: "Boston, MA", lat: 42.36, lng: -71.06,
      start: "2020-7", end: null, endLabel: null, summary: null, bullets: ["Did a thing", ""],
    };
    next.value = {
      name: "Pat Example", headline: "Analyst", location: "", tagline: "", summary: "", email: "",
      links: [{ label: "Site", url: "" }],
      entries: [draftEntry, { ...draftEntry, start: "2018", end: "2019/03", lat: 999 }],
      skills: [{ label: "Tools", items: [] }],
    };
    const result = await ai.importResume("resume.txt", Buffer.from("resume text"));

    expect(result.entries.map((e) => e.id)).toEqual(["acme-analyst", "acme-analyst-2"]);
    expect(result.entries[0]).toMatchObject({ start: "2020-07", end: null, bullets: [{ id: "acme-analyst-b1", text: "Did a thing" }] });
    expect(result.entries[1]).toMatchObject({ start: "2018", end: "2019-03", location: { lat: 90 } });
    expect(result.links).toEqual([]);
    expect(result.skills).toEqual([]);
    expect(parseProfile({ ...profile, ...result }).ok).toBe(true);
  });

  it("rejects file types it can't read", async () => {
    await expect(ai.importResume("photo.png", Buffer.from(""))).rejects.toThrow(/PDF, Word/);
  });
});

describe("stories", () => {
  const spar = { situation: "S", problem: "P", action: "A", result: "R" };

  it("stamps written stories so later edits mark them out of date", async () => {
    next.value = spar;
    const story = await ai.writeStory(profile, entry, bullet);
    expect(story).toMatchObject(spar);
    const withStory = { ...bullet, story };
    expect(storyState(entry, withStory)).toBe("current");
    expect(storyState({ ...entry, whyStarted: "new answer" }, withStory)).toBe("outdated");
  });

  it("gives Claude the bullet, the owner's answers and article summaries", async () => {
    next.value = spar;
    const rich = { ...entry, whyStarted: "Wanted to lead", media: [{ id: "m", type: "article" as const, src: "https://x", caption: "Press", summary: "Covered the launch" }] };
    await ai.writeStory(profile, rich, { ...bullet, notes: "Team of 8 across 3 time zones" });
    const sent = String(next.lastContent);
    for (const fact of [bullet.text, "Wanted to lead", "Covered the launch", "Team of 8"]) expect(sent).toContain(fact);
  });

  it("applying an interview keeps old notes, adds new ones, and rewrites the story", async () => {
    next.value = { notes: "Hardest part was aligning legal.", story: spar };
    const updated = await ai.applyInterview(profile, entry, { ...bullet, notes: "Earlier note." }, [
      { role: "assistant", content: "Hardest part?" },
      { role: "user", content: "Getting legal on board." },
    ]);
    expect(updated.notes).toBe("Earlier note.\n\nHardest part was aligning legal.");
    expect(storyState(entry, updated)).toBe("current");
  });

  it("won't apply an interview with no answers", async () => {
    await expect(ai.applyInterview(profile, entry, bullet, [{ role: "assistant", content: "Q?" }])).rejects.toThrow(/at least one/);
  });
});

describe("link capture", () => {
  it("refuses non-web addresses before fetching anything", async () => {
    await expect(ai.captureLink("file:///etc/passwd", profile)).rejects.toThrow(/http/);
    await expect(ai.captureLink("not a url", profile)).rejects.toThrow(/web address/);
  });

  it("drops an entry id Claude made up", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<title>Launch</title><p>Big news</p>")));
    next.value = { title: "Launch", summary: "About the launch", type: "article", entryId: "not-real" };
    const r = await ai.captureLink("https://example.com/a", profile);
    expect(r).toMatchObject({ title: "Launch", entryId: null, url: "https://example.com/a" });
    expect(String(next.lastContent)).toContain("Big news");
    vi.unstubAllGlobals();
  });
});

describe("one-step setup", () => {
  it("estimates degree start years when a resume lists only the end", () => {
    expect(ai.estimateStart("education", "Master of Business Administration (MBA)", "2028")).toBe("2026");
    expect(ai.estimateStart("education", "Bachelor of Arts, Physics", "2016")).toBe("2012");
    expect(ai.estimateStart("job", "Analyst", "2021")).toBe("2020");
  });

  it("keeps real LinkedIn/GitHub links and real answers, drops template placeholders", () => {
    const before: Profile = {
      ...profile,
      links: [
        { label: "LinkedIn", url: "https://www.linkedin.com/" },
        { label: "GitHub", url: "https://github.com/someone" },
      ],
      philosophy: [
        { question: "Q1", answer: "Placeholder answer." },
        { question: "Q2", answer: "A real answer." },
      ],
    };
    const after = applyResume(before, {
      name: "New Name", headline: "H", links: [{ label: "github", url: "https://github.com/other" }, { label: "Site", url: "https://me.dev" }],
      entries: profile.entries, skills: [],
    });
    expect(after.links).toEqual([{ label: "GitHub", url: "https://github.com/someone" }, { label: "Site", url: "https://me.dev" }]);
    expect(after.philosophy).toEqual([{ question: "Q2", answer: "A real answer." }]);
    expect(after.handle).toBe(profile.handle);
    expect(isProfileUrl("https://www.linkedin.com/in/someone/")).toBe(true);
    expect(isProfileUrl("https://www.linkedin.com/")).toBe(false);
  });

  it("keeps the home page but drops showcase slides whose entry is gone", () => {
    const before = structuredClone(profile);
    before.home = {
      statement: "S",
      focusAreas: [],
      about: [],
      showcase: [
        { id: "kept", skill: "A", project: "P", entryId: profile.entries[0].id },
        { id: "gone", skill: "B", project: "P", entryId: "deleted-entry" },
        { id: "no-entry", skill: "C", project: "P" },
      ],
    };
    const after = applyResume(before, { name: "N", headline: "H", links: [], entries: profile.entries, skills: [] });
    expect(after.home?.showcase.map((s) => s.id)).toEqual(["kept", "no-entry"]);
    expect(parseProfile(after).ok).toBe(true);
  });
});
