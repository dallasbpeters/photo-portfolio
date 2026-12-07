import { describe, expect, it } from "vitest";
import {
  type AssetAgent,
  cleanAgent,
  cleanSkill,
  directedSkill,
  isDue,
  parseSkillReply,
  skillPrompt,
} from "../../config/assetSkills.js";

/**
 * Skills and agents: what Claude sends back is read into one kind of result,
 * and an agent runs when its schedule says, not before.
 */

describe("a skill's reply", () => {
  it("reads tags, tidied, from a reply with prose around it", () => {
    expect(
      parseSkillReply("tags", 'Sure! {"tags": [" Moody ", "sky", 3]} done')
    ).toEqual({ kind: "tags", tags: ["moody", "sky"] });
  });

  it("reads a check as pass or fail, with its reason", () => {
    expect(
      parseSkillReply("check", '{"pass": false, "reason": "Watermark."}')
    ).toEqual({ kind: "check", pass: false, reason: "Watermark." });
    expect(parseSkillReply("check", '{"reason": "?"}')).toBeNull();
  });

  it("reads written words, and refuses what isn't JSON", () => {
    expect(parseSkillReply("alt", '{"text": "A cloud."}')).toEqual({
      kind: "text",
      text: "A cloud.",
    });
    expect(parseSkillReply("title", "no json here")).toBeNull();
  });

  it("asks with the instruction and what the library knows", () => {
    const prompt = skillPrompt(
      { instruction: "Tag it.", output: "tags" },
      { tags: ["logo"], title: "Mark" }
    );
    expect(prompt).toContain("Tag it.");
    expect(prompt).toContain("logo");
    expect(prompt).toContain('"tags"');
  });
});

describe("saving", () => {
  it("keeps a whole skill and refuses a half one", () => {
    expect(
      cleanSkill({ instruction: " Tag. ", name: " T ", output: "tags" })
    ).toEqual({ instruction: "Tag.", name: "T", output: "tags" });
    expect(
      cleanSkill({ instruction: "x", name: "y", output: "poem" })
    ).toBeNull();
  });

  it("keeps an agent, with no view meaning the whole library", () => {
    expect(
      cleanAgent({ name: "A", schedule: "weekly", skillId: "s1", viewId: "" })
    ).toEqual({
      enabled: true,
      name: "A",
      prompt: "",
      schedule: "weekly",
      skillId: "s1",
      target: null,
      viewId: null,
    });
  });
});

describe("when an agent runs", () => {
  const agent = (over: Partial<AssetAgent>): AssetAgent => ({
    enabled: true,
    id: "a",
    lastRunAt: null,
    lastSummary: null,
    name: "A",
    prompt: "",
    schedule: "daily",
    skillId: "s",
    viewId: null,
    ...over,
  });
  const now = new Date("2026-12-10T13:00:00Z");

  it("runs the first time, then once a day or a week", () => {
    expect(isDue(agent({}), now)).toBe(true);
    expect(isDue(agent({ lastRunAt: "2026-12-09T13:05:00Z" }), now)).toBe(true);
    expect(isDue(agent({ lastRunAt: "2026-12-10T08:00:00Z" }), now)).toBe(
      false
    );
    expect(
      isDue(
        agent({ lastRunAt: "2026-12-06T13:00:00Z", schedule: "weekly" }),
        now
      )
    ).toBe(false);
  });

  it("never runs on its own when off or manual", () => {
    expect(isDue(agent({ enabled: false }), now)).toBe(false);
    expect(isDue(agent({ schedule: "manual" }), now)).toBe(false);
  });
});

it("keeps a task agent's target only in its known forms", () => {
  const base = { name: "A", schedule: "daily", skillId: "s" };
  expect(cleanAgent({ ...base, target: "board:abc-123" })?.target).toBe(
    "board:abc-123"
  );
  expect(cleanAgent({ ...base, target: "page:about" })?.target).toBe(
    "page:about"
  );
  expect(cleanAgent({ ...base, target: "drop table" })?.target).toBeNull();
});

describe("an agent's prompt", () => {
  it("is saved trimmed, and directs the skill after its own instruction", () => {
    const saved = cleanAgent({
      name: "A",
      prompt: "  Only the hero section.  ",
      schedule: "manual",
      skillId: "s1",
    });
    expect(saved?.prompt).toBe("Only the hero section.");
    const skill = { id: "s1", instruction: "Tidy the page.", name: "Tidy" };
    const directed = directedSkill(skill, saved?.prompt ?? "");
    expect(directed.instruction.startsWith("Tidy the page.")).toBe(true);
    expect(directed.instruction).toContain("Only the hero section.");
    expect(directed.id).toBe("s1");
  });

  it("leaves the skill as written when the prompt is empty", () => {
    const skill = { instruction: "Tag it." };
    expect(directedSkill(skill, "   ")).toBe(skill);
  });
});
