import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { cutPicture } from "../../../api/_lib/coverCut";
import { coverSize } from "../../../config/coverScene";

/** Blue, with a red middle half, so what is kept can be told apart. */
const drawn = async (w: number, h: number) =>
  await sharp({
    create: { background: "#0b41e0", channels: 3, height: h, width: w },
  })
    .composite([
      {
        input: {
          create: {
            background: "#a7002a",
            channels: 3,
            height: Math.round(h / 2),
            width: w,
          },
        },
      },
    ])
    .png()
    .toBuffer();

describe("cutPicture", () => {
  it("keeps the middle, in the size's own shape", async () => {
    const cut = await cutPicture(
      await drawn(1200, 400),
      coverSize("li-banner")
    );
    const { h = 1, w = 0 } = cut ?? {};
    const size = coverSize("li-banner");
    expect(w / h).toBeCloseTo(size.w / size.h, 1);
    const { dominant } = await sharp(cut?.bytes).stats();
    expect(dominant.r).toBeGreaterThan(dominant.b);
  });

  it("leaves a picture of the right shape as it came", async () => {
    expect(await cutPicture(await drawn(1024, 576), coverSize("cover"))).toBe(
      null
    );
  });

  it("brings a screen's picture down to twice its size, and no print's", async () => {
    const big = await drawn(3000, 3000);
    expect(await cutPicture(big, coverSize("ig-profile"))).toMatchObject({
      h: coverSize("ig-profile").h * 2,
    });
    const print = await cutPicture(big, coverSize("print-in:4x6@300"));
    expect(print).toMatchObject({ h: 3000, w: 2000 });
  });
});
