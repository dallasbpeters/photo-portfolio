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

/** How far down the page the first shape in the picked color starts. */
const yOfInk = (svg: string): number => {
  const d = svg.match(
    new RegExp(`<path d="M[\\d.-]+[ ,]([\\d.-]+)[^"]*" fill="${PICKED}"`)
  );
  return Number(d?.[1] ?? Number.NaN);
};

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

  it("sets a rule's thickness in points", async () => {
    // A US Letter page is 612 points across 2550 pixels: 6 points is 25.
    const svg = await draw({ headRuleColor: PICKED, headRulePt: 6 });
    expect(svg).toMatch(new RegExp(`<rect [^>]*height="25" fill="${PICKED}"`));
    // A thickness saved as a percent still draws, until points are set.
    expect(await draw({ headRuleWeight: 400 })).not.toBe(await draw());
  });

  it("moves the company name to the footer, over the contact lines", async () => {
    const top = await draw({ printNameColor: PICKED });
    const low = await draw({ namePlace: "footer", printNameColor: PICKED });
    expect(low).not.toBe(top);
    expect(yOfInk(low)).toBeGreaterThan(2500);
    expect(yOfInk(top)).toBeLessThan(800);
    // With the contact lines elsewhere, the footer still has its rule.
    expect(
      await draw({
        contactPlace: "side",
        footRuleColor: PICKED,
        namePlace: "footer",
      })
    ).toContain(PICKED);
  });

  it("gives the logo, the name and the contact lines a background each", async () => {
    const drawn = await Promise.all(
      ["Logo", "Name", "Contact"].map((block) =>
        draw({
          [`print${block}Back`]: true,
          [`print${block}BackColor`]: PICKED,
        })
      )
    );
    for (const svg of drawn) {
      expect(svg).toMatch(new RegExp(`<rect [^>]*fill="${PICKED}"`));
    }
    // The background is round the ink, not the whole column.
    const width = Number(
      (await draw({ printNameBack: true, printNameBackColor: PICKED })).match(
        new RegExp(`width="([\\d.]+)" height="[\\d.]+" fill="${PICKED}"`)
      )?.[1]
    );
    expect(width).toBeGreaterThan(50);
    expect(width).toBeLessThan(1500);
  });

  it("sets a person's name and role over the contact lines, each in its own face", async () => {
    await fontReady("DM Sans", 700);
    const plain = await draw();
    expect(await draw({ person: " ", role: "" })).toBe(plain);
    const who = { person: "Ada Lovelace", role: "Analyst" };
    const named = await draw({ ...who, printPersonColor: PICKED });
    expect(named).not.toBe(plain);
    // In the footer, with the contact lines.
    expect(yOfInk(named)).toBeGreaterThan(2500);
    expect(await draw({ ...who, printRoleColor: PICKED })).toContain(PICKED);
    // In the side column or the header when the contact lines are there.
    const side = await draw({
      ...who,
      contactPlace: "side",
      printPersonColor: PICKED,
    });
    expect(yOfInk(side)).toBeLessThan(1500);
    // A weight or a size of its own changes the drawing.
    expect(await draw({ ...who, printPersonWeight: "400" })).not.toBe(
      await draw(who)
    );
    expect(await draw({ ...who, printRoleSize: 200 })).not.toBe(
      await draw(who)
    );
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
