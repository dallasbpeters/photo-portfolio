import { describe, expect, it } from "vitest";
import {
  followMoves,
  isIgnored,
  manifestText,
  newPage,
  orphanFiles,
  planSync,
  slugFor,
  titleFor,
  withNavPages,
  withNavPagesText,
  withOverviewRows,
} from "../../scripts/docs-framer-pages.mjs";
import { hasReact, pageFiles } from "../../scripts/docs-framer-react.mjs";

/**
 * The nightly sync keeps the components site's Framer pages in step with the
 * viaskai Framer project: each page holds the plain React version of its files,
 * and a new file gets a page of its own, while the hand-written words stay.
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

/** What the converter made of each file: here, its code as it is. */
const react = (codeFiles: { content: string; path: string }[]) =>
  new Map(
    codeFiles.map(({ content, path }) => {
      const name = path.split("/").at(-1) ?? path;
      return [
        path,
        {
          files: [{ name, src: content }],
          isDefault: true,
          name: name.replace(".tsx", ""),
          notes: [],
          overrides: [],
          packages: [],
          props: [],
        },
      ];
    })
  );

const sync = (
  codeFiles: ReturnType<typeof file>[],
  pages: Record<string, string>,
  made = react(codeFiles)
) => planSync({ codeFiles, manifest, pages, react: made });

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

  it("changes nothing when the pages hold the same React version", () => {
    const codeFiles = [
      file("Pretext/Contrast.tsx", "a"),
      file("Pretext/ColorContrast.tsx", "b"),
      file("Slider.tsx", "old"),
    ];
    const filled = { ...pages, ...sync(codeFiles, pages).updated };
    const plan = sync(codeFiles, filled);
    expect(plan.updated).toEqual({});
    expect(plan.created).toEqual([]);
    expect(plan.missing).toEqual([]);
  });

  it("puts newer code into the page and keeps its words", () => {
    const plan = sync(
      [
        file("Pretext/Contrast.tsx", "a"),
        file("Pretext/ColorContrast.tsx", "b"),
        file("Slider.tsx", "new"),
      ],
      pages
    );
    expect(hasReact(plan.updated.slider)).toBe(true);
    expect(pageFiles(plan.updated.slider)).toEqual([
      { name: "Slider.tsx", src: "new" },
    ]);
    expect(plan.updated.slider).toContain("Words written by hand.");
  });

  it("gives a new file a page and skips brand kit files", () => {
    const plan = sync(
      [
        file("Pretext/Contrast.tsx", "a"),
        file("Pretext/ColorContrast.tsx", "b"),
        file("Slider.tsx", "old"),
        file("Pretext/BadgeAi.tsx", "kit"),
        file("Glow.tsx", "export default function Glow() {}", [
          { name: "default", type: "component" },
        ]),
      ],
      pages
    );
    expect(plan.created.map((c) => c.slug)).toEqual(["glow"]);
    expect(plan.manifest.pages.glow).toEqual(["Glow.tsx"]);
    expect(pageFiles(plan.created[0].content)).toEqual([
      { name: "Glow.tsx", src: "export default function Glow() {}" },
    ]);
    expect(plan.created[0].content).toContain("**Component:** `Glow`");
  });

  it("reports a documented file that is gone and leaves its page", () => {
    const plan = sync(
      [
        file("Pretext/Contrast.tsx", "a"),
        file("Pretext/ColorContrast.tsx", "b"),
      ],
      pages
    );
    expect(plan.missing).toEqual(["Slider.tsx"]);
    expect(plan.updated.slider).toBeUndefined();
  });

  it("leaves a page alone when one of its files has no React version", () => {
    const codeFiles = [
      file("Pretext/Contrast.tsx", "a"),
      file("Pretext/ColorContrast.tsx", "b"),
      file("Slider.tsx", "new"),
      file("Glow.tsx", "export default function Glow() {}"),
    ];
    const plan = sync(
      codeFiles,
      pages,
      react(codeFiles.filter(({ path }) => path.startsWith("Pretext/")))
    );
    expect(plan.updated.slider).toBeUndefined();
    expect(plan.created).toEqual([]);
    expect(plan.unconverted).toEqual(["Slider.tsx", "Glow.tsx"]);
  });

  it("keeps a page on a file that moved into a folder, with no second page", () => {
    const plan = sync(
      [
        file("Pretext/Contrast.tsx", "a"),
        file("Pretext/ColorContrast.tsx", "b"),
        file("Sliders/Slider.tsx", "new"),
      ],
      pages
    );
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
    const plan = sync(
      [
        file("Pretext/Contrast.tsx", "a"),
        file("Pretext/ColorContrast.tsx", "b"),
        file("Sliders/Slider.tsx", "one"),
        file("Hero/Slider.tsx", "two"),
      ],
      pages
    );
    expect(plan.moved).toEqual([]);
    expect(plan.missing).toEqual(["Slider.tsx"]);
    expect(plan.created.map((c) => c.slug)).toEqual(["slider-2", "slider-3"]);
  });
});

describe("held code", () => {
  const held = {
    canvas: { "hero-1": "abc" },
    canvasHold: { abc: "Hero 1" },
    canvasSkip: {},
    codeHold: { tilt: "Tilt" },
    ignore: ["^Kit/"],
    pages: { tilt: ["Overrides/Tilt.tsx"] },
    project: "https://framer.com/projects/x",
  };

  it("stays in the manifest when the sync writes it", () => {
    expect(JSON.parse(manifestText(held))).toEqual(held);
  });

  it("keeps the code off its page and the settings on it", () => {
    const tilt = { content: "", path: "Overrides/Tilt.tsx" };
    const made = {
      files: [{ name: "Tilt.tsx", src: "export const tilt = 1;" }],
      isDefault: false,
      name: "tilt",
      notes: [],
      overrides: ["tilt"],
      packages: [],
      props: [],
    };
    const shown = newPage(tilt, made);
    expect(pageFiles(shown)).not.toBeNull();
    const plan = planSync({
      codeFiles: [tilt],
      manifest: held,
      pages: { tilt: shown },
      react: new Map([[tilt.path, made]]),
    });
    expect(pageFiles(plan.updated.tilt)).toBeNull();
    expect(plan.updated.tilt).toContain("**File:** `Tilt.tsx`");
    expect(plan.unconverted).toEqual([]);
  });
});

describe("orphanFiles", () => {
  it("takes a file that left Framer from its page, until it is React", () => {
    const slider = page([{ name: "Slider.tsx", src: "old" }]);
    const left = { codeFiles: [], manifest };
    expect(orphanFiles({ ...left, pages: { slider } })).toEqual([
      { content: "old", path: "Slider.tsx" },
    ]);
    const codeFiles = [file("Slider.tsx", "old")];
    const done = sync(codeFiles, { slider }).updated.slider;
    expect(orphanFiles({ ...left, pages: { slider: done } })).toEqual([]);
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
    const tilt = file(
      "Overrides/Tilt.tsx",
      "export function withTilt(C) { return C }",
      [{ name: "withTilt", type: "override" }]
    );
    const [made] = react([tilt]).values();
    const text = newPage(tilt, { ...made, overrides: ["withTilt"] });
    expect(text).toContain('title: "Tilt"');
    expect(text).toContain("**Override:** `withTilt`");
    expect(text).toContain("<ComponentCode />");
  });
});
