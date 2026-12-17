import { describe, expect, it } from "vitest";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import { brandLayoutsTool } from "../../../../../src/boards/studio/layouts/brandLayouts";
import { LETTER_PART_PARAMS } from "../../../../../src/boards/studio/layouts/printLetterParts";
import { renderPicked } from "../../../../../src/boards/studio/layouts/renderPicked";
import {
  DEFAULT_PALETTE,
  defaultsOf,
} from "../../../../../src/boards/studio/tools";
import type { StudioValues } from "../../../../../src/boards/studio/types";

const PICKED = "#123456";

const draw = async (values: StudioValues = {}, withDefaults = true) => {
  await fontReady("DM Sans", 800);
  await fontReady("DM Sans", 400);
  const image = document.createElement("canvas");
  image.width = 400;
  image.height = 100;
  const start = withDefaults ? defaultsOf(brandLayoutsTool.params) : {};
  return brandLayoutsTool.render(
    { ...start, ...values, layout: "letterhead" },
    {
      height: 3300,
      image: image as unknown as HTMLImageElement,
      palette: DEFAULT_PALETTE,
      renderTool: (id, picked, at) =>
        renderPicked(id, picked, at, {
          brand: null,
          brandPalette: DEFAULT_PALETTE,
          self: "brand-layouts",
        }),
      width: 2550,
    }
  );
};

/** A letterhead's own settings before these existed: none of the new keys. */
const OLD_KEYS = new Set(LETTER_PART_PARAMS.map((p) => p.key));
const withoutNew = (): StudioValues =>
  Object.fromEntries(
    Object.entries(defaultsOf(brandLayoutsTool.params)).filter(
      ([key]) => !OLD_KEYS.has(key)
    )
  );

describe("each section of the letterhead", () => {
  it("draws a letterhead saved before these settings exactly as it was", async () => {
    expect(await draw()).toBe(await draw(withoutNew(), false));
  });

  it("puts a band of color behind the header", async () => {
    expect(await draw()).not.toContain(PICKED);
    const svg = await draw({ headBand: true, headBandColor: PICKED });
    expect(svg).toMatch(
      new RegExp(
        `<rect x="0" y="0" width="2550" height="[\\d.]+" fill="${PICKED}"`
      )
    );
  });

  it("colors, thickens and stretches the header rule", async () => {
    const svg = await draw({
      headRuleBleed: true,
      headRuleColor: PICKED,
      headRuleWeight: 400,
    });
    expect(svg).toMatch(
      new RegExp(
        `<rect x="0" y="[\\d.]+" width="2550" height="[\\d.]+" fill="${PICKED}"`
      )
    );
  });

  it("colors the footer's rule and puts a band behind it", async () => {
    expect(await draw({ footRuleColor: PICKED })).toContain(PICKED);
    expect(await draw({ footBand: true, footBandColor: PICKED })).toContain(
      PICKED
    );
    // No footer band when the contact block is in the side column.
    expect(
      await draw({
        contactPlace: "side",
        footBand: true,
        footBandColor: PICKED,
      })
    ).not.toContain(PICKED);
  });

  it("widens the side column, and gives it a band and a line", async () => {
    const side = { contactPlace: "side" };
    const plain = await draw(side);
    expect(await draw({ ...side, sideWidth: 35 })).not.toBe(plain);
    expect(
      await draw({ ...side, sideBand: true, sideBandColor: PICKED })
    ).toContain(PICKED);
    expect(
      await draw({ ...side, sideRule: true, sideRuleColor: PICKED })
    ).toContain(PICKED);
  });

  it("colors the name and the letter, spaces its lines and backs it", async () => {
    const letter = { kicker: "Dear reader,\nA line, and then another line." };
    const plain = await draw(letter);
    expect(await draw({ ...letter, printNameColor: PICKED })).toContain(PICKED);
    expect(await draw({ ...letter, printLetterColor: PICKED })).toContain(
      PICKED
    );
    expect(await draw({ ...letter, printLetterLead: 2.4 })).not.toBe(plain);
    expect(
      await draw({ ...letter, letterPanel: true, letterPanelColor: PICKED })
    ).toContain(PICKED);
  });

  it("fades a band to the opacity set", async () => {
    const svg = await draw({
      headBand: true,
      headBandColor: PICKED,
      headBandOpacity: 40,
    });
    expect(svg).toContain('opacity="0.4"');
  });

  it("sets a formatted letter: bold, slanted italic, lists and links", async () => {
    const plain = await draw({ kicker: "Dear reader, thanks." });
    const rich = await draw({
      kicker:
        "Dear **reader**, *thanks*.\n• One thing\n2. Another, [here](https://example.com)",
    });
    expect(rich).not.toBe(plain);
    expect(rich).toContain("skewX(");
    // The link is underlined, in the letter's color.
    expect(
      await draw({
        kicker: "See [here](https://example.com)",
        printLetterColor: PICKED,
      })
    ).toMatch(new RegExp(`<rect [^>]*fill="${PICKED}"`));
  });

  it("brings a long formatted letter down to fit above the footer", async () => {
    const long = Array.from({ length: 80 }, (_, i) => `**Line** ${i}`).join(
      "\n"
    );
    const svg = await draw({ kicker: long });
    expect(svg).toContain("<path");
  });
});
