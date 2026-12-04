import { expect, it } from "vitest";
import {
  menuWithoutCards,
  sectionsFromStageMenu,
  withStageSections,
} from "../../config/stageSections.js";

// The viaskai Stage Menu: an opening card and three links with cards.
const props = {
  frontCard: {
    sectionInk: "#faf9f6",
    sectionText: "We turn papers into decisions.",
    sectionTitle: "Where scientific knowledge becomes decisive action",
  },
  links: [
    {
      label: "Mission",
      link: "",
      sectionInk: "#faf9f6",
      sectionTitle: "Mission",
      tint: "#0d23bd",
    },
    {
      label: "Tools",
      link: "",
      sectionCtaLabel: "Get in touch",
      sectionCtaUrl: "mailto:founder@viask.ai",
      sectionInk: "#ffffff",
      sectionTitle: "Pretext",
      tint: "#0d23bd",
    },
    {
      label: "Contact",
      link: "https://viask.ai/contact",
      sectionTitle: "Get in touch.",
      tint: "#636861",
    },
    { label: "Blog", link: "" },
  ],
};

it("makes the opening card the hero and each link's card a section at its anchor", () => {
  const made = sectionsFromStageMenu(props);
  expect(made.map((s) => [s.placement, s.anchor, s.heading])).toEqual([
    ["hero", "home", "Where scientific knowledge becomes decisive action"],
    ["section", "mission", "Mission"],
    ["section", "tools", "Pretext"],
    ["section", "contact", "Get in touch."],
  ]);
  const [, , tools] = made;
  expect(tools?.fill).toEqual({
    angle: 180,
    colors: ["#0d23bd"],
    kind: "color",
  });
  expect(tools?.headingFont?.color).toBe("#ffffff");
  expect(tools?.bodyFont?.color).toBe("#ffffff");
  expect([tools?.linkLabel, tools?.href]).toEqual([
    "Get in touch",
    "mailto:founder@viask.ai",
  ]);
});

it("points the menu's links at their sections and takes the cards out of the menu", () => {
  const made = sectionsFromStageMenu(props);
  const menu = menuWithoutCards(props, made);
  const links = menu.links as Record<string, unknown>[];
  expect(links.map((l) => l.link)).toEqual([
    "#mission",
    "#tools",
    // A link that already goes somewhere keeps going there.
    "https://viask.ai/contact",
    "",
  ]);
  expect(links[1]).toEqual({ label: "Tools", link: "#tools", tint: "#0d23bd" });
  expect(menu.frontCard).toEqual({});
});

it("replaces sections it made before, keeps the page's own, and adds no second hero", () => {
  const made = sectionsFromStageMenu(props);
  const own = {
    anchor: "terms",
    body: "",
    eyebrow: "",
    heading: "Terms",
    href: "",
    id: "own",
    linkLabel: "",
    placement: "hero" as const,
  };
  const once = withStageSections([own], made);
  expect(once.filter((s) => s.placement === "hero").map((s) => s.id)).toEqual([
    "own",
  ]);
  const twice = withStageSections(once, made);
  expect(twice).toHaveLength(once.length);
});
