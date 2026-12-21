import { describe, expect, it } from "vitest";
import { personaPrompt } from "../src/shared/agentPrompt";
import { findView } from "../src/views";
import { counterText, landmarkFor, listItems, metricsOf, rollDate, stopDate, vignetteFor, voyageStops } from "../src/views/voyage/voyage";
import bobby from "../profiles/bobby-daly/profile.json";
import { ProfileSchema } from "../src/shared/schema";

const entry = (over: object) =>
  ({ id: "x", kind: "job", title: "T", org: "Org", location: { label: "Boston, MA", lat: 0, lng: 0 }, start: "2020", bullets: [], media: [], ...over }) as never;

describe("the landing page", () => {
  it("opens on the doors, and each door has somewhere to go", () => {
    expect(findView(null).id).toBe("doors");
    expect(findView("resume").id).toBe("resume");
    expect(findView("voyage").id).toBe("voyage");
    expect(findView("book").id).toBe("book");
  });
});

describe("numbers worth charting on a scroll", () => {
  it("finds percentages, money and big counts, percentages first", () => {
    const m = metricsOf("Built a tracker for 5,000 devices, cutting outages by over 25% and forecasting 373,000+ interruptions avoided");
    expect(m.map((x) => x.display)).toEqual(["25%", "373,000+", "5,000"]);
    expect(m[0]).toMatchObject({ kind: "percent", value: 25 });
  });
  it("reads money with M and K", () => {
    expect(metricsOf("to guide $70M+ in grant funding")[0]).toMatchObject({ kind: "money", value: 70_000_000, display: "$70M+" });
    expect(metricsOf("Secured a $10,000 federal grant")[0]).toMatchObject({ kind: "money", value: 10000 });
  });
  it("skips years, law numbers, hyphenated sizes and tiny counts", () => {
    expect(metricsOf("In 2019 I drafted bylaws under Public Act 25-125 for an 18-member council of 3 states")).toEqual([]);
  });
  it("labels each number with the words around it", () => {
    expect(metricsOf("Redesigned Algebra II instruction, increasing content mastery by 65%")[0].label).toBe("increasing content mastery by 65%");
  });
});

describe("Robot Bobby's pose on a scroll", () => {
  it("is picked from the bullet's words", () => {
    expect(vignetteFor({ text: "Hosted literacy days for 20 educators serving 500+ students" })).toBe("teach");
    expect(vignetteFor({ text: "Build and maintain Power BI dashboards tracking outcomes" })).toBe("chart");
    expect(vignetteFor({ text: "Managed 5 developers iterating a billing platform" })).toBe("code");
    expect(vignetteFor({ text: "Secured a $10,000 federal grant for a 5-sport complex" })).toBe("build");
    expect(vignetteFor({ text: "Drafted and presented bylaws for the council" })).toBe("present");
    expect(vignetteFor({ text: "Member of the Futsal Club" })).toBe("play");
  });
  it("can be chosen in the profile, and falls back by kind", () => {
    expect(vignetteFor({ text: "Taught algebra", vignette: "present" })).toBe("present");
    expect(vignetteFor({ text: "Something else" }, { kind: "education" })).toBe("study");
    expect(vignetteFor({ text: "Something else" }, { kind: "job" })).toBe("wave");
  });
});

describe("comma lists on a scroll", () => {
  it("become tags when every item is a short name", () => {
    expect(listItems("Physics National Honor Society, Holy Cross Dean's List, Soccer Club")).toHaveLength(3);
  });
  it("stay a sentence otherwise", () => {
    expect(listItems("Scaled the product by turning usage logs, support tickets and user interviews into redesigns, cutting time by 30%")).toBeNull();
  });
});

describe("landmarks", () => {
  it("uses the profile's landmark, or a stand-in by kind", () => {
    expect(landmarkFor(entry({ voyage: { landmark: { kind: "dome", label: "Galway Cathedral" } } }))).toEqual({ kind: "dome", label: "Galway Cathedral" });
    expect(landmarkFor(entry({ kind: "education", org: "Some College" }))).toEqual({ kind: "gothic-tower", label: "Some College" });
    expect(landmarkFor(entry({}))).toEqual({ kind: "skyline", label: "Boston" });
  });
  it("is set for every one of Bobby's stops, and the profile still validates", () => {
    const parsed = ProfileSchema.parse(bobby);
    expect(parsed.entries.every((e) => e.voyage?.landmark)).toBe(true);
  });
});

describe("the time warp", () => {
  it("starts and ends on the right dates", () => {
    const from = new Date(2026, 11, 20);
    const to = stopDate("2012");
    expect(counterText(rollDate(from, to, 0))).toBe("DEC 20 2026");
    expect(counterText(rollDate(from, to, 1))).toBe("SEP 01 2012");
    expect(rollDate(from, to, 0.5).getFullYear()).toBe(2019);
  });
  it("lands a YYYY-MM date on that month", () => {
    expect(counterText(stopDate("2023-04"))).toBe("APR 01 2023");
  });
  it("visits the stops oldest first", () => {
    const stops = voyageStops(ProfileSchema.parse(bobby).entries);
    expect(stops[0].location.label).toBe("Worcester, MA");
    expect(stops.at(-1)?.location.label).toBe("New Haven, CT");
  });
});

