import { describe, expect, it } from "vitest";
import { EMPTY_KIT, sanitizeKitDoc } from "../../config/brandKit";
import { resolveKitDoc } from "../../config/brandKitInherit";
import {
  cleanKitMotion,
  MAX_MOTION,
  MOTION_HEIGHT,
} from "../../config/kitMotion";

const FOLDER = "https://pretext.dallaspeters.com/#/manuscript-folder";

describe("kit motion", () => {
  it("keeps a web link with its name, note and height", () => {
    const [m] = cleanKitMotion([
      {
        height: 480,
        id: "folder",
        label: " Folder ",
        note: "Mess to page.",
        url: FOLDER,
      },
    ]);
    expect(m).toEqual({
      height: 480,
      id: "folder",
      label: "Folder",
      note: "Mess to page.",
      url: FOLDER,
    });
  });

  it("drops a link that is not a web page", () => {
    expect(
      cleanKitMotion([
        { url: "javascript:alert(1)" },
        { url: "data:text/html,hi" },
        { url: "" },
        { url: "not a link" },
      ])
    ).toEqual([]);
  });

  it("holds the height in range, and gives a missing one the default", () => {
    const [low, high, none] = cleanKitMotion([
      { height: 2, url: FOLDER },
      { height: 99_999, url: FOLDER },
      { url: FOLDER },
    ]);
    expect(low?.height).toBe(MOTION_HEIGHT.min);
    expect(high?.height).toBe(MOTION_HEIGHT.max);
    expect(none?.height).toBe(MOTION_HEIGHT.default);
  });

  it("gives each entry its own id, and keeps no more than the limit", () => {
    const many = cleanKitMotion(
      Array.from({ length: MAX_MOTION + 5 }, () => ({
        id: "same",
        url: FOLDER,
      }))
    );
    expect(many).toHaveLength(MAX_MOTION);
    expect(new Set(many.map((m) => m.id)).size).toBe(MAX_MOTION);
  });

  it("is part of a kit, and a sub-brand without any uses its parent's", () => {
    const parent = sanitizeKitDoc({
      motion: [{ label: "Folder", url: FOLDER }],
    });
    expect(parent.motion).toHaveLength(1);
    expect(sanitizeKitDoc({}).motion).toEqual([]);
    expect(resolveKitDoc(EMPTY_KIT, parent).motion).toEqual(parent.motion);
  });
});
