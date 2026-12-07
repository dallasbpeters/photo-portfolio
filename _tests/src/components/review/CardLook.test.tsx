import "../../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { cleanCardLook } from "../../../../config/cardLook.js";
import { createConceptElement } from "../../../../config/conceptDefaults.js";
import { cleanElement } from "../../../../config/reviewConcept.js";
import { ReviewConceptElementView } from "../../../../src/components/review/ReviewConceptElementView";

const PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";

const draw = async (look: unknown) => {
  const host = document.createElement("div");
  host.style.width = "400px";
  document.body.append(host);
  const root = createRoot(host);
  const card = cleanElement({
    ...createConceptElement("card"),
    cardLook: look,
    text: "Title\nBody",
  });
  await act(async () => {
    root.render(<ReviewConceptElementView element={card} />);
    await Promise.resolve();
  });
  const article = host.querySelector<HTMLElement>(
    ".review-concepts__card-preview"
  );
  return {
    article,
    done: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
};

it("keeps a sound card look and drops what is not", () => {
  expect(
    cleanCardLook({
      fill: { angle: 90, colors: ["#ff0000", "#0000ff"], kind: "linear" },
      media: { placement: "sideways", url: "javascript:alert(1)" },
      ring: { colors: ["#ff0000"], show: "always" },
    })
  ).toEqual({
    fill: { angle: 90, colors: ["#ff0000", "#0000ff"], kind: "linear" },
  });
  expect(
    cleanCardLook({ media: { url: "https://x.test/a.mp4" } })?.media
  ).toMatchObject({ kind: "video", placement: "top" });
  expect(cleanCardLook({})).toBeUndefined();
});

it("fills a card with a gradient and rings it with a turning one", async () => {
  const { article, done } = await draw({
    fill: { angle: 90, colors: ["#ff0000", "#0000ff"], kind: "linear" },
    ring: {
      colors: ["#00ff00", "#ff00ff"],
      show: "always",
      spin: 3,
      width: 3,
    },
  });
  expect(article?.style.background).toContain("linear-gradient(90deg");
  // Inside the border only, so it never shows, repeated, under the border.
  const drawn = getComputedStyle(article as HTMLElement);
  expect(drawn.backgroundClip).toBe("padding-box");
  expect(drawn.backgroundOrigin).toBe("padding-box");
  expect(article?.dataset.ring).toBe("always");
  expect(article?.dataset.ringSpin).toBe("");
  const ring = getComputedStyle(article as HTMLElement, "::before");
  expect(ring.backgroundImage).toContain("conic-gradient");
  expect(ring.animationName).toBe("card-ring-turn");
  done();
});

it("shows a hover ring only under the pointer", async () => {
  const { article, done } = await draw({
    ring: { colors: ["#00ff00", "#ff00ff"], show: "hover", spin: 0, width: 2 },
  });
  expect(getComputedStyle(article as HTMLElement, "::before").opacity).toBe(
    "0"
  );
  expect(article?.dataset.ringSpin).toBeUndefined();
  done();
});

it("puts a picture across a card's top, out to its edges, or behind its words", async () => {
  const top = await draw({
    media: { height: 120, placement: "top", url: `/${PIXEL}` },
  });
  const media = top.article?.querySelector<HTMLElement>(".card-media");
  expect(media?.dataset.placement).toBe("top");
  expect(media?.getBoundingClientRect().height).toBe(120);
  // Out to the card's edges: as wide as the card inside its border.
  expect(media?.getBoundingClientRect().width).toBeCloseTo(
    top.article?.clientWidth ?? 0,
    0
  );
  top.done();
  const behind = await draw({
    media: { dim: 50, placement: "background", url: `/${PIXEL}` },
  });
  const layer = behind.article?.querySelector<HTMLElement>(".card-media");
  expect(getComputedStyle(layer as HTMLElement).position).toBe("absolute");
  expect(behind.article?.textContent).toContain("Title");
  behind.done();
});

it("rounds a card's top picture to the curve inside its border", async () => {
  const { article, done } = await draw({
    media: { height: 120, placement: "top", url: `/${PIXEL}` },
  });
  const media = article?.querySelector<HTMLElement>(".card-media");
  const card = getComputedStyle(article as HTMLElement);
  const outer = Number.parseFloat(card.borderTopLeftRadius);
  const border = Number.parseFloat(card.borderTopWidth);
  expect(
    Number.parseFloat(
      getComputedStyle(media as HTMLElement).borderTopLeftRadius
    )
  ).toBe(Math.max(0, outer - border));
  done();
});
