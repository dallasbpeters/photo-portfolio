import "../../../../src/components/review/stageCard.css";
import { expect, it } from "vitest";
import { STAGE_MODULE_PATH } from "../../../../config/stageHeader.js";
import { stageCardMarkup } from "../../../../src/components/review/stageCardMarkup";

/** A card centred on desktop, left on phone, drawn in a box `width` wide. */
const cardAt = (width: number) => {
  const cards = stageCardMarkup({
    name: "Stage header",
    props: {
      links: [
        {
          label: "Work",
          sectionAlignPhone: "left",
          sectionAlignTablet: "same",
          sectionBodyFont: { textAlign: "center" },
          sectionText: "Body words",
          sectionTitle: "Title words",
          sectionTitleFont: { textAlign: "center" },
        },
      ],
    },
    url: `https://app.example.com${STAGE_MODULE_PATH}`,
  });
  const host = document.createElement("div");
  host.className = "site-stage-front";
  host.style.cssText = `position:relative;width:${width}px;height:400px`;
  host.innerHTML = cards?.items[0] ?? "";
  document.body.append(host);
  const look = (selector: string) =>
    getComputedStyle(host.querySelector(selector) as Element);
  const result = {
    body: look("p").textAlign,
    justify: look(".stage-card-content").justifyItems,
    title: look("h2").textAlign,
  };
  host.remove();
  return result;
};

it("lines a menu card's words up its own way on a phone", () => {
  expect(cardAt(1200)).toEqual({
    body: "center",
    justify: "center",
    title: "center",
  });
  // Tablet is "Same as desktop".
  expect(cardAt(800)).toEqual({
    body: "center",
    justify: "center",
    title: "center",
  });
  expect(cardAt(390)).toEqual({
    body: "left",
    justify: "start",
    title: "left",
  });
});

it("adds no attribute for Same as desktop", () => {
  const cards = stageCardMarkup({
    name: "Stage header",
    props: {
      links: [{ sectionAlignPhone: "same", sectionTitle: "T" }],
    },
    url: `https://app.example.com${STAGE_MODULE_PATH}`,
  });
  expect(cards?.items[0]).not.toContain("data-align-");
});

it("centres a card's blocks while its words stay left, on every width", () => {
  const cards = stageCardMarkup({
    name: "Stage header",
    props: {
      links: [
        {
          sectionAlignPhone: "left",
          sectionBlock: "center",
          sectionText: "Body words",
          sectionTitle: "Title words",
          sectionTitleFont: { textAlign: "left" },
        },
      ],
    },
    url: `https://app.example.com${STAGE_MODULE_PATH}`,
  });
  for (const width of [1200, 390]) {
    const host = document.createElement("div");
    host.className = "site-stage-front";
    host.style.cssText = `position:relative;width:${width}px;height:400px`;
    host.innerHTML = cards?.items[0] ?? "";
    document.body.append(host);
    const article = host.querySelector(".stage-card-content") as Element;
    expect(getComputedStyle(article).justifyItems).toBe("center");
    expect(
      getComputedStyle(host.querySelector("h2") as Element).textAlign
    ).toBe("left");
    host.remove();
  }
});

it("centres a centred body on the card, though it is narrower than the card", () => {
  const cards = stageCardMarkup({
    name: "Stage header",
    props: {
      links: [
        {
          label: "Work",
          sectionBodyFont: { textAlign: "center" },
          sectionText: "AI tools for life science workers.",
          sectionTitle:
            "A title long enough to set the column to its full width",
          sectionTitleFont: { textAlign: "center" },
        },
      ],
    },
    url: `https://app.example.com${STAGE_MODULE_PATH}`,
  });
  const host = document.createElement("div");
  host.className = "site-stage-front";
  host.style.cssText = "position:relative;width:1800px;height:600px";
  host.innerHTML = cards?.items[0] ?? "";
  document.body.append(host);
  const middle = (el: Element | null) => {
    const r = el?.getBoundingClientRect();
    return (r?.left ?? 0) + (r?.width ?? 0) / 2;
  };
  const copy = host.querySelector(".stage-card-copy");
  const body = host.querySelector("p");
  // Its reading width is narrower than the column, yet its middle is the column's.
  expect(body?.getBoundingClientRect().width ?? 0).toBeLessThan(
    copy?.getBoundingClientRect().width ?? 0
  );
  expect(Math.abs(middle(body) - middle(copy))).toBeLessThan(2);
  host.remove();
});
