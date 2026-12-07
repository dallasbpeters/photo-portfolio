import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

/** A text area is as tall as its words: three rows at least, sixteen at most. */

afterEach(() => document.body.replaceChildren());

const rowsFor = async (text: string) => {
  const host = document.createElement("div");
  document.body.append(host);
  await act(() =>
    createRoot(host).render(
      <ReviewConceptElementView
        element={{ ...createConceptElement("textarea"), text }}
      />
    )
  );
  return host.querySelector("textarea")?.rows;
};

it("grows with its lines, between three and sixteen rows", async () => {
  expect(await rowsFor("")).toBe(3);
  expect(await rowsFor("a\nb\nc\nd\ne\nf")).toBe(7);
  expect(await rowsFor("x\n".repeat(40))).toBe(16);
});
