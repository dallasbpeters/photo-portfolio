import { describe, expect, it } from "vitest";
import { AD_SIZES } from "../../config/adLayout";
import { COVER_MODELS, coverModel } from "../../config/coverModels";
import { printCheck, printForecast } from "../../config/coverPrint";
import { COVER_SIZES, coverSize } from "../../config/coverScene";
import { bandWords, cutTo, cutWords, keptOf } from "../../config/coverShapes";
import { COVER_TEMPLATES, coverTemplate } from "../../config/coverTemplates";
import { GUIDE_PLATFORMS } from "../../config/guideSocialPosts";
import {
  POST_KINDS,
  postKindOf,
  postSizeFor,
  postSizes,
} from "../../config/postSizes";
import { rangeSizes } from "../../config/printRange";
import { printSpecOf } from "../../config/printSize";

const MM = 25.4;

describe("COVER_TEMPLATES", () => {
  it("has every network's size and every screen's, as they are listed", () => {
    for (const size of AD_SIZES.filter(({ group }) => group !== "Print")) {
      expect(coverTemplate(size.id)).toMatchObject({ h: size.h, w: size.w });
    }
  });

  it("has every product the site prints, to within 2 mm", () => {
    for (const { label, mm } of rangeSizes()) {
      const found = COVER_TEMPLATES.some(
        ({ inches }) =>
          inches &&
          Math.abs(inches.w * MM - mm[0]) <= 2 &&
          Math.abs(inches.h * MM - mm[1]) <= 2
      );
      expect(found, `${label} ${mm.join("×")}`).toBe(true);
    }
  });

  it("lists nothing twice, and finds each by its id", () => {
    const ids = [...COVER_SIZES, ...COVER_TEMPLATES].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(coverSize(id).id).toBe(id);
    }
  });

  it("gives a print size that a frame's title says again", () => {
    const poster = coverTemplate("print-in:24x36@300");
    expect(poster).toMatchObject({ h: 10_800, under: "Posters", w: 7200 });
    expect(printSpecOf("Print · 24×36 in · 7200×10800")).toMatchObject({
      h: 36,
      w: 24,
    });
  });
});

describe("the cut", () => {
  it("says what is kept, and nothing where the shape is the same", () => {
    const wide = { h: 1024, w: 3072 };
    expect(keptOf(wide, { h: 1, w: 4 })).toEqual({ h: 0.75, w: 1 });
    expect(cutTo(wide, { h: 396, w: 1584 })).toEqual({ h: 768, w: 3072 });
    expect(cutWords(wide, { h: 1, w: 4 })).toContain(
      "middle 75% of the height"
    );
    expect(cutWords({ h: 9, w: 16 }, { h: 1440, w: 2560 })).toBe("");
  });

  it("tells a theme's picture where to keep what matters, in a deep cut", () => {
    const wide = { h: 1008, w: 1920 };
    expect(bandWords(wide, { h: 396, w: 1584 })).toContain(
      "sit in the middle 45% of the height"
    );
    expect(bandWords(wide, { h: 627, w: 1200 })).toBe("");
    expect(bandWords(wide, { h: 900, w: 1600 })).toBe("");
  });
});

describe("how a print comes out", () => {
  it("is soft for a picture too small for a poster, sharp on a card", () => {
    const gpt = coverModel("gpt");
    expect(printForecast(gpt, coverSize("print-in:24x36@300"))?.sharp).toBe(
      false
    );
    expect(printForecast(gpt, coverSize("print-in:3.5x2@300"))?.sharp).toBe(
      true
    );
    expect(printForecast(gpt, coverSize("ig-square"))).toBeNull();
  });

  it("never warns about a model that draws shapes", () => {
    const poster = coverSize("print-in:24x36@300");
    for (const model of COVER_MODELS.filter((m) => m.format === "svg")) {
      expect(printForecast(model, poster)).toBeNull();
    }
  });

  it("counts the dots of a picture as it is", () => {
    expect(
      printCheck({ h: 3000, w: 2400 }, { inches: { h: 10, w: 8 } })
    ).toEqual({ dots: 300, sharp: true });
  });
});

describe("postSizes", () => {
  it("has a size that exists for every kind of post", () => {
    expect([...POST_KINDS].sort()).toEqual(Object.keys(GUIDE_PLATFORMS).sort());
    for (const kind of POST_KINDS) {
      expect(postSizes(kind).length, kind).toBeGreaterThan(0);
    }
  });

  it("starts at the cover's own size, or else the nearest shape", () => {
    expect(postKindOf("ig-square")).toBe("instagram-post");
    expect(postKindOf("cover")).toBeNull();
    const cover = { height: 1440, size: "cover", width: 2560 };
    expect(postSizeFor("instagram-post", cover).id).toBe("ig-landscape");
    expect(
      postSizeFor("instagram-post", { ...cover, size: "ig-square" }).id
    ).toBe("ig-square");
  });
});
