import { expect, it } from "vitest";
import { componentOf, wordsOf } from "../../../api/_lib/mcpBoardTools.js";

const item = (patch: Record<string, unknown>) =>
  ({ body: null, config: null, kind: "note", ...patch }) as never;

it("reads a note's body, and the words typed into a Note node's fields", () => {
  expect(wordsOf(item({ body: "Plain note" }))).toBe("Plain note");
  const node = item({
    config: {
      component: "kit-note",
      props: {
        image: "https://x.test/a.png",
        text: "The chapter opens at the desk",
        title: "Scene 1",
      },
    },
    kind: "component",
  });
  expect(wordsOf(node)).toBe("The chapter opens at the desk\nScene 1");
  expect(componentOf(node)).toBe("kit-note");
  // A component with nothing typed in has no words of its own.
  expect(
    wordsOf(item({ config: { component: "x", props: {} }, kind: "component" }))
  ).toBeNull();
});
