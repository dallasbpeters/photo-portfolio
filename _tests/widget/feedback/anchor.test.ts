import { afterEach, describe, expect, it } from "vitest";
import {
  placeSpot,
  selectorFor,
  spotIn,
} from "../../../widget/feedback/anchor";

afterEach(() => {
  document.body.replaceChildren();
});

describe("feedback pins", () => {
  it("finds the same element again by its selector", () => {
    document.body.innerHTML =
      '<main><section data-framer-name="Hero"><p>a</p><p>b</p></section></main>';
    const target = document.querySelectorAll("p")[1] as Element;
    const selector = selectorFor(target);
    expect(document.querySelector(selector)).toBe(target);
  });

  it("stops at a stable id, but not a made-up one", () => {
    document.body.innerHTML =
      '<div id="pricing"><div id=":r1:"><span>x</span></div></div>';
    const span = document.querySelector("span") as Element;
    const selector = selectorFor(span);
    expect(selector.startsWith("#pricing")).toBe(true);
    expect(document.querySelector(selector)).toBe(span);
  });

  it("keeps a spot as shares of the element", () => {
    expect(
      spotIn({ height: 100, left: 10, top: 10, width: 200 }, 110, 60)
    ).toEqual({
      x: 0.5,
      y: 0.5,
    });
  });

  it("falls back to the saved page spot when the element is gone", () => {
    const at = placeSpot({
      selector: "#gone",
      view: { docX: 0, docY: 300 },
      x: 0.5,
      y: 0.5,
    });
    expect(at).toEqual({ left: 0, top: 300 });
  });
});
