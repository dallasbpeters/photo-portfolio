import { expect, it } from "vitest";
import { taskPrompt } from "../../../api/_lib/agentTask";
import { SITE_TOOLS } from "../../../api/_lib/mcpTools";
import { isTaskSkill } from "../../../config/assetSkills";

/** A task skill: told what to do, with every tool the MCP has. */

it("gives the task its instruction, the date and its files", () => {
  const prompt = taskPrompt(
    { instruction: "Tag every approved photo by its season.", name: "Seasons" },
    ["https://blob.example/a.jpg"],
    "2026-12-06"
  );
  expect(prompt).toContain("Today is 2026-12-06");
  expect(prompt).toContain('"Seasons"');
  expect(prompt).toContain("Tag every approved photo by its season.");
  expect(prompt).toContain("- https://blob.example/a.jpg");
  expect(taskPrompt({ instruction: "x", name: "y" }, [], "d")).not.toContain(
    "Work on these"
  );
});

it("knows a task skill, and gives the MCP and tasks the Library tools", () => {
  expect(isTaskSkill({ output: "actions" })).toBe(true);
  expect(isTaskSkill({ output: "tags" })).toBe(false);
  const names = SITE_TOOLS.map((t) => t.name);
  for (const name of [
    "library_list",
    "library_update",
    "list_collections",
    "look_at_picture",
  ]) {
    expect(names).toContain(name);
  }
  expect(new Set(names).size).toBe(names.length);
});

it("tells a task agent what it works on", () => {
  const prompt = taskPrompt(
    { instruction: "Tidy it.", name: "Tidy" },
    [],
    "2026-12-06",
    "board:abc-123"
  );
  expect(prompt).toContain("Work on the board abc-123.");
});
