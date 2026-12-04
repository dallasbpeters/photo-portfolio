import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import {
  cleanElement,
  type ReviewConceptElement,
} from "../../../../config/reviewConcept.js";
import { ReviewConceptElementFields } from "../../../../src/components/admin/ReviewConceptElementFields";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement("div");
  host.style.width = "480px";
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const rgb = (hex: string) => {
  const probe = document.createElement("i");
  probe.style.color = hex;
  document.body.append(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
};

const card = (patch: Partial<ReviewConceptElement> = {}) =>
  cleanElement({
    ...createConceptElement("card"),
    bodySize: 14,
    color: "#333333",
    fontFamily: "sans",
    fontSize: 28,
    lineHeight: 1.6,
    text: "Pricing\nPlans for every team.",
    ...patch,
  });

it("keeps a card's title type, and drops what is not well formed", () => {
  const kept = card({
    titleColor: "#aa2200",
    titleLineHeight: 1.1,
    titleTypeface: { fontFamily: "serif" },
  });
  expect(kept.titleColor).toBe("#aa2200");
  expect(kept.titleLineHeight).toBe(1.1);
  expect(kept.titleTypeface?.fontFamily).toBe("serif");
  const odd = card({
    titleColor: "red; x" as string,
    titleLineHeight: "big" as never,
    titleTypeface: { fontFamily: "nope" as never },
  });
  expect(odd.titleColor).toBeUndefined();
  expect(odd.titleLineHeight).toBeUndefined();
  // An unknown face falls back to the plain sans, as the card's own does.
  expect(odd.titleTypeface?.fontFamily).toBe("sans");
});

it("draws the title and the body each in their own type", () => {
  act(() =>
    root.render(
      <ReviewConceptElementView
        element={card({
          titleColor: "#aa2200",
          titleLineHeight: 1.1,
          titleTypeface: { fontFamily: "serif" },
          titleWeight: 600,
        })}
      />
    )
  );
  const title = getComputedStyle(host.querySelector("strong") as HTMLElement);
  const body = getComputedStyle(host.querySelector("p") as HTMLElement);
  expect(title.color).toBe(rgb("#aa2200"));
  expect(body.color).toBe(rgb("#333333"));
  expect(title.fontFamily).not.toBe(body.fontFamily);
  expect(title.fontFamily.toLowerCase()).toContain("serif");
  expect(title.fontSize).toBe("28px");
  expect(body.fontSize).toBe("14px");
  expect(Number.parseFloat(title.lineHeight)).toBeCloseTo(28 * 1.1);
  expect(Number.parseFloat(body.lineHeight)).toBeCloseTo(14 * 1.6);
  expect(Number(title.fontWeight)).toBe(600);
});

it("draws the title in the body's type where it has none of its own", () => {
  act(() => root.render(<ReviewConceptElementView element={card()} />));
  const title = getComputedStyle(host.querySelector("strong") as HTMLElement);
  const body = getComputedStyle(host.querySelector("p") as HTMLElement);
  expect(title.color).toBe(body.color);
  expect(title.fontFamily).toBe(body.fontFamily);
});

it("puts a card's type in a Title group and a Body group", async () => {
  const patches: Partial<ReviewConceptElement>[] = [];
  act(() =>
    root.render(
      <ReviewConceptElementFields
        element={card()}
        onChange={(patch) => patches.push(patch)}
        onDuplicate={() => undefined}
        onRemove={() => undefined}
        showAllProps
      />
    )
  );
  const groups = [...host.querySelectorAll(".review-concepts__group-name")].map(
    (g) => g.textContent?.trim()
  );
  expect(groups).toContain("Title");
  expect(groups).toContain("Body");
  for (const label of [
    "Title typeface",
    "Title size",
    "Title weight",
    "Title line height",
    "Title color",
    "Body typeface",
    "Body size",
    "Body weight",
    "Line height",
    "Body color",
  ]) {
    expect(
      host.querySelector(`[aria-label="${label}"]`) ??
        [...host.querySelectorAll("label, span")].find(
          (l) => l.textContent?.trim() === label
        ),
      label
    ).toBeTruthy();
  }
  const lead = host.querySelector(
    '[aria-label="Title line height"]'
  ) as HTMLInputElement;
  await userEvent.fill(lead, "1.1");
  expect(patches.some((p) => p.titleLineHeight === 1.1)).toBe(true);
});
