import { describe, expect, it } from "vitest";
import {
  cleanPageIcon,
  parsePageIcon,
  storePageIcon,
} from "../../config/pageIcon.js";

/**
 * A page's icon: a name from the curated set as before, or any icon of the
 * full pack saved with its drawing, checked so it can only draw shapes.
 */

const drawing = [
  ["path", { d: "M2 2h20v20H2z", stroke: "currentColor", strokeWidth: 1.5 }],
];

describe("page icons", () => {
  it("keeps a plain name as it always was", () => {
    expect(cleanPageIcon("FlashIcon")).toBe("FlashIcon");
    expect(parsePageIcon("FlashIcon")).toEqual({
      name: "FlashIcon",
      svg: null,
    });
  });

  it("saves any icon with its drawing, and reads it back", () => {
    const stored = storePageIcon("Atom01Icon", drawing);
    expect(stored).toContain("Atom01Icon");
    expect(parsePageIcon(stored)?.svg).toEqual(drawing);
    expect(cleanPageIcon(stored)).toBe(stored);
  });

  it("never keeps a script, an event handler or a link in a drawing", () => {
    const bad = JSON.stringify({
      name: "BadIcon",
      svg: [["path", { d: "M0 0", href: "javascript:x", onclick: "alert(1)" }]],
    });
    expect(cleanPageIcon(bad)).not.toContain("onclick");
    expect(cleanPageIcon(bad)).not.toContain("javascript");
    expect(
      cleanPageIcon(JSON.stringify({ name: "X", svg: [["script", {}]] }))
    ).toBe("X");
  });

  it("refuses what isn't an icon", () => {
    expect(cleanPageIcon("<img onerror=x>")).toBeNull();
    expect(cleanPageIcon(42)).toBeNull();
    expect(cleanPageIcon("")).toBeNull();
  });
});
