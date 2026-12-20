import { expect, it } from "vitest";
import {
  openCount,
  openToClients,
  withWords,
} from "../../../../src/components/client/deckWords";
import type { BoardItem } from "../../../../src/types";

const layer = (id: string, kind: string, more: Partial<BoardItem> = {}) =>
  ({ body: "", config: null, id, kind, ...more }) as BoardItem;

it("opens every text with words to clients, named by its job", () => {
  const items = openToClients(
    [
      layer("a", "text", { body: "Sam", config: { copyRole: "headline" } }),
      layer("b", "text", { body: "sam@acme.example\n555" }),
      layer("c", "text", { body: "  " }),
      layer("d", "reference", { body: "logo" }),
    ],
    { contact: "Contact lines", headline: "Name" }
  );
  expect(openCount(items)).toBe(2);
  expect(items[0]?.config).toMatchObject({
    copyRole: "headline",
    visitorEdit: true,
    visitorLabel: "Name",
  });
  expect(items[1]?.config).toMatchObject({ visitorLabel: "Contact lines" });
  expect(items[3]?.config).toBeNull();
});

it("puts a copy's words only in the layers opened for them", () => {
  const items = [
    layer("a", "text", { body: "Sam", config: { visitorEdit: true } }),
    layer("b", "text", { body: "Fixed" }),
    layer("c", "reference", { body: "", config: { visitorEdit: true } }),
  ];
  const drawn = withWords(items, { a: "Kim", b: "Hacked", c: "x" });
  expect(drawn.map((item) => item.body)).toEqual(["Kim", "Fixed", ""]);
});
