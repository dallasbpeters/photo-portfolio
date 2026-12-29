import { describe, expect, it } from "vitest";
import {
  canvasBlock,
  canvasSlugFor,
  newCanvasPage,
  pageCanvasBlock,
  planCanvas,
  withCanvasBlock,
} from "../../scripts/docs-framer-canvas.mjs";
import { withOverviewRows } from "../../scripts/docs-framer-pages.mjs";
import { pageFiles } from "../../scripts/docs-framer-react.mjs";

/**
 * Canvas components (drawn in Framer, not code) get a docs page with their
 * variants and properties, and the sync keeps that part current while the
 * hand-written words stay as they are.
 */

const header = {
  id: "IcNzKwpgo",
  name: "Section Header",
  variables: [
    { description: null, name: "Heading", type: "string" },
    {
      description: "Shown above the heading",
      name: "Show Eyebrow",
      type: "boolean",
    },
    { description: null, name: "Intro", type: "formattedText" },
  ],
  variants: ["Left", "Center"],
};

const manifest = {
  canvas: {},
  canvasSkip: { DJzNToz_s: "Footer" },
  ignore: [],
  pages: { "faq-item": ["Pretext/FaqItem.tsx"] },
  project: "https://framer.com/projects/x",
};

/** A component's React version, short enough to read in a test. */
const made = {
  files: [
    { name: "SectionHeader.tsx", src: 'import "./SectionHeader.css";' },
    { name: "SectionHeader.css", src: ".section-header { display: flex; }" },
    { name: "tokens.css", src: ":root { --viaskai-ink: #000; }" },
  ],
  isDefault: false,
  name: "SectionHeader",
  notes: [],
  overrides: [],
  packages: [],
  props: [{ fallback: '"Hi"', name: "heading", note: "", type: "string" }],
};
const react = new Map([["IcNzKwpgo", made]]);

describe("canvasSlugFor", () => {
  it("uses the last part of a folder name and splits words", () => {
    expect(canvasSlugFor("Section Header")).toBe("section-header");
    expect(canvasSlugFor("Cards/BeliefCard")).toBe("belief-card");
    expect(canvasSlugFor("FAQ Section")).toBe("faq-section");
  });
});

describe("canvasBlock", () => {
  it("lists the variants and each property with a readable type", () => {
    const block = canvasBlock(header);
    expect(block).toContain(
      "**Canvas component:** `Section Header` · **Variants:** Left, Center"
    );
    expect(block).toContain("| Heading | Text |  |");
    expect(block).toContain(
      "| Show Eyebrow | Toggle | Shown above the heading |"
    );
    expect(block).toContain("| Intro | Rich text |  |");
  });

  it("says so when the properties couldn't be read, or there are none", () => {
    expect(canvasBlock({ ...header, variables: null })).toContain(
      "didn't list"
    );
    expect(canvasBlock({ ...header, variables: [] })).toContain(
      "no properties"
    );
  });

  it("keeps a pipe in a name from breaking the table", () => {
    const block = canvasBlock({
      ...header,
      variables: [{ description: null, name: "A | B", type: "number" }],
    });
    expect(block).toContain("| A \\| B | Number |");
  });
});

describe("canvasBlock with a React version", () => {
  it("leaves the Framer properties out and names each variant once", () => {
    const block = canvasBlock(
      { ...header, variants: ["Left", "Center", "Left"] },
      true
    );
    expect(block).toContain("**Variants:** Left, Center");
    expect(block).not.toContain("| Heading |");
  });
});

describe("withCanvasBlock", () => {
  it("rewrites only the sync part of a page", () => {
    const page = `Words by hand.\n\n${canvasBlock(header)}\n\nMore words.`;
    const next = withCanvasBlock(
      page,
      canvasBlock({ ...header, variants: ["Left"] })
    );
    expect(next).toContain("Words by hand.");
    expect(next).toContain("More words.");
    expect(pageCanvasBlock(next)).toContain("**Variants:** Left");
    expect(pageCanvasBlock(next)).not.toContain("Center");
  });
});

describe("planCanvas", () => {
  it("makes a page for a new component and leaves skipped ones out", () => {
    const plan = planCanvas({
      components: [
        header,
        { id: "DJzNToz_s", name: "Footer", variables: [], variants: [] },
      ],
      manifest,
      pages: {},
      react,
    });
    expect(plan.created.map((c) => c.slug)).toEqual(["section-header"]);
    expect(plan.manifest.canvas).toEqual({ "section-header": "IcNzKwpgo" });
    expect(plan.manifest.canvasSkip).toEqual({ DJzNToz_s: "Footer" });
    expect(plan.created[0].content).toBe(newCanvasPage(header, made));
  });

  it("doesn't take a slug a code page already has", () => {
    const plan = planCanvas({
      components: [{ ...header, id: "x1", name: "Faq Item" }],
      manifest,
      pages: {},
      react: new Map([["x1", made]]),
    });
    expect(plan.created[0].slug).toBe("faq-item-2");
  });

  it("follows a renamed component by its id and updates its properties", () => {
    const page = `Hand-written intro.\n\n${canvasBlock(header)}\n`;
    const plan = planCanvas({
      components: [{ ...header, name: "Section Title", variants: ["Left"] }],
      manifest: { ...manifest, canvas: { "section-header": "IcNzKwpgo" } },
      pages: { "section-header": page },
      react,
    });
    expect(plan.created).toEqual([]);
    expect(plan.updated["section-header"]).toContain("Hand-written intro.");
    expect(plan.updated["section-header"]).toContain(
      "`Section Title` · **Variants:** Left"
    );
    expect(pageFiles(plan.updated["section-header"])).toEqual(made.files);
  });

  it("leaves an unchanged page alone and reports a deleted component", () => {
    const plan = planCanvas({
      components: [header],
      manifest: {
        ...manifest,
        canvas: { gone: "zzz", "section-header": "IcNzKwpgo" },
      },
      pages: { "section-header": newCanvasPage(header, made) },
      react,
    });
    expect(plan.updated).toEqual({});
    expect(plan.missing).toEqual([{ id: "zzz", slug: "gone" }]);
  });

  it("keeps the code of a bought layout off its page", () => {
    const plan = planCanvas({
      components: [header],
      manifest: {
        ...manifest,
        canvas: { "section-header": "IcNzKwpgo" },
        canvasHold: { IcNzKwpgo: "Section Header" },
      },
      pages: { "section-header": canvasBlock({ ...header, variants: [] }) },
      react,
    });
    expect(plan.updated["section-header"]).toContain("**Variants:** Left");
    expect(pageFiles(plan.updated["section-header"])).toBeNull();
    expect(plan.unconverted).toEqual([]);
  });

  it("keeps the last code when a component stops converting", () => {
    const pages = { "section-header": newCanvasPage(header, made) };
    const plan = planCanvas({
      components: [header, { ...header, id: "new", name: "New one" }],
      manifest: { ...manifest, canvas: { "section-header": "IcNzKwpgo" } },
      pages,
      react: new Map(),
    });
    expect(plan.updated).toEqual({});
    expect(plan.created).toEqual([]);
    expect(plan.unconverted).toEqual(["IcNzKwpgo", "new"]);
  });
});

describe("withOverviewRows", () => {
  it("names a canvas page by its component's title", () => {
    const overview = withOverviewRows("# Overview\n", [
      {
        path: "FAQ Section (canvas)",
        slug: "faq-section",
        title: "FAQ Section",
      },
    ]);
    expect(overview).toContain(
      "| [FAQ Section](/framer/faq-section) | `FAQ Section (canvas)` |"
    );
  });
});
