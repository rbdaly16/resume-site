import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import bobby from "../profiles/bobby-daly/profile.json";
import { ProfileSchema } from "../src/shared/schema";
import { findView } from "../src/views";
import {
  clampToMuseum,
  guideSpotFor,
  guideStops,
  museumLayout,
  nearestExhibit,
  planPath,
  signYears,
  stepTargets,
  MAP_STOP,
  sideFor,
  tourStops,
} from "../src/views/museum/layout";
import { followPath, turnToward, type Walker } from "../src/views/museum/world";
import { wallPhotos } from "../src/views/museum/ReadingCard";

const entry = (over: object) =>
  ({ id: Math.random().toString(36), kind: "job", title: "T", org: "Org", location: { label: "Boston, MA", lat: 0, lng: 0 }, start: "2020", bullets: [], media: [], ...over }) as never;

const profile = ProfileSchema.parse(bobby);
const layout = museumLayout(profile.entries);

describe("the museum view", () => {
  it("is registered, and the future door opens it", () => {
    expect(findView("museum").id).toBe("museum");
    expect(findView("museum").fullscreen).toBe(true);
    const doors = readFileSync(new URL("../src/views/doors/DoorsView.tsx", import.meta.url), "utf8");
    expect(doors).toContain('enter("museum")');
    // The voyage is still reachable on its own.
    expect(findView("voyage").id).toBe("voyage");
  });
});

describe("museum layout", () => {
  it("puts education on the left and career on the right", () => {
    expect(sideFor("education")).toBe("left");
    expect(sideFor("course")).toBe("left");
    expect(sideFor("job")).toBe("right");
    expect(sideFor("volunteer")).toBe("right");
    for (const ex of layout.exhibits) {
      expect(ex.wallX < layout.hallX).toBe(ex.side === "left");
      // Each exhibit faces into the hall, and the visitor stands between it and the far wall.
      expect(Math.abs(ex.stand.x - layout.hallX)).toBeLessThan(layout.hallHalf);
    }
  });

  it("orders exhibits oldest first down the hall, numbered 1…n", () => {
    const starts = layout.exhibits.map((e) => e.entry.start);
    expect(starts).toEqual([...starts].sort());
    expect(layout.exhibits.map((e) => e.number)).toEqual(layout.exhibits.map((_, i) => i + 1));
    const zs = layout.exhibits.map((e) => e.z);
    for (let i = 1; i < zs.length; i++) expect(zs[i]).toBeLessThan(zs[i - 1]);
    expect(layout.exhibits[0].entry.org).toMatch(/Holy Cross/);
  });

  it("never overlaps two exhibits on the same wall", () => {
    for (const side of ["left", "right"] as const) {
      const zs = layout.exhibits.filter((e) => e.side === side).map((e) => e.z);
      for (let i = 1; i < zs.length; i++) expect(zs[i - 1] - zs[i]).toBeGreaterThanOrEqual(7.4 - 1e-9);
    }
  });

  it("grows the hall with the number of entries and fits every exhibit in it", () => {
    const small = museumLayout([entry({ start: "2020" }), entry({ start: "2021" })]);
    const big = museumLayout(Array.from({ length: 12 }, (_, i) => entry({ start: String(2000 + i) })));
    expect(big.hallLength).toBeGreaterThan(small.hallLength);
    for (const l of [small, big, layout]) {
      for (const ex of l.exhibits) expect(-ex.z).toBeLessThan(l.hallLength - 2.9);
    }
  });

  it("handles a profile with no entries", () => {
    const empty = museumLayout([]);
    expect(empty.exhibits).toEqual([]);
    expect(tourStops(empty)).toHaveLength(1);
  });
});