describe("the robot host's voice", () => {
  it("has its own persona", () => {
    expect(personaPrompt("robot")).toContain("Robot Bobby");
    expect(personaPrompt("robot")).not.toBe(personaPrompt("hiker"));
  });
});

describe("trip and console layout", () => {
  it("only the first trip comes in from space; later ones fly from the last stop", async () => {
    const { flightPlan } = await import("../src/views/voyage/Travel");
    const worcester = { lat: 42.24, lng: -71.81 };
    const galway = { lat: 53.27, lng: -9.05 };
    const first = flightPlan(worcester, null);
    expect(first.every((s) => s.lat === worcester.lat)).toBe(true);
    expect(first.at(-1)!.zoom).toBe(14.5);
    const next = flightPlan(galway, worcester);
    expect(next[0]).toMatchObject({ lat: worcester.lat, zoom: 2.2 }); // climb over Worcester
    expect(next[1]).toMatchObject({ lat: galway.lat, zoom: 2.2 }); // cross the Atlantic
    expect(next.at(-1)).toMatchObject({ lat: galway.lat, zoom: 14.5 });
  });

  it("puts the primary console button at the top of the arc", async () => {
    const { arcLayout } = await import("../src/views/voyage/Console");
    const out = arcLayout([{ id: "map" }, { id: "go", primary: true }, { id: "ask" }, { id: "music" }, { id: "exit" }]);
    expect(out.map((o) => o.button.id)).toEqual(["map", "ask", "go", "music", "exit"]);
    expect(out.map((o) => o.angle)).toEqual([150, 118, 90, 62, 30]);
    const four = arcLayout([{ id: "go", primary: true }, { id: "map" }, { id: "music" }, { id: "back" }]);
    expect(four.map((o) => [o.button.id, o.angle])).toEqual([["map", 150], ["music", 118], ["go", 90], ["back", 45]]);
  });

  it("every Bobby bullet has skills for its scroll", () => {
    for (const e of ProfileSchema.parse(bobby).entries) for (const b of e.bullets) expect(b.skills?.length).toBeGreaterThan(0);
  });
});

describe("second round of voyage changes", () => {
  it("the plain door has a PDF view to open", () => {
    expect(findView("pdf").id).toBe("pdf");
  });

  it("Robot Bobby gains an upgrade per stop and a tool per kind of work", async () => {
    const { upgradesAt, upgradeName, stopSkills } = await import("../src/views/voyage/voyage");
    const stops = voyageStops(ProfileSchema.parse(bobby).entries);
    expect(upgradesAt(stops, -1)).toEqual({ level: 0, tools: [] });
    const first = upgradesAt(stops, 0);
    expect(first.level).toBe(1);
    expect(first.tools.length).toBe(1);
    const all = upgradesAt(stops, stops.length - 1);
    expect(all.level).toBe(stops.length);
    expect(new Set(all.tools).size).toBe(all.tools.length);
    expect(all.tools.length).toBeGreaterThan(3);
    expect(upgradeName(1)).toBe("a tool belt");
    expect(upgradeName(99)).toBe("a hologram aura");
    expect(stopSkills(stops[0]).length).toBeGreaterThan(0);
  });

  it("points the ship along the route", async () => {
    const { headingDeg } = await import("../src/views/voyage/Travel");
    expect(Math.abs(Math.round(headingDeg({ lat: 0, lng: 0 }, { lat: 0, lng: 10 })))).toBe(0); // east → right
    expect(Math.abs(Math.round(headingDeg({ lat: 0, lng: 0 }, { lat: 0, lng: -10 })))).toBe(180); // west → left
    expect(headingDeg({ lat: 0, lng: 0 }, { lat: 10, lng: 0 })).toBeLessThan(-80); // north → up
    expect(Math.abs(Math.round(headingDeg({ lat: 0, lng: 170 }, { lat: 0, lng: -170 })))).toBe(0); // across the date line, still east
  });
});

describe("skills gained and site-only lines", () => {
  it("never repeats a skill an earlier stop already listed", async () => {
    const { newSkillsAt } = await import("../src/views/voyage/voyage");
    const stops = voyageStops(ProfileSchema.parse(bobby).entries);
    const seen = new Set<string>();
    stops.forEach((_, i) => {
      for (const s of newSkillsAt(stops, i)) {
        expect(seen.has(s.toLowerCase())).toBe(false);
        seen.add(s.toLowerCase());
      }
    });
    const galway = stops.findIndex((s) => s.id === "nui-galway-study-abroad");
    expect(newSkillsAt(stops, galway)).not.toContain("Teamwork"); // already gained at Holy Cross
    expect(newSkillsAt(stops, galway)).toEqual(expect.arrayContaining(["Electronics", "Astrophysics"]));
  });

  it("keeps the Galway coursework off the résumé bullets", () => {
    const galway = ProfileSchema.parse(bobby).entries.find((e) => e.id === "nui-galway-study-abroad")!;
    expect(galway.bullets.some((b) => /astrophysics/i.test(b.text))).toBe(false);
    expect(galway.voyage?.highlights?.[0]).toMatch(/Electronics, Thermal Physics and Astrophysics/);
    expect(galway.voyage?.highlights?.[1]).toMatch(/Intercultural Immersion Project/);
  });
});
