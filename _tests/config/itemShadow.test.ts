import { describe, expect, it } from "vitest";
import { parseIncomingItem } from "../../api/_lib/boardItemParse";
import {
  cleanItemShadow,
  itemShadowCss,
  presetOf,
  SHADOW_PRESETS,
} from "../../config/itemShadow";

describe("item shadow", () => {
  it("keeps a well-formed shadow, in range", () => {
    expect(
      cleanItemShadow({
        blur: 999,
        color: "#FF0000",
        opacity: 0.456,
        spread: -4,
        x: 2.4,
        y: 8,
      })
    ).toEqual({
      blur: 200,
      color: "#ff0000",
      opacity: 0.46,
      spread: -4,
      x: 2,
      y: 8,
    });
  });

  it("refuses anything incomplete or unsafe", () => {
    expect(cleanItemShadow({ blur: 4 })).toBeNull();
    expect(
      cleanItemShadow({
        blur: 4,
        color: "red;}",
        opacity: 1,
        spread: 0,
        x: 0,
        y: 0,
      })
    ).toBeNull();
  });

  it("draws as a CSS box shadow and matches its preset", () => {
    const m = SHADOW_PRESETS[1].shadow;
    expect(itemShadowCss(m)).toBe("0px 6px 16px -2px rgb(0 0 0 / 0.2)");
    expect(presetOf(m)).toBe("m");
    expect(presetOf(null)).toBe("none");
    expect(presetOf({ ...m, x: 3 })).toBeNull();
  });

  it("survives the board save on a browser node", () => {
    const { shadow } = SHADOW_PRESETS[2];
    const item = parseIncomingItem({
      body: null,
      config: { shadow, url: "https://example.com" },
      height: 600,
      id: "3f1c7a52-8f0e-4c1a-9d1e-2b7a1c9e4f10",
      kind: "op",
      nodeType: "browser",
      width: 800,
      x: 0,
      y: 0,
      z: 0,
    });
    expect(item?.config?.shadow).toEqual(shadow);
  });
});
