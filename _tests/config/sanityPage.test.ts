import { expect, it } from "vitest";
import {
  createConcept,
  createConceptElement,
} from "../../config/conceptDefaults.js";
import type { FramerControl } from "../../config/framerComponent.js";
import type { PageDesign } from "../../config/pageDesign.js";
import {
  controlsFromDoc,
  pageMutations,
  type SitePageDoc,
  sitePageDoc,
  sitePageId,
} from "../../config/sanityPage.js";
import { applySitePage } from "../../config/sanityPageApply.js";

const source = { dataset: "production", projectId: "6bd3kvum" };
const URL = "https://framer.com/m/Arc-1oMe.js@abc";

const framerLayer = (id: string, props: Record<string, unknown>) => ({
  ...createConceptElement("framer"),
  framer: { name: "Arc", props, url: URL },
  id,
  text: "Hero arc",
});

const pageWith = (elements: unknown[]): PageDesign => ({
  boxes: {},
  concept: { ...createConcept(), elements } as PageDesign["concept"],
  height: 800,
  kitId: null,
  route: { description: "", home: false, slug: "about", title: "About" },
  sections: [
    {
      anchor: "intro",
      body: "We make pictures.",
      eyebrow: "",
      heading: "Hello",
      href: "",
      id: "s1",
      linkLabel: "",
      placement: "hero",
    },
  ],
  version: 1,
  width: 1200,
});

const controls: Record<string, FramerControl> = {
  cover: { title: "Cover", type: "responsiveimage" },
  handler: { type: "eventhandler" },
  size: { options: ["s", "l"], optionTitles: ["Small", "Large"], type: "enum" },
  speed: { defaultValue: 2, title: "Speed", type: "number" },
  style: { type: "object" },
  title: { title: "Title", type: "string" },
};

const page = pageWith([
  framerLayer("el1", {
    cover: { alt: "Sea", src: "https://x.test/a.jpg" },
    size: "l",
    style: { radius: 4 },
    title: "Arc",
  }),
]);

const docOf = (p: PageDesign) =>
  sitePageDoc("board", "frame", p, (id) =>
    id === "el1" ? controls : undefined
  );

it("holds every section and every prop of every Framer component", () => {
  const doc = docOf(page);
  expect(doc._id).toBe(sitePageId("board", "frame"));
  expect(doc.title).toBe("About");
  expect(doc.sections[0]).toMatchObject({ _key: "s1", heading: "Hello" });
  const [component] = doc.components;
  expect(component?.name).toBe("Hero arc");
  const props = Object.fromEntries(
    (component?.props ?? []).map((p) => [p.key, p])
  );
  // An event handler is not content.
  expect(Object.keys(props).sort()).toEqual(
    ["cover", "size", "speed", "style", "title"].sort()
  );
  expect(props.title).toMatchObject({ kind: "text", text: "Arc" });
  expect(props.speed).toMatchObject({ kind: "number", number: 2 });
  expect(props.size).toMatchObject({ enumValue: '"l"', kind: "enum" });
  expect(props.size?.options?.map((o) => o.title)).toEqual(["Small", "Large"]);
  expect(props.cover).toMatchObject({
    alt: "Sea",
    imageUrl: "https://x.test/a.jpg",
    kind: "image",
  });
  expect(JSON.parse(props.style?.json ?? "")).toEqual({ radius: 4 });
});

it("creates the document once, then sends only what the builder changed", () => {
  const first = docOf(page);
  expect(pageMutations(null, first, source)).toEqual([
    { createIfNotExists: first },
  ]);
  expect(pageMutations(first, first, source)).toEqual([]);

  const edited = pageWith([
    framerLayer("el1", {
      cover: { alt: "Sea", src: "https://x.test/a.jpg" },
      size: "l",
      style: { radius: 4 },
      title: "New title",
    }),
    framerLayer("el2", { title: "Second" }),
  ]);
  const mutations = pageMutations(first, docOf(edited), source);
  const text = JSON.stringify(mutations);
  expect(text).toContain(
    '"components[_key==\\"el1\\"].props[_key==\\"title\\"].text":"New title"'
  );
  expect(text).toContain('"after":"components[-1]"');
  expect(text).toContain('"_key":"el2"');
  // Untouched props and sections are not sent: an edit made in Sanity stays.
  expect(text).not.toContain("speed");
  expect(text).not.toContain("sections");
});

it("removes a section or component deleted in the builder", () => {
  const first = docOf(page);
  const next = docOf({ ...pageWith([]), sections: [] });
  const text = JSON.stringify(pageMutations(first, next, source));
  expect(text).toContain('sections[_key==\\"s1\\"]');
  expect(text).toContain('components[_key==\\"el1\\"]');
  expect(text).toContain("unset");
});

it("keeps an image uploaded in Sanity when the builder already shows it", () => {
  const first = docOf(page);
  const uploaded: SitePageDoc = structuredClone(first);
  const cover = uploaded.components[0]?.props.find((p) => p.key === "cover");
  if (!cover) {
    throw new Error("no cover");
  }
  cover.image = { asset: { _ref: "image-abc-10x10-png" } };
  const applied = applySitePage(page, uploaded, source);
  const after = docOf(applied);
  expect(JSON.stringify(pageMutations(uploaded, after, source))).not.toContain(
    "cover"
  );
});

it("writes Sanity's values onto the page", () => {
  const doc: SitePageDoc = structuredClone(docOf(page));
  const [section] = doc.sections;
  if (!section) {
    throw new Error("no section");
  }
  section.heading = "From Sanity";
  section.href = "javascript:alert(1)";
  const props = doc.components[0]?.props ?? [];
  for (const prop of props) {
    if (prop.key === "title") {
      prop.text = "Sanity title";
    }
    if (prop.key === "size") {
      prop.enumValue = '"s"';
    }
    if (prop.key === "cover") {
      prop.image = { asset: { _ref: "image-abc-10x10-png" } };
    }
    if (prop.key === "style") {
      prop.json = undefined;
    }
  }
  const applied = applySitePage(page, doc, source);
  expect(applied.sections?.[0]?.heading).toBe("From Sanity");
  expect(applied.sections?.[0]?.href).toBe("");
  const [layer] = applied.concept.elements;
  expect(layer?.framer?.props).toEqual({
    cover: {
      alt: "Sea",
      src: "https://cdn.sanity.io/images/6bd3kvum/production/abc-10x10.png",
    },
    size: "s",
    speed: 2,
    title: "Sanity title",
  });
  expect(applySitePage(applied, doc, source)).toBe(applied);
});

it("keeps prop kinds from Sanity while a component hasn't loaded", () => {
  const doc = docOf(page);
  const stored = controlsFromDoc(doc.components[0], source);
  expect(stored?.size).toMatchObject({ options: ["s", "l"], type: "enum" });
  expect(stored?.cover?.type).toBe("image");
  const offline = sitePageDoc("board", "frame", page, () => stored);
  expect(pageMutations(doc, offline, source)).toEqual([]);
});
