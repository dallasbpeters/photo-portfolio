import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BrandKitDto } from "../../../api/_lib/brandKitStore.js";
import { EMPTY_KIT } from "../../../config/brandKit.js";

const kits: BrandKitDto[] = [];
const writes: { doc: unknown; kitId: string }[] = [];

vi.mock("../../../api/_lib/brandKitStore.js", () => ({
  loadKit: (_sql: unknown, id: string) =>
    Promise.resolve(kits.find((k) => k.id === id) ?? null),
  loadKits: () => Promise.resolve(kits),
  writeKitVersion: (_sql: unknown, kitId: string, doc: unknown) => {
    writes.push({ doc, kitId });
    return Promise.resolve({ id: "v", version: writes.length + 1 });
  },
}));

const { BRAND_TOOLS } = await import("../../../api/_lib/mcpBrandTools.js");
const { SITE_TOOLS } = await import("../../../api/_lib/mcpTools.js");
const tool = (name: string) => {
  const found = BRAND_TOOLS.find((t) => t.name === name);
  if (!found) {
    throw new Error(name);
  }
  return found;
};
const ctx = { sql: {} as never };

const kit = (
  id: string,
  name: string,
  over: Partial<BrandKitDto> = {}
): BrandKitDto =>
  ({
    createdAt: "2026-10-01T00:00:00.000Z",
    doc: { ...EMPTY_KIT },
    id,
    inherited: [],
    name,
    parentId: null,
    parentName: null,
    resolvedDoc: {
      ...EMPTY_KIT,
      palette: [{ name: "Forest", role: "primary", value: "#1f4d3a" }],
    },
    updatedAt: "2026-10-01T00:00:00.000Z",
    version: 1,
    versionCount: 1,
    versionId: "v1",
    ...over,
  }) as BrandKitDto;

beforeEach(() => {
  kits.length = 0;
  writes.length = 0;
  kits.push(
    kit("11111111-1111-1111-1111-111111111111", "Bird Creek Roofing"),
    kit("22222222-2222-2222-2222-222222222222", "TSRP"),
    kit("33333333-3333-3333-3333-333333333333", "TSRP Solar")
  );
});

