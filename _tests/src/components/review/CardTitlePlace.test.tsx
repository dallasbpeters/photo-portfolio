import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { cleanElement } from "../../../../config/reviewConcept.js";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/** A card's header can stack its title under a row of badges. */

const cardWith = (leadPlace?: string) =>
  cleanElement({
    ...createConceptElement("card"),
    slots: {
      header: {
        elements: [
          { ...createConceptElement("badge"), text: "Vendor claim" },
          { ...createConceptElement("badge"), text: "IEEE Spectrum" },
        ],
        layout: "row",
        ...(leadPlace ? { leadPlace } : {}),
      },
    },
    text: "Atlas robot's new hand\nThe real news is the hand.",
  } as Parameters<typeof cleanElement>[0]);

const draw = async (card: ReturnType<typeof cardWith>) => {
  const host = document.createElement("div");
  host.style.width = "720px";
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => {
    root.render(<ReviewConceptElementView element={card} />);
    await Promise.resolve();
  });
  const title = host.querySelector("strong")?.getBoundingClientRect();
  const badges = host
    .querySelector('[data-slot="header"] > .concept-slot__items')
    ?.getBoundingClientRect();
  act(() => root.unmount());
  host.remove();
  return { badges, title };
};

it("keeps the title under the badges when the header says so", async () => {
  expect(cardWith("below").slots?.header?.leadPlace).toBe("below");
  expect(cardWith("sideways").slots?.header?.leadPlace).toBeUndefined();
  const stacked = await draw(cardWith("below"));
  expect(stacked.title?.top).toBeGreaterThanOrEqual(
    stacked.badges?.bottom ?? 0
  );
  expect(Math.round(stacked.title?.left ?? -1)).toBe(
    Math.round(stacked.badges?.left ?? 0)
  );
  const beside = await draw(cardWith());
  expect(beside.badges?.left).toBeGreaterThan(beside.title?.right ?? 0);
});
