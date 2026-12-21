import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseProfile, type Profile } from "../src/shared/schema";
import { agentRules, personaPrompt, profileKnowledge, stopNote } from "../src/shared/agentPrompt";

function load(path: string): Profile {
  const parsed = parseProfile(JSON.parse(readFileSync(path, "utf8")));
  if (!parsed.ok) throw new Error(parsed.errors.join("\n"));
  return parsed.profile;
}

describe("guide agent prompt", () => {
  const profile = load("profiles/bobby-daly/profile.json");
  const knowledge = profileKnowledge(profile);

  it("includes every stop in order, with what was learned", () => {
    const positions = profile.entries.map((e) => knowledge.indexOf(`: ${e.org} — `));
    expect(positions.every((p) => p >= 0)).toBe(true);
    for (const e of profile.entries) if (e.learned) expect(knowledge).toContain(e.learned);
  });

  it("never includes a phone number", () => {
    expect(knowledge).not.toMatch(/\(\d{3}\)\s*\d{3}-\d{4}|\d{3}[-.]\d{3}[-.]\d{4}/);
    expect(agentRules(profile)).not.toMatch(/\d{3}[-.)\s]+\d{3}-\d{4}/);
  });

  it("keeps the rules and knowledge the same for every guide, so they cache", () => {
    expect(agentRules(profile)).toBe(agentRules(profile));
    expect(personaPrompt("runner")).not.toBe(personaPrompt("hiker"));
    expect(personaPrompt("nonsense")).toBe(personaPrompt("hiker"));
  });

  it("names the stop the visitor is on", () => {
    const entry = profile.entries[0];
    expect(stopNote(profile, entry.id)).toContain(entry.org);
    expect(stopNote(profile, "no-such-stop")).toBe("");
  });

  it("works for the starter profile too", () => {
    const starter = load("templates/starter-profile/profile.json");
    expect(profileKnowledge(starter).length).toBeGreaterThan(100);
  });
});

describe("experience finder", () => {
  it("asks about the visitor's topic and allows only a few matches", async () => {
    const { findPrompt, FIND_SCHEMA, MAX_FIND_MATCHES } = await import("../src/shared/agentPrompt");
    const { parseProfile } = await import("../src/shared/schema");
    const raw = (await import("../profiles/bobby-daly/profile.json")).default;
    const parsed = parseProfile(raw);
    if (!parsed.ok) throw new Error("profile should parse");
    const prompt = findPrompt(parsed.profile, "grant writing");
    expect(prompt).toContain("<visitor_topic>grant writing</visitor_topic>");
    expect(prompt).toContain(`at most ${MAX_FIND_MATCHES}`);
    expect(FIND_SCHEMA.required).toEqual(["reply", "matches"]);
  });
});

describe("book bookends in the agent's knowledge", () => {
  it("includes About Me and Next Steps", async () => {
    const { profileKnowledge } = await import("../src/shared/agentPrompt");
    const { parseProfile } = await import("../src/shared/schema");
    const raw = (await import("../profiles/bobby-daly/profile.json")).default;
    const parsed = parseProfile(raw);
    if (!parsed.ok) throw new Error("profile should parse");
    const k = profileKnowledge(parsed.profile);
    expect(k).toContain("## About me");
    expect(k).toContain("Next Steps on the Journey");
    expect(k).toContain("renewable energy policy");
  });
});

describe("museum guide persona", () => {
  it("speaks as the owner, in the first person, like the other guides", () => {
    const p = personaPrompt("docent", "Bobby");
    expect(p).not.toContain("third person");
    expect(p).toContain("Robot Bobby");
  });
});
