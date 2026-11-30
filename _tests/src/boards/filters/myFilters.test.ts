import { expect, it } from "vitest";
import { filterStack } from "../../../../src/boards/filters/filterModel";
import { savedFilterOf } from "../../../../src/boards/filters/myFilters";

const preset = (values: Record<string, unknown>) => ({
  id: "p1",
  name: "Night Riso",
  tool: "board-filter",
  updatedAt: "2026-11-29T00:00:00.000Z",
  values: values as never,
});

it("rebuilds a saved filter from its library filter, with your settings", () => {
  const def = savedFilterOf(preset({ base: "risoprint", dots: 140, mix: 0.6 }));
  expect(def?.name).toBe("Night Riso");
  expect(def?.base).toBe("risoprint");
  expect(def?.id).toBe("mine-p1");
  // Your setting is the saved filter's default, and reaches the stack.
  expect(def?.controls.find((c) => c.key === "dots")?.default).toBe(140);
  const stack = def ? filterStack(def, { id: def.id, values: {} }) : null;
  expect(JSON.stringify(stack)).toContain('"frequency":140');
});

it("drops a saved filter whose library filter is gone", () => {
  expect(savedFilterOf(preset({ base: "no-such-filter" }))).toBeNull();
  expect(savedFilterOf(preset({}))).toBeNull();
});
