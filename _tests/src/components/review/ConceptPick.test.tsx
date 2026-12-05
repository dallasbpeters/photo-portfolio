import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { cleanElement } from "../../../../config/reviewConcept.js";
import { ElementPickContext } from "../../../../src/components/review/pageLayers";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

/** A card with a picture in its body, drawn on or off the builder's canvas. */
const imageWidth = async (pickable: boolean) => {
  const host = document.createElement("div");
  host.style.width = "600px";
  document.body.append(host);
  const root = createRoot(host);
  const picture = cleanElement({
    ...createConceptElement("image"),
    id: "picture",
    imageUrl: "https://example.com/picture.png",
  });
  const card = cleanElement({
    ...createConceptElement("card"),
    slots: { body: { elements: [picture] } },
    text: "Title\nBody",
  });
  act(() =>
    root.render(
      <ElementPickContext.Provider value={pickable}>
        <ReviewConceptElementView element={card} />
      </ElementPickContext.Provider>
    )
  );
  await new Promise((r) => setTimeout(r, 300));
  const img = host.querySelector("img") as HTMLElement;
  const marked = host.querySelector('[data-element-id="picture"]');
  const { width } = img.getBoundingClientRect();
  act(() => root.unmount());
  host.remove();
  return { marked: Boolean(marked), width };
};

it("marks an item for picking on the builder's canvas without changing its size", async () => {
  const page = await imageWidth(false);
  const builder = await imageWidth(true);
  expect(page.marked).toBe(false);
  expect(builder.marked).toBe(true);
  // Laid out exactly as on the published page.
  expect(builder.width).toBe(page.width);
});
