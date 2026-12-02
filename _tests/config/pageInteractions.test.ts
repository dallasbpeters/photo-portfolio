import { expect, it } from "vitest";
import { cleanInteractions } from "../../config/pageInteractions.js";

it("keeps rules between layers the page has, and drops the rest", () => {
  const ids = new Set(["button", "menu"]);
  expect(
    cleanInteractions(
      {
        hidden: ["menu", "menu", "gone"],
        rules: [
          {
            action: "variant",
            delay: 250.4,
            id: "r1",
            on: "click",
            source: "button",
            target: "menu",
            variant: 2,
          },
          {
            action: "show",
            id: "r2",
            on: "hover",
            source: "x",
            target: "menu",
          },
          {
            action: "fly",
            id: "r3",
            on: "click",
            source: "button",
            target: "menu",
          },
          {
            action: "toggle",
            id: "r4",
            on: "inView",
            source: "button",
            target: "button",
            variant: 3,
          },
        ],
      },
      ids
    )
  ).toEqual({
    hidden: ["menu"],
    rules: [
      {
        action: "variant",
        delay: 250,
        id: "r1",
        on: "click",
        source: "button",
        target: "menu",
        variant: 2,
      },
      {
        action: "toggle",
        id: "r4",
        on: "inView",
        source: "button",
        target: "button",
      },
    ],
  });
  expect(cleanInteractions({ rules: [] }, ids)).toBeUndefined();
  expect(cleanInteractions(null, ids)).toBeUndefined();
});
