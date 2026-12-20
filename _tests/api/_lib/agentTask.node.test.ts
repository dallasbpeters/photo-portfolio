import { expect, it } from "vitest";
import { isLastStep, reportOf, taskPrompt } from "../../../api/_lib/agentTask";
import { SITE_TOOLS } from "../../../api/_lib/mcpTools";
import {
  isTaskSkill,
  TASK_MAX_STEPS,
  TASK_SPEND_CENTS,
} from "../../../config/assetSkills";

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

it("reports what a run did even when it stopped before writing a report", () => {
  expect(reportOf("Added three sections.", [])).toBe("Added three sections.");
  expect(
    reportOf("", [
      { toolName: "read_board" },
      { toolName: "add_page_section" },
      { toolName: "add_page_section" },
    ])
  ).toBe(
    "Stopped at its limit before writing a report. It did: read_board, add_page_section ×2."
  );
  expect(reportOf("  ", [])).toContain("before doing anything");
});

it("keeps the last step for the report, by count or by money", () => {
  expect(isLastStep(0, 0)).toBe(false);
  expect(isLastStep(TASK_MAX_STEPS - 2, 0)).toBe(false);
  expect(isLastStep(TASK_MAX_STEPS - 1, 0)).toBe(true);
  // One costly step can pass the whole limit: the report step still comes.
  expect(isLastStep(8, TASK_SPEND_CENTS - 15)).toBe(true);
  expect(isLastStep(8, TASK_SPEND_CENTS + 40)).toBe(true);
  expect(isLastStep(8, TASK_SPEND_CENTS - 16)).toBe(false);
});
