import { expect, it } from "vitest";
import { orderedListItems } from "../../../../src/components/review/conceptListItems";

it("splits lines into items and drops blank ones", () => {
  expect(
    orderedListItems("One\r\n\n  Two  \nThree").map((i) => i.text)
  ).toEqual(["One", "Two", "Three"]);
});

it("gives repeated lines keys of their own", () => {
  const keys = orderedListItems("Same\nSame\nOther").map((i) => i.key);
  expect(new Set(keys).size).toBe(3);
});
