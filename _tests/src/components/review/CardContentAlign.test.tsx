import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { cleanElement } from "../../../../config/reviewConcept.js";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

/** Where a card's content sits when the card is taller than it. */

const draw = async (patch: Record<string, unknown>) => {
  const host = document.createElement("div");
  host.style.cssText = "width:320px;height:400px;display:grid";
  document.body.append(host);
  const root = createRoot(host);
  const button = cleanElement({
    ...createConceptElement("button"),
    text: "Choose",
  });
  const card = cleanElement({
    ...createConceptElement("card"),
    fullHeight: true,
    slots: {
      body: {
        align: "stretch",
        elements: [
          cleanElement({ ...createConceptElement("text"), text: "Includes" }),
        ],
        gap: 8,
        layout: "column",
      },
      footer: {
        align: "stretch",
        elements: [button],
        gap: 8,
        layout: "column",
      },
    },
    text: "Title\nBody",
    ...patch,
  });
  await act(async () => {
    root.render(<ReviewConceptElementView element={card} />);
    await Promise.resolve();
  });
  const article = host.querySelector<HTMLElement>(
    ".review-concepts__card-preview"
  );
  if (!article) {
    throw new Error("No card");
  }
  const box = article.getBoundingClientRect();
  const title = article.querySelector("strong")?.getBoundingClientRect();
  const action = article.querySelector("button")?.getBoundingClientRect();
  return {
    action,
    box,
    done: () => {
      act(() => root.unmount());
      host.remove();
    },
    stored: card,
    title,
  };
};

it("keeps a card's content at the top by default", async () => {
  const { box, done, stored, title, action } = await draw({});
  expect(stored.contentAlign).toBeUndefined();
  expect(box.height).toBeGreaterThan(300);
  expect((title?.top ?? 0) - box.top).toBeLessThan(40);
  expect(box.bottom - (action?.bottom ?? 0)).toBeGreaterThan(150);
  done();
});

it("sets the content at the bottom", async () => {
  const { box, done, title, action } = await draw({ contentAlign: "end" });
  expect((title?.top ?? 0) - box.top).toBeGreaterThan(150);
  expect(box.bottom - (action?.bottom ?? 0)).toBeLessThan(40);
  done();
});

it("spreads it: title at the top, footer at the bottom", async () => {
  const { box, done, title, action } = await draw({ contentAlign: "between" });
  expect((title?.top ?? 0) - box.top).toBeLessThan(40);
  expect(box.bottom - (action?.bottom ?? 0)).toBeLessThan(40);
  done();
});

it("drops an unknown alignment", () => {
  expect(
    cleanElement({ ...createConceptElement("card"), contentAlign: "sideways" })
      .contentAlign
  ).toBeUndefined();
});

it("lets a kit card's copy set its own content and text alignment", async () => {
  const { applyConceptStyle, lookOf, withOverrides } = await import(
    "../../../../config/conceptStyle.js"
  );
  const kitCard = cleanElement({ ...createConceptElement("card") });
  const style = {
    id: "s1",
    kind: "card" as const,
    look: lookOf(kitCard),
    name: "Card",
  };
  const linked = { ...kitCard, styleId: "s1" };
  const patch = { contentAlign: "end" as const, textAlign: "center" as const };
  const copy = { ...linked, ...withOverrides(linked, patch) };
  const drawn = applyConceptStyle(copy, [style]);
  expect(drawn.contentAlign).toBe("end");
  expect(drawn.textAlign).toBe("center");
});
