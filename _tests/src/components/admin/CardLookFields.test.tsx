import "../../../../src/index.css";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { page } from "vitest/browser";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import {
  cleanElement,
  type ReviewConceptElement,
} from "../../../../config/reviewConcept.js";
import { ConfirmProvider } from "../../../../src/components/admin/ConfirmProvider";
import { ReviewConceptElementFields } from "../../../../src/components/admin/ReviewConceptElementFields";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

let latest: ReviewConceptElement | null = null;

function Harness() {
  const [element, set] = useState(
    cleanElement({ ...createConceptElement("card"), text: "Title\nBody" })
  );
  latest = element;
  return (
    <ConfirmProvider>
      <ReviewConceptElementFields
        element={element}
        initiallyOpen
        onChange={(patch) => set(cleanElement({ ...element, ...patch }))}
      />
      <ReviewConceptElementView element={element} />
    </ConfirmProvider>
  );
}

it("sets a card's gradient from its fields, and draws it", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<Harness />);
    await Promise.resolve();
  });
  await page.getByRole("combobox", { name: "Card gradient" }).click();
  await page.getByRole("option", { name: "Linear gradient" }).click();
  await expect.poll(() => latest?.cardLook?.fill?.kind).toBe("linear");
  const card = host.querySelector<HTMLElement>(
    ".review-concepts__card-preview"
  );
  expect(card?.style.background).toContain("linear-gradient");
  act(() => root.unmount());
  host.remove();
});

it("keeps a linked card's own gradient and media, set over its kit style", async () => {
  const { styleElement } = await import("../../../../config/conceptStyle.js");
  const card = cleanElement({
    ...createConceptElement("card"),
    cardLook: {
      fill: { angle: 45, colors: ["#ff0000", "#0000ff"], kind: "linear" },
      media: { placement: "top", url: "https://x.test/a.jpg" },
    },
    // Set on the card itself: its own, over the style's (withOverrides).
    overrides: ["cardLook"],
    styleId: "kit-card",
  });
  const styled = styleElement(card, [
    {
      id: "kit-card",
      kind: "card",
      look: { ...createConceptElement("card"), background: "#eeeeee" },
      name: "Card",
    },
  ] as never);
  expect(styled.cardLook?.fill?.kind).toBe("linear");
  expect(styled.cardLook?.media?.url).toBe("https://x.test/a.jpg");
});

it("takes any CSS color for a gradient, transparent and oklch too", () => {
  const card = cleanElement({
    ...createConceptElement("card"),
    cardLook: {
      fill: {
        angle: 90,
        colors: ["transparent", "oklch(0.7 0.1 250)", "var(--kit-a, #ff0000)"],
        kind: "linear",
      },
    },
  });
  expect(card.cardLook?.fill?.colors).toHaveLength(3);
  expect(
    cleanElement({
      ...createConceptElement("card"),
      cardLook: {
        fill: { colors: ["red;}body{x", "#fff"], kind: "linear" },
      },
    }).cardLook
  ).toBeUndefined();
});

it("carries a kit card style's gradient to every card that follows it", async () => {
  const { styleElement } = await import("../../../../config/conceptStyle.js");
  const fill = { angle: 45, colors: ["#ff0000", "#0000ff"], kind: "linear" };
  const styled = styleElement(
    cleanElement({ ...createConceptElement("card"), styleId: "kit-card" }),
    [
      {
        id: "kit-card",
        kind: "card",
        look: { ...createConceptElement("card"), cardLook: { fill } },
        name: "Card",
      },
    ] as never
  );
  expect(styled.cardLook?.fill).toEqual(fill);
});
