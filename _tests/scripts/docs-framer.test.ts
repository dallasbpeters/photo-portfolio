import { describe, expect, it } from "vitest";
import {
  followMoves,
  isIgnored,
  newPage,
  pageFiles,
  planSync,
  slugFor,
  titleFor,
  withNavPages,
  withNavPagesText,
  withOverviewRows,
} from "../../scripts/docs-framer-pages.mjs";

/**
 * The nightly sync keeps the components site's Framer pages in step with the
 * viaskai Framer project: newer code goes into the pages, and a new file gets
 * a page of its own, while the hand-written words stay as they are.
 */

const page = (files: { name: string; src: string }[]) =>
  [
    "---",
    'title: "Slider"',
    "---",
    "",
    "Words written by hand.",
    "",
    "<ComponentCode />",
    "",
    "export const ComponentCode = () => {",
    `  const files = ${JSON.stringify(files)};`,
    "  return null;",
    "};",
    "",
  ].join("\n");

const manifest = {
  ignore: ["^Pretext/(Button|Badge)[A-Za-z0-9]*\\.tsx$"],
  pages: {
    contrast: ["Pretext/Contrast.tsx", "Pretext/ColorContrast.tsx"],
    slider: ["Slider.tsx"],
  },
  project: "https://framer.com/projects/example",
};

const file = (
  path: string,
  content: string,
  exports: { name: string; type: string }[] = []
) => ({ content, exports, path });

describe("names", () => {
  it("turns a file name into a page slug and title", () => {
    expect(slugFor("Pretext/PretextFolderAnimation.tsx")).toBe(
      "pretext-folder-animation"
    );
    expect(slugFor("Circle_Cursor.tsx")).toBe("circle-cursor");
    expect(slugFor("BYQMotion.tsx")).toBe("byq-motion");
    expect(titleFor("Pretext/StoryParticles.tsx")).toBe("Story Particles");
  });
});

describe("isIgnored", () => {
  it("leaves out brand kit paths and generated files", () => {
    expect(isIgnored("Pretext/ButtonPrimary.tsx", manifest.ignore)).toBe(true);
    expect(
      isIgnored(
        "Glow.tsx",
        manifest.ignore,
        "// Do not edit: change the kit and sync again.\n"
      )
    ).toBe(true);
    expect(
      isIgnored(
        "Glow.tsx",
        manifest.ignore,
        "export default function Glow() {}\n"
      )
    ).toBe(false);
  });
});

describe("planSync", () => {
  const pages = {
    contrast: page([
      { name: "Contrast.tsx", src: "a" },
      { name: "ColorContrast.tsx", src: "b" },
    ]),
    slider: page([{ name: "Slider.tsx", src: "old" }]),
  };

  it("changes nothing when the code matches", () => {
    const plan = planSync({
      codeFiles: [
        file("Pretext/Contrast.tsx", "a"),
        file("Pretext/ColorContrast.tsx", "b"),
        file("Slider.tsx", "old"),
      ],
      manifest,
      pages,
    });
    expect(plan.updated).toEqual({});
    expect(plan.created).toEqual([]);
    expect(plan.missing).toEqual([]);
  });

  it("puts newer code into the page and keeps its words", () => {
    const plan = planSync({
      codeFiles: [
        file("Pretext/Contrast.tsx", "a"),
        file("Pretext/ColorContrast.tsx", "b"),
        file("Slider.tsx", "new"),
      ],
      manifest,
      pages,
    });
    expect(Object.keys(plan.updated)).toEqual(["slider"]);
    expect(pageFiles(plan.updated.slider)).toEqual([
      { name: "Slider.tsx", src: "new" },
    ]);
    expect(plan.updated.slider).toContain("Words written by hand.");
  });

  it("gives a new file a page and skips brand kit files", () => {
    const plan = planSync({
      codeFiles: [
        file("Pretext/Contrast.tsx", "a"),
        file("Pretext/ColorContrast.tsx", "b"),
        file("Slider.tsx", "old"),
        file("Pretext/BadgeAi.tsx", "kit"),
        file("Glow.tsx", "export default function Glow() {}", [
          { name: "default", type: "component" },
        ]),
      ],
      manifest,
      pages,
    });
    expect(plan.created.map((c) => c.slug)).toEqual(["glow"]);
    expect(plan.manifest.pages.glow).toEqual(["Glow.tsx"]);
    expect(pageFiles(plan.created[0].content)).toEqual([
      { name: "Glow.tsx", src: "export default function Glow() {}" },
    ]);
    expect(plan.created[0].content).toContain("**Component:** `Glow`");
  });

  it("reports a documented file that is gone and leaves its page", () => {
    const plan = planSync({
      codeFiles: [
        file("Pretext/Contrast.tsx", "a"),
        file("Pretext/ColorContrast.tsx", "b"),
      ],
      manifest,
      pages,
    });
    expect(plan.missing).toEqual(["Slider.tsx"]);
    expect(plan.updated).toEqual({});
  });

  it("keeps a page on a file that moved into a folder, with no second page", () => {
    const plan = planSync({
      codeFiles: [
        file("Pretext/Contrast.tsx", "a"),
        file("Pretext/ColorContrast.tsx", "b"),
        file("Sliders/Slider.tsx", "new"),
      ],
      manifest,
      pages,
    });
    expect(plan.created).toEqual([]);
    expect(plan.missing).toEqual([]);
    expect(plan.moved).toEqual([
      { from: "Slider.tsx", slug: "slider", to: "Sliders/Slider.tsx" },
    ]);
    expect(plan.manifest.pages.slider).toEqual(["Sliders/Slider.tsx"]);
    expect(pageFiles(plan.updated.slider)).toEqual([
      { name: "Slider.tsx", src: "new" },
    ]);
  });

  it("makes a new page when a moved name could be more than one file", () => {
    const plan = planSync({
      codeFiles: [
        file("Pretext/Contrast.tsx", "a"),
        file("Pretext/ColorContrast.tsx", "b"),
        file("Sliders/Slider.tsx", "one"),
        file("Hero/Slider.tsx", "two"),
      ],
      manifest,
      pages,
    });
    expect(plan.moved).toEqual([]);
    expect(plan.missing).toEqual(["Slider.tsx"]);
    expect(plan.created.map((c) => c.slug)).toEqual(["slider-2", "slider-3"]);
  });
});

