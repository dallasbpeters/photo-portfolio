import { expect, it } from "vitest";
import { isVisitorText, withAllTextOpen } from "../../config/visitorText";

it("opens every text that has words, and leaves the rest as they are", () => {
  const items = [
    { body: "Our plan for the year", config: null, id: "t", kind: "text" },
    { body: "  ", config: null, id: "empty", kind: "text" },
    { body: "", config: null, id: "f", kind: "frame" },
    {
      body: "Jo",
      config: { visitorEdit: true, visitorLabel: "Name" },
      id: "named",
      kind: "text",
    },
  ];
  const open = withAllTextOpen(items);
  expect(open.filter(isVisitorText).map((i) => i.id)).toEqual(["t", "named"]);
  const labels = open.map(
    (i) => (i.config as { visitorLabel?: string } | null)?.visitorLabel
  );
  expect(labels[0]).toBe("Our plan for the");
  expect(labels[3]).toBe("Name");
  expect(open[1]).toBe(items[1]);
});
