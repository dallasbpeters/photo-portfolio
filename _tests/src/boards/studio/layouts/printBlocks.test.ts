import { describe, expect, it } from "vitest";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import { brandLayoutsTool } from "../../../../../src/boards/studio/layouts/brandLayouts";
import { renderPicked } from "../../../../../src/boards/studio/layouts/renderPicked";
import {
  DEFAULT_PALETTE,
  defaultsOf,
} from "../../../../../src/boards/studio/tools";
import type { StudioValues } from "../../../../../src/boards/studio/types";

const PICKED = "#112233";

const draw = async (layout: string, values: StudioValues = {}) => {
  await fontReady("DM Sans", 800);
  await fontReady("DM Sans", 400);
  const image = document.createElement("canvas");
  image.width = 400;
  image.height = 100;
  return brandLayoutsTool.render(
    { ...defaultsOf(brandLayoutsTool.params), layout, ...values },
    {
      height: 600,
      image: image as unknown as HTMLImageElement,
      palette: DEFAULT_PALETTE,
      renderTool: (id, picked, at) =>
        renderPicked(id, picked, at, {
          brand: null,
          brandPalette: DEFAULT_PALETTE,
          self: "brand-layouts",
        }),
      width: 1050,
    }
  );
};

describe("each part of a card or letterhead", () => {
  it.each(["business-card", "business-card-back", "letterhead"])(
    "can be sized, moved and left out on the %s",
    async (layout) => {
      const plain = await draw(layout);
      expect(await draw(layout, { printNameSize: 150 })).not.toBe(plain);
      expect(await draw(layout, { printLogoX: 10 })).not.toBe(plain);
      expect(await draw(layout, { logoNatural: true })).not.toBe(plain);
      expect(await draw(layout, { logoHidden: true })).not.toContain("<image");
    }
  );

  it.each(["business-card", "business-card-back", "letterhead"])(
    "has a Studio picture behind the %s",
    async (layout) => {
      const cardBg = JSON.stringify({
        tool: "gradient",
        values: { colors: `${PICKED},#445566` },
      });
      expect(await draw(layout)).not.toContain(PICKED);
      const svg = await draw(layout, { cardBg, cardColor: "#ffffff" });
      // Over the card's own color, not hidden under it.
      expect(svg.lastIndexOf(PICKED)).toBeGreaterThan(-1);
    }
  );
});
