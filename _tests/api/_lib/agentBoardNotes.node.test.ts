import { expect, it, vi } from "vitest";

/** A board's notes go into an agent's task, in reading order, with frames. */

const box = { height: 100, width: 200 };
const ITEMS = [
  {
    ...box,
    body: "Home page",
    height: 800,
    id: "f1",
    kind: "frame",
    width: 1000,
    x: 0,
    y: 0,
  },
  {
    ...box,
    body: "Second note",
    config: null,
    id: "n2",
    kind: "note",
    x: 50,
    y: 300,
  },
  {
    ...box,
    body: "First note",
    config: null,
    id: "n1",
    kind: "note",
    x: 50,
    y: 50,
  },
  {
    ...box,
    body: null,
    config: {
      component: "kit-note",
      props: { text: "From a Note node", url: "https://x.test" },
    },
    id: "c1",
    kind: "component",
    x: 2000,
    y: 900,
  },
  { ...box, body: null, config: null, id: "p1", kind: "reference", x: 0, y: 0 },
];

vi.mock("../../../api/_lib/mcpBoardTools.js", () => ({
  read: () => Promise.resolve(ITEMS),
}));

const { boardNotes } = await import("../../../api/_lib/agentBoardNotes.js");

it("lists every note, top to bottom, with the frame it sits in", async () => {
  const text = await boardNotes({} as never, "board-1");
  const lines = text.split("\n");
  expect(lines[0]).toContain("They are your brief");
  expect(lines[1]).toContain('in "Home page"');
  expect(lines[1]).toContain("First note");
  expect(text.indexOf("First note")).toBeLessThan(text.indexOf("Second note"));
  // A Note node's typed words count; a picture with none is left out.
  expect(text).toContain("From a Note node");
  expect(text).not.toContain("https://x.test");
  expect(text).not.toContain("p1");
});

it("says nothing for a board with no words", async () => {
  ITEMS.splice(1);
  expect(await boardNotes({} as never, "board-1")).toBe("");
});