describe("moving around", () => {
  it("keeps the visitor inside the rooms", () => {
    expect(clampToMuseum({ x: 0, z: 8 }, layout)).toEqual({ x: 0, z: 8 });
    // Through the foyer's north wall (not the doorway) is pushed back into the foyer.
    const p = clampToMuseum({ x: -6, z: -3 }, layout);
    expect(p.z).toBeGreaterThan(0);
    // Down the hall is fine.
    expect(clampToMuseum({ x: layout.hallX, z: -10 }, layout)).toEqual({ x: layout.hallX, z: -10 });
    // Through the hall's side wall is not.
    expect(clampToMuseum({ x: layout.hallX + 10, z: -10 }, layout).x).toBeLessThan(layout.hallX + layout.hallHalf);
  });

  it("goes through the doorway when walking between the foyer and the hall", () => {
    const path = planPath({ x: -8, z: 10 }, { x: layout.hallX, z: -12 }, layout);
    expect(path).toHaveLength(3);
    expect(path[0].x).toBe(layout.hallX);
    expect(planPath({ x: 0, z: 10 }, { x: 3, z: 4 }, layout)).toEqual([{ x: 3, z: 4 }]);
  });

  it("follows a path to the end and then turns to the final facing", () => {
    const w: Walker = { x: 0, z: 10, yaw: 0, path: [{ x: 0, z: 6 }], finalYaw: Math.PI / 2, moving: false };
    for (let i = 0; i < 200; i++) followPath(w, layout, 0.05, 3.6);
    expect(w.x).toBeCloseTo(0);
    expect(w.z).toBeCloseTo(6);
    expect(w.yaw).toBeCloseTo(Math.PI / 2);
    expect(w.path).toEqual([]);
  });

  it("turns the short way round", () => {
    expect(turnToward(3, -3, 0.1)).toBeCloseTo(3.1);
    expect(turnToward(0, 0.05, 0.1)).toBe(0.05);
  });

  it("knows which exhibit the visitor is standing at", () => {
    const ex = layout.exhibits[3];
    expect(nearestExhibit(ex.stand, layout.exhibits)).toBe(3);
    expect(nearestExhibit(layout.entrance, layout.exhibits)).toBe(-1);
  });

  it("points the arrows at the stops before and after", () => {
    const last = layout.exhibits.length - 1;
    expect(stepTargets(layout.entrance, layout)).toEqual({ back: MAP_STOP, next: 0 });
    expect(stepTargets(layout.map.stand, layout)).toEqual({ back: null, next: 0 });
    expect(stepTargets(layout.exhibits[0].stand, layout)).toEqual({ back: MAP_STOP, next: 1 });
    expect(stepTargets(layout.exhibits[3].stand, layout)).toEqual({ back: 2, next: 4 });
    expect(stepTargets(layout.exhibits[last].stand, layout)).toEqual({ back: last - 1, next: null });
  });
});

describe("the tour", () => {
  it("starts at the map, then visits every exhibit in order", () => {
    const stops = tourStops(layout);
    expect(stops[0]).toEqual(layout.map.stand);
    expect(stops.slice(1)).toEqual(layout.exhibits.map((e) => e.stand));
    expect(guideStops(layout)).toHaveLength(stops.length);
  });

  it("parks the guide beside the visitor, inside the hall, facing them", () => {
    for (const ex of layout.exhibits) {
      const g = guideSpotFor(ex.stand);
      const fx = -Math.sin(g.yaw);
      const fz = -Math.cos(g.yaw);
      const dx = ex.stand.x - g.x;
      const dz = ex.stand.z - g.z;
      expect((fx * dx + fz * dz) / Math.hypot(dx, dz)).toBeCloseTo(1);
    }
  });
});

describe("museum labels and credits", () => {
  it("writes sign years compactly", () => {
    expect(signYears({ start: "2012", end: "2016" })).toBe("2012 – 2016");
    expect(signYears({ start: "2025-06", end: null })).toBe("2025 – Now");
    expect(signYears({ start: "2019-03", end: "2019-09" })).toBe("2019");
  });

  it("credits every Wikimedia photo, and gives every exhibit one", () => {
    for (const e of profile.entries) {
      const wiki = e.media.filter((m) => m.sourceUrl?.includes("wikimedia.org"));
      expect(wiki.length, e.id).toBeGreaterThan(0);
      for (const m of wiki) expect(m.license, m.id).toBeTruthy();
    }
  });

  it("rejects a credit source that isn't a URL", () => {
    const bad = { ...bobby, entries: [{ ...bobby.entries[0], media: [{ id: "p", type: "image", src: "x.jpg", sourceUrl: "not a url" }] }] };
    expect(ProfileSchema.safeParse(bad).success).toBe(false);
  });

  it("only charts numbers the bullets already state", () => {
    for (const e of profile.entries) {
      const chart = e.voyage?.chart;
      if (!chart) continue;
      const text = [...e.bullets.map((b) => b.text), ...(e.voyage?.highlights ?? [])].join(" ");
      for (const s of chart.stats) {
        const n = s.value.replace(/^[<>~]/, "");
        if (/\d/.test(n) && n.length > 1) expect(text, `${e.id}: ${s.value}`).toContain(n);
      }
    }
  });

  it("links projects over https, a few per stop", () => {
    for (const e of profile.entries) {
      const projects = e.voyage?.projects ?? [];
      for (const p of projects) expect(p.url, p.title).toMatch(/^https:\/\//);
      const tiles = wallPhotos(e).length + projects.length + (e.voyage?.chart ? 1 : 0);
      expect(tiles, e.id).toBeLessThanOrEqual(5);
    }
  });
});

describe("robot voice", () => {
  it("splits a story into short sentence chunks without losing words", async () => {
    const { speechChunks } = await import("../src/views/museum/voice");
    const text =
      "This is Peace Corps Uganda, where Bobby grew some more. Fun Fact: In Luganda, amazzi (double z) means water, but amazi (single z) means poop. So when you're thirsty, hold that z! Back home, he got curious.";
    const chunks = speechChunks(text, 120);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.length <= 120)).toBe(true);
    expect(chunks.join(" ")).toBe(text);
    expect(speechChunks("No end mark here")).toEqual(["No end mark here"]);
    expect(speechChunks("   ")).toEqual([]);
  });
});
