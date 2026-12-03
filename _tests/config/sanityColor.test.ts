import { expect, it } from "vitest";
import {
  fromSanityColor,
  parseCssColor,
  sameCssColor,
  toSanityColor,
} from "../../config/sanityColor.js";
import {
  builderValueOf,
  propChanges,
  propDoc,
} from "../../config/sanityProps.js";

const source = { dataset: "production", projectId: "6bd3kvum" };

it("reads hex and rgb colors, and nothing else", () => {
  expect(parseCssColor("#0D23BD")).toEqual({ a: 1, b: 189, g: 35, r: 13 });
  expect(parseCssColor("#ffffff00")?.a).toBe(0);
  expect(parseCssColor("#fff")).toEqual({ a: 1, b: 255, g: 255, r: 255 });
  expect(parseCssColor("rgba(0, 0, 0, 0.22)")).toEqual({
    a: 0.22,
    b: 0,
    g: 0,
    r: 0,
  });
  expect(parseCssColor("var(--ink)")).toBeNull();
});

it("goes to the picker and back as the same color", () => {
  for (const css of ["#0d23bd", "#ffffff00", "rgba(255, 255, 255, 0.1)"]) {
    const picked = toSanityColor(css);
    expect(picked).not.toBeNull();
    expect(sameCssColor(fromSanityColor(picked ?? {}) ?? "", css)).toBe(true);
  }
  expect(fromSanityColor({ alpha: 0.5, hex: "#000000" })).toBe(
    "rgba(0, 0, 0, 0.5)"
  );
});

it("keeps the builder's spelling until the color is changed in Sanity", () => {
  const prop = propDoc("fill", { type: "color" }, "#F5F5F7");
  expect(prop?.colorValue?.hex).toBe("#f5f5f7");
  expect(prop && builderValueOf(prop, "#F5F5F7", source)).toBe("#F5F5F7");
  if (!prop?.colorValue) {
    throw new Error("no picker value");
  }
  prop.colorValue = { _type: "color", alpha: 0.5, hex: "#ff0000" };
  expect(builderValueOf(prop, "#F5F5F7", source)).toBe("rgba(255, 0, 0, 0.5)");
});

it("keeps a color the picker can't hold as text", () => {
  const prop = propDoc("fill", { type: "color" }, "var(--brand)");
  expect(prop?.colorValue).toBeUndefined();
  expect(prop && builderValueOf(prop, undefined, source)).toBe("var(--brand)");
});

it("gives a color stored as text its picker value on the next sync", () => {
  const now = propDoc("fill", { type: "color" }, "#0d23bd");
  if (!now) {
    throw new Error("no prop");
  }
  const { colorValue: _picker, ...before } = now;
  const text = JSON.stringify(
    propChanges("doc", 'props[_key=="fill"]', before, now, source)
  );
  expect(text).toContain("colorValue");
  expect(propChanges("doc", "p", now, now, source)).toEqual([]);
});
