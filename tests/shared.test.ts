import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseProfile, type Entry } from "../src/shared/schema";
import { slugify } from "../src/shared/slug";
import { storyFor } from "../src/shared/story";
import { chronological, experienceGroup, formatRange, yearsSpent } from "../src/shared/dates";
import { buildStops, overviewOf } from "../src/views/world/tour";
import { checkAllProfiles } from "../scripts/profiles-fs";

const raw = JSON.parse(readFileSync("templates/starter-profile/profile.json", "utf8"));

describe("profile schema", () => {
  it("accepts the starter profile", () => {
    expect(parseProfile(raw)).toMatchObject({ ok: true });
  });

  it("reports readable errors", () => {
    const bad = structuredClone(raw);
    bad.entries[0].start = "Sept 2016";
    bad.entries[1].kind = "spaceship";
    const result = parseProfile(bad);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.join("\n")).toMatch(/entries\.0\.start/);
      expect(result.errors.join("\n")).toMatch(/entries\.1\.kind/);
    }
  });

  it("rejects duplicate entry ids and more than 10 philosophy questions", () => {
    const dupes = structuredClone(raw);
    dupes.entries[1].id = dupes.entries[0].id;
    expect(parseProfile(dupes).ok).toBe(false);

    const tooMany = structuredClone(raw);
    tooMany.philosophy = Array.from({ length: 11 }, (_, i) => ({ question: `Q${i}`, answer: "" }));
    expect(parseProfile(tooMany).ok).toBe(false);
  });

  it("checks that home showcase slides point at real entries", () => {
    const withHome = structuredClone(raw);
    withHome.home = {
      statement: "A builder of things through",
      focusAreas: ["software"],
      showcase: [{ id: "s1", skill: "Shipping Products", project: "Side project", entryId: withHome.entries[0].id }],
    };
    expect(parseProfile(withHome).ok).toBe(true);

    withHome.home.showcase[0].entryId = "no-such-entry";
    const result = parseProfile(withHome);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join("\n")).toMatch(/home\.showcase\.0\.entryId/);
  });

  it("every profile folder on disk is valid", () => {
    for (const check of checkAllProfiles()) expect(check.errors, check.handle).toEqual([]);
  });
});

describe("slugify", () => {
  it.each([
    ["Bobby Daly", "bobby-daly"],
    ["  Michael   O'Daly ", "michael-o-daly"],
    ["José Núñez", "jose-nunez"],
  ])("%s → %s", (name, slug) => expect(slugify(name)).toBe(slug));
});

const entry = (over: Partial<Entry>): Entry => ({
  id: "x", kind: "job", title: "Analyst", org: "Acme",
  location: { label: "Boston, MA", lat: 42.36, lng: -71.06 },
  start: "2020-01", end: "2021-06", bullets: [], media: [], ...over,
});

describe("dates", () => {
  it("formats ranges", () => {
    expect(formatRange(entry({}))).toBe("Jan 2020 – Jun 2021");
    expect(formatRange(entry({ end: null }))).toBe("Jan 2020 – Present");
    expect(formatRange(entry({ end: "2027-05", endLabel: "Expected" }), true)).toBe("2020 – Expected 2027");
  });

  it("sorts oldest first", () => {
    const sorted = chronological([entry({ id: "b", start: "2022" }), entry({ id: "a", start: "2019-05" })]);
    expect(sorted.map((e) => e.id)).toEqual(["a", "b"]);
  });
});

describe("years spent", () => {
  it("counts years and months, and runs an open entry up to now", () => {
    expect(yearsSpent({ start: "2012", end: "2016" })).toBe(4);
    expect(yearsSpent({ start: "2023-04", end: "2023-10" })).toBe(0.5);
    expect(yearsSpent({ start: "2025" }, new Date("2026-07-15T00:00:00Z"))).toBe(1.5);
    expect(yearsSpent({ start: "2024", end: "2024" })).toBe(0.5);
  });
});

describe("experience groups", () => {
  it("sorts entries into present, ongoing and prior from their dates", () => {
    expect(experienceGroup({ kind: "job", end: null })).toBe("present");
    expect(experienceGroup({ kind: "education", end: "2028", endLabel: "Expected" })).toBe("ongoing");
    expect(experienceGroup({ kind: "course", end: undefined })).toBe("ongoing");
    expect(experienceGroup({ kind: "job", end: "2024" })).toBe("prior");
  });
});

describe("story fallback", () => {
  it("uses the saved story when there is one", () => {
    const story = { situation: "S", problem: "P", action: "A", result: "R" };
    expect(storyFor(entry({}), { id: "1", text: "t", story })).toMatchObject({ ...story, draft: false });
  });

  it("splits a bullet into action and result without inventing a problem", () => {
    const s = storyFor(entry({ whyStarted: "wanted to learn finance" }), {
      id: "1",
      text: "Built a dashboard for sales, saving 5 hours a week",
    });
    expect(s.draft).toBe(true);
    expect(s.situation).toContain("Wanted to learn finance.");
    expect(s.action).toBe("Built a dashboard for sales.");
    expect(s.result).toBe("Saving 5 hours a week.");
    expect(s.problem).toBe("");
  });

  it("keeps the whole bullet as the action when no result is found", () => {
    const s = storyFor(entry({}), { id: "1", text: "Mentored two new analysts" });
    expect(s.action).toBe("Mentored two new analysts.");
    expect(s.result).toBe("");
  });
});

describe("world tour", () => {
  it("numbers stops in chronological order", () => {
    const stops = buildStops({ entries: [entry({ id: "late", start: "2023" }), entry({ id: "early", start: "2015" })] });
    expect(stops.map((s) => [s.number, s.entry.id])).toEqual([[1, "early"], [2, "late"]]);
  });

  it("nudges stops in the same place apart", () => {
    const stops = buildStops({ entries: [entry({ id: "a", start: "2015" }), entry({ id: "b", start: "2016" })] });
    expect(stops[0].lng).toBe(-71.06);
    expect(Math.hypot(stops[1].lng - stops[0].lng, stops[1].lat - stops[0].lat)).toBeGreaterThan(0.1);
  });

  it("frames all stops in the overview", () => {
    const parsed = parseProfile(raw);
    if (!parsed.ok) throw new Error("starter profile is invalid");
    const view = overviewOf(buildStops(parsed.profile));
    expect(view.lng).toBeLessThan(-70);
    expect(view.lng).toBeGreaterThan(-123);
    expect(view.zoom).toBeGreaterThan(1);
  });
});

import { isStaleBuildError } from "../src/app/staleBuild";
describe("stale build detection", () => {
  it("spots a missing lazily loaded file, and nothing else", () => {
    expect(isStaleBuildError(new TypeError("Failed to fetch dynamically imported module: https://x/assets/PdfView-p4go_G9r.js"))).toBe(true);
    expect(isStaleBuildError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isStaleBuildError(new Error("Cannot read properties of undefined"))).toBe(false);
  });
});
