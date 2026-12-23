import { describe, expect, it } from "vitest";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import { brandLayoutsTool } from "../../../../../src/boards/studio/layouts/brandLayouts";
import { pictureUrlsOf } from "../../../../../src/boards/studio/layouts/printPictures";
import {
  DEFAULT_PALETTE,
  defaultsOf,
} from "../../../../../src/boards/studio/tools";
import type { StudioValues } from "../../../../../src/boards/studio/types";

const URL_ONE = "https://example.com/one.jpg";

const canvasOf = (w: number, h: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas as unknown as HTMLImageElement;
};

const draw = async (
  layout: string,
  values: StudioValues = {},
  images: (HTMLImageElement | null)[] = []
) => {
  await fontReady("DM Sans", 800);
  await fontReady("DM Sans", 400);
  return brandLayoutsTool.render(
    { ...defaultsOf(brandLayoutsTool.params), layout, ...values },
    {
      height: 600,
      image: canvasOf(400, 100),
      images,
      palette: DEFAULT_PALETTE,
      width: 1050,
    }
  );
};

describe("pictures placed on a card or letterhead", () => {
  it("reads only the slots that hold an address", () => {
    expect(pictureUrlsOf({ printPicture2Url: ` ${URL_ONE} ` })).toEqual([
      null,
      URL_ONE,
      null,
    ]);
  });

  it.each(["business-card", "business-card-back", "letterhead"])(
    "draws a placed picture as a part of its own on the %s",
    async (layout) => {
      expect(await draw(layout)).not.toContain('data-block="Picture1"');
      const svg = await draw(layout, { printPicture1Url: URL_ONE }, [
        canvasOf(200, 200),
      ]);
      expect(svg).toContain('data-block="Picture1"');
      const moved = await draw(
        layout,
        { printPicture1Url: URL_ONE, printPicture1X: 20 },
        [canvasOf(200, 200)]
      );
      expect(moved).not.toBe(svg);
    }
  );
});
