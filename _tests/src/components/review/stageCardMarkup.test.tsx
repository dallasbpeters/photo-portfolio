import { expect, it } from "vitest";
import { STAGE_MODULE_PATH } from "../../../../config/stageHeader.js";
import { stageCardMarkup } from "../../../../src/components/review/stageCardMarkup";

it("draws the components in a menu card's slot, in the slot's layout", () => {
  const cards = stageCardMarkup({
    name: "Stage header",
    props: {
      links: [
        {
          label: "Work",
          sectionSlot: {
            elements: [
              { id: "a", kind: "button", text: "First" },
              { id: "b", kind: "button", text: "Second" },
            ],
            layout: "row",
          },
        },
        { label: "About" },
      ],
    },
    url: `https://app.example.com${STAGE_MODULE_PATH}`,
  });
  const html = cards?.items[0] ?? "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  const items = doc.querySelector(".stage-card-slot .concept-slot__items");
  expect(items?.getAttribute("data-direction")).toBe("row");
  expect(items?.textContent).toContain("First");
  expect(items?.textContent).toContain("Second");
  expect(cards?.items[1]).toBe("");
});

it("draws the menu's own slots as markup for the published page", () => {
  const cards = stageCardMarkup({
    name: "Stage header",
    props: {
      endSlot: { elements: [{ id: "e", kind: "button", text: "Book" }] },
      panelBottomSlot: {
        elements: [{ id: "p", kind: "button", text: "Say hello" }],
        layout: "row",
      },
    },
    url: `https://app.example.com${STAGE_MODULE_PATH}`,
  });
  expect(cards?.slots?.end).toContain("Book");
  expect(cards?.slots?.panelBottom).toContain("Say hello");
  expect(cards?.slots?.panelBottom).toContain('class="stm-slot-body"');
  expect(cards?.slots?.start).toBeUndefined();
});

it("shrinks a card's set title and body sizes to fit a narrow page", () => {
  const cards = stageCardMarkup({
    name: "Stage header",
    props: {
      frontCard: {
        sectionBodyFont: { fontSize: "2rem" },
        sectionText: "Body",
        sectionTitle: "Where scientific knowledge",
        sectionTitleFont: { fontSize: 120 },
      },
    },
    url: `https://app.example.com${STAGE_MODULE_PATH}`,
  });
  expect(cards?.front).toContain("font-size:min(120px,14cqi)");
  expect(cards?.front).toContain("font-size:min(2rem,6cqi)");
});

it("shows a card's Studio background in place of its card image", () => {
  const cards = stageCardMarkup({
    name: "Stage header",
    props: {
      frontCard: {
        sectionImage: "https://example.com/photo.jpg",
        sectionStudio: {
          tool: "mesh",
          url: "https://example.com/studio.png",
          values: { seed: 3 },
        },
        sectionTitle: "Hello",
      },
    },
    url: `https://app.example.com${STAGE_MODULE_PATH}`,
  });
  expect(cards?.front).toContain("studio.png");
  expect(cards?.front).not.toContain("photo.jpg");
});

it("makes a linked button in a card's slot a real link", () => {
  const cards = stageCardMarkup({
    name: "Stage header",
    props: {
      frontCard: {
        sectionSlot: {
          elements: [
            {
              href: "https://example.com/book",
              id: "b",
              kind: "button",
              newTab: true,
              text: "Book a call",
            },
          ],
        },
      },
    },
    url: `https://app.example.com${STAGE_MODULE_PATH}`,
  });
  const doc = new DOMParser().parseFromString(cards?.front ?? "", "text/html");
  const link = doc.querySelector<HTMLAnchorElement>(
    'a[href="https://example.com/book"]'
  );
  expect(link?.textContent).toContain("Book a call");
  expect(link?.target).toBe("_blank");
  // The button is drawn inside the link, not as a second control.
  expect(link?.querySelector("button")).toBeNull();
});

it("puts a card's centered words in the middle of the card", () => {
  const card = (textAlign: string) =>
    stageCardMarkup({
      name: "Stage header",
      props: {
        frontCard: {
          sectionTitle: "Where knowledge acts",
          sectionTitleFont: { textAlign },
        },
      },
      url: `https://app.example.com${STAGE_MODULE_PATH}`,
    })?.front ?? "";
  expect(card("center")).toContain("--card-justify:center");
  expect(card("right")).toContain("--card-justify:end");
  expect(card("left")).not.toContain("--card-justify");
});

it("paints a card's own background color", () => {
  const front =
    stageCardMarkup({
      name: "Stage header",
      props: { frontCard: { sectionFill: "#1028c0", sectionTitle: "Hi" } },
      url: `https://app.example.com${STAGE_MODULE_PATH}`,
    })?.front ?? "";
  expect(front).toContain("background-color:#1028c0");
});
