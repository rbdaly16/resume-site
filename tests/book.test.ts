import { describe, expect, it } from "vitest";
import { splitStory } from "../src/views/book/pages";

describe("splitting a chapter's story across two pages", () => {
  it("keeps whole paragraphs and balances the halves", () => {
    const [a, b] = splitStory(["x".repeat(100), "y".repeat(100), "z".repeat(100), "w".repeat(100)]);
    expect(a).toHaveLength(2);
    expect(b).toHaveLength(2);
  });
  it("puts a single paragraph on the first page", () => {
    expect(splitStory(["only"])).toEqual([["only"], []]);
  });
  it("handles an empty story", () => {
    expect(splitStory([])).toEqual([[], []]);
  });
});

describe("the journey's year range", async () => {
  const { spanOf } = await import("../src/views/book/pages");
  const e = (start: string, end?: string) => ({ start, end }) as never;
  const now = new Date("2026-12-20");
  it("runs to the latest end year, even past an ongoing job", () => {
    expect(spanOf([e("2012-09", "2016-05"), e("2025-01"), e("2026-08", "2028-05")], now)).toBe("2012 – 2028");
  });
  it("says Present when the latest thing is ongoing", () => {
    expect(spanOf([e("2012-09", "2016-05"), e("2025-01")], now)).toBe("2012 – Present");
  });
});