describe("brand tools on the connector", () => {
  it("are registered, with the writes marked", () => {
    const names = SITE_TOOLS.map((t) => t.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "list_brand_kits",
        "get_brand_kit",
        "add_brand_reference",
        "remove_brand_reference",
        "get_design_md",
        "set_brand_palette",
        "set_brand_imagery",
        "set_brand_logo_rules",
        "set_brand_scan",
      ])
    );
    expect(tool("add_brand_reference").writes).toBe(true);
    expect(tool("get_brand_kit").writes).toBeFalsy();
  });

  it("finds a kit by name, exact match first, then prefix", async () => {
    const out = (await tool("get_brand_kit").run({ kit: "bird" }, ctx)) as {
      name: string;
      brand: { palette: unknown[] };
    };
    expect(out.name).toBe("Bird Creek Roofing");
    expect(out.brand.palette).toHaveLength(1);
    expect(
      (
        (await tool("get_brand_kit").run({ kit: "tsrp" }, ctx)) as {
          name: string;
        }
      ).name
    ).toBe("TSRP");
  });

  it("explains an unknown or ambiguous kit", async () => {
    await expect(
      tool("get_brand_kit").run({ kit: "Viaskai" }, ctx)
    ).rejects.toThrow("No brand kit called");
    kits.splice(1, 1);
    await expect(
      tool("get_brand_kit").run({ kit: "TSR" }, ctx)
    ).resolves.toMatchObject({ name: "TSRP Solar" });
  });

  it("adds a dated reference as a new version, newest first", async () => {
    const [own] = kits;
    if (own) {
      own.doc = {
        ...EMPTY_KIT,
        references: [
          {
            body: "Old",
            date: "2026-09-01",
            id: "r0",
            source: "",
            title: "Older",
          },
        ],
      };
    }
    const out = await tool("add_brand_reference").run(
      {
        body: "Teal is only for buttons.",
        date: "2026-10-30",
        kit: "Bird Creek",
        source: "Almanac: notes/bird-creek.md",
        title: "CTA color",
      },
      ctx
    );
    expect(out).toMatchObject({
      added: true,
      kit: "Bird Creek Roofing",
      references: 2,
    });
    const doc = writes[0]?.doc as { references: { title: string }[] };
    expect(doc.references.map((r) => r.title)).toEqual(["CTA color", "Older"]);
  });

  it("skips an exact duplicate", async () => {
    const [own] = kits;
    if (own) {
      own.doc = {
        ...EMPTY_KIT,
        references: [
          {
            body: "x",
            date: "2026-10-30",
            id: "r1",
            source: "s",
            title: "CTA color",
          },
        ],
      };
    }
    const out = await tool("add_brand_reference").run(
      {
        body: "y",
        date: "2026-10-30",
        kit: "Bird Creek",
        source: "s",
        title: "cta color",
      },
      ctx
    );
    expect(out).toMatchObject({ added: false });
    expect(writes).toHaveLength(0);
  });

  it("removes a reference by id, and refuses an unknown id", async () => {
    const [own] = kits;
    if (own) {
      own.doc = {
        ...EMPTY_KIT,
        references: [{ body: "x", date: "", id: "r1", source: "", title: "A" }],
      };
    }
    await expect(
      tool("remove_brand_reference").run({ id: "nope", kit: "Bird Creek" }, ctx)
    ).rejects.toThrow("no reference");
    await tool("remove_brand_reference").run(
      { id: "r1", kit: "Bird Creek" },
      ctx
    );
    const [write] = writes;
    expect(
      (write?.doc as { references: unknown[] } | undefined)?.references
    ).toHaveLength(0);
  });

  it("hands out a kit as DESIGN.md", async () => {
    const out = (await tool("get_design_md").run(
      { kit: "TSRP Solar" },
      ctx
    )) as {
      fileName: string;
      markdown: string;
      name: string;
    };
    expect(out.name).toBe("TSRP Solar");
    expect(out.fileName).toBe("DESIGN.md");
    expect(out.markdown).toContain("name: TSRP Solar");
    expect(out.markdown).toContain('primary: "#1f4d3a"');
    expect(tool("get_design_md").writes).toBeFalsy();
  });

  it("replaces a palette as a new version, dropping what isn't a color", async () => {
    const out = (await tool("set_brand_palette").run(
      {
        kit: "Bird Creek Roofing",
        palette: [
          { name: "Red", role: "primary", value: "#C63B2E" },
          { name: "Paper", value: "#efe6d2" },
          { name: "Nope", value: "red" },
        ],
      },
      ctx
    )) as { dropped: number; palette: { value: string }[] };
    expect(out.dropped).toBe(1);
    expect(out.palette.map((p) => p.value)).toEqual(["#c63b2e", "#efe6d2"]);
    expect(writes.at(-1)?.kitId).toBe("11111111-1111-1111-1111-111111111111");
    expect(tool("set_brand_palette").writes).toBe(true);
  });

  it("sets the imagery brief and artwork rules, keeping the other guidelines", async () => {
    const [bird] = kits;
    if (bird) {
      bird.doc = {
        ...bird.doc,
        guidelines: {
          ...bird.doc.guidelines,
          imagery: "Old brief.",
          story: "A story.",
        },
      };
    }
    const out = (await tool("set_brand_imagery").run(
      { artwork: "Square cells only.", kit: "Bird Creek Roofing" },
      ctx
    )) as { artwork: number; imagery: number };
    expect(out.artwork).toBe("Square cells only.".length);
    const saved = writes.at(-1)?.doc as {
      guidelines: { artwork: string; imagery: string; story: string };
    };
    expect(saved.guidelines).toMatchObject({
      artwork: "Square cells only.",
      imagery: "Old brief.",
      story: "A story.",
    });
    await expect(
      tool("set_brand_imagery").run({ kit: "Bird Creek Roofing" }, ctx)
    ).rejects.toThrow("Give imagery, artwork or both.");
    expect(tool("set_brand_imagery").writes).toBe(true);
  });

  it("sets logo rules by index or unique label, keeping the rest", async () => {
    const [bird] = kits;
    const logo = (label: string, rules = "") => ({
      clearSpace: 0.25,
      label,
      minWidth: 120,
      rules,
      url: `https://example.com/${label}.svg`,
    });
    if (bird) {
      bird.doc = {
        ...bird.doc,
        logos: [
          logo("Mark"),
          logo("Wordmark", "Old."),
          logo("Wordmark"),
          logo("Avatar", "Keep."),
        ],
      };
    }
    const out = (await tool("set_brand_logo_rules").run(
      {
        kit: "Bird Creek Roofing",
        rules: [
          { logo: "mark", rules: "Use on light grounds." },
          { logo: 2, rules: "x".repeat(400) },
        ],
      },
      ctx
    )) as { logos: { index: number; rules: number }[] };
    const saved = writes.at(-1)?.doc as {
      logos: { label: string; rules: string; url: string }[];
    };
    expect(saved.logos.map((l) => l.rules)).toEqual([
      "Use on light grounds.",
      "Old.",
      "x".repeat(300),
      "Keep.",
    ]);
    expect(saved.logos[0]?.url).toBe("https://example.com/Mark.svg");
    expect(out.logos[2]?.rules).toBe(300);
    expect(tool("set_brand_logo_rules").writes).toBe(true);
  });

  it("refuses an ambiguous or unknown logo and saves nothing", async () => {
    const [bird] = kits;
    const logo = (label: string) => ({
      clearSpace: 0,
      label,
      minWidth: 0,
      rules: "",
      url: `https://example.com/${label}.svg`,
    });
    if (bird) {
      bird.doc = { ...bird.doc, logos: [logo("Wordmark"), logo("Wordmark")] };
    }
    const before = writes.length;
    await expect(
      tool("set_brand_logo_rules").run(
        {
          kit: "Bird Creek Roofing",
          rules: [{ logo: "Wordmark", rules: "Hi" }],
        },
        ctx
      )
    ).rejects.toThrow("give its index");
    await expect(
      tool("set_brand_logo_rules").run(
        { kit: "Bird Creek Roofing", rules: [{ logo: 5, rules: "Hi" }] },
        ctx
      )
    ).rejects.toThrow("No logo at index 5");
    await expect(
      tool("set_brand_logo_rules").run(
        { kit: "TSRP", rules: [{ logo: 0, rules: "Hi" }] },
        ctx
      )
    ).rejects.toThrow("has no logos of its own");
    expect(writes.length).toBe(before);
  });

  it("saves a website scan, keeping the site on the kit", async () => {
    const out = (await tool("set_brand_scan").run(
      {
        kit: "TSRP",
        scans: [
          {
            components: [
              {
                count: 3,
                name: "button-primary",
                sample: "Get a quote",
                style: { backgroundColor: "#c63b2e", rounded: "4px" },
              },
              { count: 1, name: "Not A Name!", sample: "", style: {} },
            ],
            rounded: ["4px", "nope"],
            scannedAt: "2026-11-01T00:00:00.000Z",
            spacing: ["8px", "16px"],
            title: "TSRP",
            typography: [{ name: "h1", style: { fontSize: "48px" } }],
            url: "https://tsrp.example.com/",
          },
        ],
      },
      ctx
    )) as {
      scans: { components: string[]; url: string }[];
      websites: string[];
    };
    expect(out.websites).toEqual(["https://tsrp.example.com/"]);
    expect(out.scans[0]?.components).toEqual(["button-primary"]);
    const saved = writes.at(-1)?.doc as {
      scans: { rounded: string[] }[];
    };
    expect(saved.scans[0]?.rounded).toEqual(["4px"]);
  });
});
