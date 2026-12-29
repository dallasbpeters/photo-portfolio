import { describe, expect, it } from "vitest";
import {
  currentChoiceOf,
  resizeDocument,
  sizeGroupsFor,
  TURN,
  turnedSizeOf,
} from "../../../boards/creative/resizeDocument";
import { AD_SIZES, sizeFromTitle, sizeTitle } from "../../../config/adLayout";
import type { BoardItem } from "../../../types";

const size = (id: string) => {
  const found = AD_SIZES.find((s) => s.id === id);
  if (!found) {
    throw new Error(id);
  }
  return found;
};

const card = size("print-card-uk");
const frame = {
  body: sizeTitle(card),
  fontSize: null,
  height: 325,
  id: "f",
  kind: "frame",
  width: 502,
  x: 0,
  y: 0,
  z: 1,
} as BoardItem;
const logo = {
  fontSize: null,
  height: 40,
  id: "logo",
  kind: "photo",
  width: 40,
  x: 20,
  y: 20,
  z: 2,
} as BoardItem;

describe("resizeDocument", () => {
  it("knows the listed size a frame is", () => {
    expect(currentChoiceOf(frame)?.id).toBe("print-card-uk");
  });

  it("lists the frame's own group first", () => {
    expect(sizeGroupsFor(frame)[0]?.group).toBe("Print");
  });

  it("turns a listed size to its listed partner", () => {
    expect(turnedSizeOf(frame).id).toBe("print-card-uk-tall");
  });

  it("sets the new size in the title and lays the design out again", () => {
    const out = resizeDocument([frame, logo], frame, "print-a4");
    expect(out?.size.id).toBe("print-a4");
    const next = out?.items.find((i) => i.id === "f");
    expect(sizeFromTitle(next?.body)).toEqual({ h: 3508, w: 2480 });
    expect(next?.height).toBeGreaterThan(next?.width ?? 0);
    expect(out?.items.find((i) => i.id === "logo")).toBeDefined();
  });

  it("turns the document sideways", () => {
    const out = resizeDocument([frame, logo], frame, TURN);
    const next = out?.items.find((i) => i.id === "f");
    expect(sizeFromTitle(next?.body)).toEqual({ h: 1004, w: 650 });
  });

  it("changes nothing for the size it already is or an unknown id", () => {
    expect(resizeDocument([frame], frame, "print-card-uk")).toBeNull();
    expect(resizeDocument([frame], frame, "nope")).toBeNull();
  });
});