describe("followMoves", () => {
  it("leaves a path that is still in the project", () => {
    const result = followMoves({
      codeFiles: [file("Slider.tsx", "x"), file("Sliders/Slider.tsx", "y")],
      manifest,
    });
    expect(result.moved).toEqual([]);
    expect(result.manifest.pages.slider).toEqual(["Slider.tsx"]);
  });
});

describe("new pages in the menu and the overview", () => {
  it("adds each new page to the Framer components group once", () => {
    const config = {
      navigation: {
        groups: [{ group: "Framer components", pages: ["framer/overview"] }],
      },
    };
    withNavPages(config, ["glow"]);
    withNavPages(config, ["glow"]);
    expect(config.navigation.groups[0].pages).toEqual([
      "framer/overview",
      "framer/glow",
    ]);
  });

  it("adds a page to docs.json's text without reformatting the rest", () => {
    const text =
      '{\n  "navigation": {\n    "groups": [\n      { "group": "Logos", "pages": ["components/a"] },\n      {\n        "group": "Framer components",\n        "pages": [\n          "framer/overview",\n          "framer/slider"\n        ]\n      }\n    ]\n  }\n}\n';
    const next = withNavPagesText(text, ["glow"]);
    expect(next).toContain(
      '"framer/slider",\n          "framer/glow"\n        ]'
    );
    expect(next).toContain('{ "group": "Logos", "pages": ["components/a"] }');
    expect(JSON.parse(next ?? "")).toBeTruthy();
    expect(withNavPagesText(next ?? "", ["glow"])).toBe(next);
    expect(withNavPagesText('{"navigation":{}}', ["glow"])).toBeNull();
  });

  it("lists new pages in their own table at the end of the overview", () => {
    const created = [{ content: "", path: "Glow.tsx", slug: "glow" }];
    const once = withOverviewRows("# Overview\n", created);
    expect(once).toContain("## Added by the nightly sync");
    expect(once).toContain("| [Glow](/framer/glow) | `Glow.tsx` |");
    const twice = withOverviewRows(once, [
      { content: "", path: "Spark.tsx", slug: "spark" },
    ]);
    expect(twice.match(/## Added by the nightly sync/g)).toHaveLength(1);
    expect(twice).toContain("[Spark](/framer/spark)");
  });

  it("writes a new page that has the code widget", () => {
    const text = newPage(
      file("Overrides/Tilt.tsx", "export function withTilt(C) { return C }", [
        { name: "withTilt", type: "override" },
      ])
    );
    expect(text).toContain('title: "Tilt"');
    expect(text).toContain("**Override:** `withTilt`");
    expect(text).toContain("<ComponentCode />");
  });
});
