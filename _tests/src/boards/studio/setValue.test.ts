import { describe, expect, it } from "vitest";
import { LOGO_SHAPE_PARAMS } from "../../../../src/boards/studio/generators/logoShape";
import { setValue } from "../../../../src/boards/studio/setValue";

const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
const PICK = JSON.stringify({ tool: "shapes", values: {} });

describe("setValue", () => {
  it("drops Logo Type's SVG when a shape from another tool is picked", () => {
    const next = setValue(LOGO_SHAPE_PARAMS, { shapeSvg: SVG }, "shape", PICK);
    expect(next.shape).toBe(PICK);
    expect(next.shapeSvg).toBe("");
  });

  it("drops the other tool's shape when an SVG is picked", () => {
    const next = setValue(LOGO_SHAPE_PARAMS, { shape: PICK }, "shapeSvg", SVG);
    expect(next.shapeSvg).toBe(SVG);
    expect(next.shape).toBe("");
  });

  it("takes every shape away when the shape is set to None", () => {
    // An SVG picked earlier stayed behind the words after None was chosen.
    const next = setValue(
      LOGO_SHAPE_PARAMS,
      { shape: "", shapeSvg: SVG },
      "shape",
      ""
    );
    expect(next.shape).toBe("");
    expect(next.shapeSvg).toBe("");
  });

  it("changes any other setting on its own", () => {
    expect(
      setValue(
        LOGO_SHAPE_PARAMS,
        { shape: PICK, shapeSvg: SVG },
        "shapeSize",
        80
      )
    ).toEqual({ shape: PICK, shapeSize: 80, shapeSvg: SVG });
  });
});
