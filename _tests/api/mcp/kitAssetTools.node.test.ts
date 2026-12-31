import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BrandKitDto } from "../../../api/_lib/brandKitStore.js";
import { type BrandKitDoc, EMPTY_KIT } from "../../../config/brandKit.js";

const ID = "11111111-1111-1111-1111-111111111111";
const writes: BrandKitDoc[] = [];
const doc: BrandKitDoc = {
  ...EMPTY_KIT,
  typeScale: { spacing: [4, 8, 16], styles: [] },
  voice: "Plain.",
};
const kit = {
  doc,
  id: ID,
  name: "viaskai",
  parentName: null,
  resolvedDoc: doc,
} as BrandKitDto;

vi.mock("../../../api/_lib/brandKitStore.js", () => ({
  loadKit: () => Promise.resolve(kit),
  loadKits: () => Promise.resolve([kit]),
  writeKitVersion: (_sql: unknown, _id: string, next: BrandKitDoc) => {
    writes.push(next);
    return Promise.resolve({ id: "v", version: 2 });
  },
}));

const { KIT_ASSET_TOOLS } = await import(
  "../../../api/_lib/mcpKitAssetTools.js"
);
const { SITE_TOOLS } = await import("../../../api/_lib/mcpTools.js");

const run = (name: string, args: Record<string, unknown>) => {
  const tool = KIT_ASSET_TOOLS.find((t) => t.name === name);
  if (!tool) {
    throw new Error(name);
  }
  return tool.run({ kit: "viaskai", ...args }, { sql: {} as never });
};

beforeEach(() => {
  writes.length = 0;
});

describe("kit asset tools on the connector", () => {
  it("are registered as writes", () => {
    for (const tool of KIT_ASSET_TOOLS) {
      expect(SITE_TOOLS).toContain(tool);
      expect(tool.writes).toBe(true);
    }
  });

  it("sets the animations, keeps the rest, and says what it dropped", async () => {
    const result = await run("set_brand_motion", {
      motion: [
        {
          label: "Projects",
          rive: { artboard: "projects/Hero" },
          url: "https://example.com/stories.riv",
        },
        { label: "Broken", url: "nope" },
      ],
    });
    expect(result).toMatchObject({ dropped: 1, version: 2 });
    expect(writes[0]?.motion.map((m) => m.rive?.artboard)).toEqual([
      "projects/Hero",
    ]);
    expect(writes[0]?.voice).toBe("Plain.");
  });

  it("sets the screens, and refuses a list with none it can use", async () => {
    await run("set_brand_screens", {
      screens: [
        {
          dark: "/kits/a-dark.webp",
          height: 800,
          id: "a",
          light: "/kits/a-light.webp",
          name: "A",
          width: 1200,
        },
      ],
    });
    expect(writes[0]?.screens).toHaveLength(1);
    await expect(
      run("set_brand_screens", { screens: [{ name: "A" }] })
    ).rejects.toThrow("No usable screens");
    expect(writes).toHaveLength(1);
  });

  it("sets the text styles and keeps the spacing it isn't given", async () => {
    await run("set_brand_type_scale", {
      styles: [
        {
          face: "headline",
          lineHeight: 1.2,
          name: "display",
          size: 56,
          tracking: -0.035,
          weight: 600,
        },
      ],
    });
    expect(writes[0]?.typeScale?.spacing).toEqual([4, 8, 16]);
    expect(writes[0]?.typeScale?.styles[0]).toMatchObject({
      case: "none",
      name: "display",
      size: 56,
      tracking: -0.035,
    });
  });
});
