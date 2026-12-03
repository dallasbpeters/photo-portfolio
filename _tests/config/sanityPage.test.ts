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
  expect(props.style).toMatchObject({ kind: "object" });
  expect(props.style?.json).toBeUndefined();
  expect(props.style?.fields?.[0]).toMatchObject({
    key: "radius",
    kind: "number",
    number: 4,
  });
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
      prop.fields = [];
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
    // A group with no fields left keeps what the builder had.
    style: { radius: 4 },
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

it("gives nested objects and lists real fields, both ways", () => {
  const menu: Record<string, FramerControl> = {
    header: {
      controls: {
        logo: { type: "image" },
        title: { title: "Title", type: "string" },
      },
      type: "object",
    },
    links: {
      control: {
        controls: {
          href: { type: "link" },
          label: { type: "string" },
        },
        type: "object",
      },
      type: "array",
    },
    tags: { control: { type: "string" }, type: "array" },
  };
  const values = {
    header: { logo: "https://x.test/logo.svg", title: "viaskai" },
    links: [
      { href: "/about", label: "About" },
      { href: "/work", label: "Work" },
    ],
    tags: ["ai", "science"],
  };
  const menuPage = pageWith([framerLayer("el1", values)]);
  const doc = sitePageDoc("board", "frame", menuPage, () => menu);
  const props = Object.fromEntries(
    (doc.components?.[0]?.props ?? []).map((p) => [p.key, p])
  );
  expect(JSON.stringify(doc)).not.toContain('"json"');
  expect(props.header?.fields?.map((f) => [f.key, f.kind])).toEqual([
    ["logo", "image"],
    ["title", "text"],
  ]);
  expect(props.links?.items?.[1]?.fields?.map((f) => f.key)).toEqual([
    "href",
    "label",
  ]);
  expect(props.tags?.items?.[0]).toMatchObject({ scalar: true });

  // Edited in Sanity: a nested title, a list item's label, a plain item.
  const edited = structuredClone(doc);
  const [component] = edited.components ?? [];
  for (const prop of component?.props ?? []) {
    if (prop.key === "header") {
      const title = prop.fields?.find((f) => f.key === "title");
      if (title) {
        title.text = "New name";
      }
    }
    if (prop.key === "links") {
      const label = prop.items?.[0]?.fields?.find((f) => f.key === "label");
      if (label) {
        label.text = "Studio";
      }
    }
    if (prop.key === "tags") {
      const value = prop.items?.[1]?.fields?.[0];
      if (value) {
        value.text = "design";
      }
    }
  }
  const applied = applySitePage(menuPage, edited, source);
  expect(applied.concept.elements[0]?.framer?.props).toEqual({
    header: { logo: "https://x.test/logo.svg", title: "New name" },
    links: [
      { href: "/about", label: "Studio" },
      { href: "/work", label: "Work" },
    ],
    tags: ["ai", "design"],
  });

  // Back in the builder, one nested change is sent as just that field.
  const changed = structuredClone(values);
  changed.header.title = "Builder name";
  const next = sitePageDoc(
    "board",
    "frame",
    pageWith([framerLayer("el1", changed)]),
    () => menu
  );
  const text = JSON.stringify(pageMutations(doc, next, source));
  expect(text).toContain(
    'props[_key==\\"header\\"].fields[_key==\\"title\\"].text":"Builder name"'
  );
  expect(text).not.toContain("links");
});

it("turns a prop stored as JSON into fields", () => {
  const legacy = docOf(page);
  const style = legacy.components?.[0]?.props?.find((p) => p.key === "style");
  if (!style) {
    throw new Error("no style");
  }
  style.kind = "json";
  style.json = '{"radius":4}';
  style.fields = undefined;
  const text = JSON.stringify(pageMutations(legacy, docOf(page), source));
  expect(text).toContain('.kind":"object"');
  expect(text).toContain('.json"');
});

it("never erases a builder value Sanity lacks or can't read", () => {
  const doc: SitePageDoc = structuredClone(docOf(page));
  for (const prop of doc.components?.[0]?.props ?? []) {
    if (prop.key === "title") {
      prop.text = undefined;
    }
    if (prop.key === "style") {
      // A kind from a later version of the sync.
      (prop as { kind: string }).kind = "somethingNew";
    }
  }
  const applied = applySitePage(page, doc, source);
  expect(applied.concept.elements[0]?.framer?.props).toMatchObject({
    style: { radius: 4 },
    title: "Arc",
  });
});

/** How deep Sanity counts a document: one level per object and array. */
const depthOf = (value: unknown): number =>
  value && typeof value === "object"
    ? 1 + Math.max(0, ...Object.values(value).map(depthOf))
    : 0;

it("stays within Sanity's 20-level limit, and leaves card shaders out", () => {
  // Lists of groups inside groups, far deeper than any field form can hold.
  let deep: Record<string, unknown> = { color: "#0d23bd", label: "leaf" };
  for (let i = 0; i < 8; i += 1) {
    deep = { inner: [deep], title: `level ${i}` };
  }
  const props = {
    cardShader: { layers: [{ children: [{ props: { a: 1 } }] }] },
    deep,
    title: "Shallow",
  };
  const deepPage = pageWith([framerLayer("el1", props)]);
  const doc = sitePageDoc("board", "frame", deepPage, () => ({
    cardShader: { type: "cardshader" },
    title: { type: "string" },
  }));
  expect(depthOf(doc)).toBeLessThanOrEqual(20);
  const keys = doc.components?.[0]?.props?.map((p) => p.key);
  expect(keys).toContain("deep");
  expect(keys).not.toContain("cardShader");
  expect(JSON.stringify(doc)).toContain('"kind":"json"');
  // And the builder reads the deep value back whole.
  const applied = applySitePage(deepPage, doc, source);
  expect(applied.concept.elements[0]?.framer?.props?.deep).toEqual(deep);
});
