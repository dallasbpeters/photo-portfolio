import { expect, it } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import {
  cleanPageDesign,
  type PageDesign,
  pageAt,
} from "../../config/pageDesign.js";
import { cleanLink, cleanRoute, slugify } from "../../config/pageRoute.js";
import { pageHrefFor, pagePath, settleRoutes } from "../../config/sitePaths.js";

const twoElementPage = (): PageDesign => {
  const heading = { ...createConceptElement("text"), text: "Studio" };
  const button = { ...createConceptElement("button"), text: "Contact" };
  return {
    boxes: {
      [heading.id]: { height: 80, width: 720, x: 360, y: 40 },
      [button.id]: { height: 48, width: 160, x: 1200, y: 200 },
    },
    concept: { ...createConcept(), elements: [heading, button] },
    height: 900,
    kitId: null,
    version: 1,
    width: 1440,
  };
};

it("turns a title into a slug", () => {
  expect(slugify("About the Studio!")).toBe("about-the-studio");
  expect(slugify("  --  ")).toBe("");
});

it("keeps a route and fills its slug from loose text", () => {
  expect(cleanRoute({ slug: "Work & Play", title: "Work" })).toEqual({
    description: "",
    home: false,
    slug: "work-play",
    title: "Work",
  });
  expect(cleanRoute({ slug: "!!!" })).toBeNull();
});

it("never keeps a link that could run script", () => {
  expect(cleanLink({ kind: "url", url: "javascript:alert(1)" })).toBeNull();
  expect(cleanLink({ kind: "url", url: "data:text/html,hi" })).toBeNull();
  expect(cleanLink({ kind: "url", url: "https://example.com/a" })).toEqual({
    kind: "url",
    url: "https://example.com/a",
  });
  expect(cleanLink({ email: "a@b.co", kind: "email" })).toEqual({
    email: "a@b.co",
    kind: "email",
  });
  expect(cleanLink({ kind: "page", slug: "Not A Slug" })).toBeNull();
});

it("keeps route, links and breakpoints through the frame cleaner", () => {
  const page = twoElementPage();
  const [heading, button] = page.concept.elements;
  const clean = cleanPageDesign({
    ...page,
    breakpoints: {
      phone: {
        boxes: { [heading.id]: { height: 60, width: 9999, x: 16, y: 24 } },
        hidden: [button.id, "nobody"],
      },
      watch: { hidden: [] },
    },
    links: {
      [button.id]: { kind: "page", slug: "contact" },
      nobody: { kind: "page", slug: "contact" },
    },
    route: { home: true, slug: "home", title: "Home" },
  });
  expect(clean?.route).toEqual({
    description: "",
    home: true,
    slug: "home",
    title: "Home",
  });
  expect(clean?.links).toEqual({
    [button.id]: { kind: "page", slug: "contact" },
  });
  expect(clean?.breakpoints).toEqual({
    phone: {
      boxes: { [heading.id]: { height: 60, width: 9999, x: 16, y: 24 } },
      height: null,
      hidden: [button.id],
    },
  });
});

it("leaves an ordinary page frame exactly as it was", () => {
  const page = twoElementPage();
  const clean = cleanPageDesign(page);
  expect(clean).not.toHaveProperty("route");
  expect(clean).not.toHaveProperty("links");
  expect(clean).not.toHaveProperty("breakpoints");
});

it("lays a page out at a narrow width from overrides, else scaled", () => {
  const page = twoElementPage();
  const [heading, button] = page.concept.elements;
  expect(pageAt(page, "desktop")).toBe(page);
  const tablet = pageAt(page, "tablet");
  expect(tablet.width).toBe(768);
  expect(tablet.boxes[heading.id]).toEqual({
    height: 80,
    width: 384,
    x: 192,
    y: 40,
  });
  const phone = pageAt(
    {
      ...page,
      breakpoints: {
        phone: {
          boxes: { [heading.id]: { height: 60, width: 358, x: 16, y: 24 } },
          height: 640,
          hidden: [button.id],
        },
      },
    },
    "phone"
  );
  expect(phone.width).toBe(390);
  expect(phone.height).toBe(640);
  expect(phone.concept.elements.map((e) => e.id)).toEqual([heading.id]);
  expect(phone.boxes[heading.id]).toEqual({
    height: 60,
    width: 358,
    x: 16,
    y: 24,
  });
});

it("gives every page a unique slug and exactly one home", () => {
  const route = (slug: string, home = false) => ({
    route: { description: "", home, slug, title: slug },
  });
  const settled = settleRoutes([
    route("work"),
    route("work"),
    route("about", true),
    route("contact", true),
  ]);
  expect(settled.map((p) => p.route.slug)).toEqual([
    "work",
    "work-2",
    "about",
    "contact",
  ]);
  expect(settled.map((p) => p.route.home)).toEqual([false, false, true, false]);
  const routes = settled.map((p) => p.route);
  expect(pageHrefFor(routes, { kind: "files" })("about")).toBe("index.html");
  expect(pageHrefFor(routes, { kind: "files" })("work-2")).toBe("work-2.html");
  expect(
    pageHrefFor(routes, { base: "/s/studio/", kind: "hosted" })("work")
  ).toBe("/s/studio/work");
  expect(pagePath(routes[2], { base: "/s/studio", kind: "hosted" })).toBe(
    "/s/studio"
  );
  expect(pageHrefFor(routes, { kind: "files" })("missing")).toBe("#");
});
