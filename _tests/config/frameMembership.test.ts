import { describe, expect, it } from "vitest";
import {
  eject,
  holders,
  holdLayers,
  NO_FRAME,
  rehome,
  settleMembership,
} from "../../config/frameMembership";
import { containedBy, withinFrame } from "../../config/graph";

const box = (
  id: string,
  kind: string,
  x: number,
  y: number,
  w: number,
  h: number,
  frameId?: string
) => ({
  config: frameId === undefined ? null : { frame: frameId },
  height: h,
  id,
  kind,
  width: w,
  x,
  y,
});

const frame = box("f", "frame", 0, 0, 500, 500);

describe("frame membership", () => {
  it("keeps the old rule for items that store nothing: by centre", () => {
    const inside = box("a", "text", 10, 10, 50, 50);
    const outside = box("b", "text", 900, 10, 50, 50);
    expect(
      containedBy(frame, [frame, inside, outside]).map((i) => i.id)
    ).toEqual(["a"]);
  });

  it("holds a stored member wherever it is", () => {
    const far = box("a", "text", 2000, 2000, 50, 50, "f");
    expect(containedBy(frame, [frame, far]).map((i) => i.id)).toEqual(["a"]);
    expect(withinFrame(frame, [frame, far]).map((i) => i.id)).toEqual(["a"]);
  });

  it("lets an ejected item sit on the frame without being in it", () => {
    const on = box("a", "text", 10, 10, 50, 50, NO_FRAME);
    expect(containedBy(frame, [frame, on])).toEqual([]);
  });

  it("falls back to position when the stored frame is gone", () => {
    const orphan = box("a", "text", 10, 10, 50, 50, "gone");
    expect(holders([frame, orphan]).get("a")).toBe("f");
  });

  it("does not loop on frames that store each other", () => {
    const a = box("A", "frame", 0, 0, 100, 100, "B");
    const b = box("B", "frame", 500, 0, 100, 100, "A");
    const item = box("i", "text", 10, 10, 10, 10, "A");
    expect(withinFrame(b, [a, b, item]).map((i) => i.id)).toEqual(["A", "i"]);
  });
});

describe("settleMembership", () => {
  it("keeps a dragged item in the frame it was in, and stores it", () => {
    const before = [frame, box("a", "text", 10, 10, 50, 50)];
    const after = [frame, box("a", "text", 900, 10, 50, 50)];
    const next = settleMembership(after, before, ["a"]);
    expect(next[1]?.config).toEqual({ frame: "f" });
  });

  it("puts a loose item dropped on a frame into it", () => {
    const before = [frame, box("a", "text", 900, 10, 50, 50)];
    const after = [frame, box("a", "text", 10, 10, 50, 50)];
    expect(settleMembership(after, before, ["a"])[1]?.config).toEqual({
      frame: "f",
    });
  });

  it("lets an ejected item join a frame it is dropped on", () => {
    const before = [frame, box("a", "text", 900, 10, 50, 50, NO_FRAME)];
    const after = [frame, box("a", "text", 10, 10, 50, 50, NO_FRAME)];
    expect(settleMembership(after, before, ["a"])[1]?.config).toEqual({
      frame: "f",
    });
  });

  it("changes nothing for a loose item dropped on open board", () => {
    const before = [frame, box("a", "text", 900, 10, 50, 50)];
    const after = [frame, box("a", "text", 1200, 10, 50, 50)];
    expect(settleMembership(after, before, ["a"])).toBe(after);
  });
});

describe("eject and holdLayers", () => {
  it("ejects, and the frame editor does not take an ejected layer back", () => {
    const before = [frame, box("a", "text", 10, 10, 50, 50)];
    const out = eject(before, new Set(["a"]));
    expect(out[1]?.config).toEqual({ frame: NO_FRAME });
    expect(holdLayers(before, out, "f")[1]?.config).toEqual({
      frame: NO_FRAME,
    });
  });

  it("stores the frame on its layers when the frame editor changes them", () => {
    const before = [frame, box("a", "text", 10, 10, 50, 50)];
    const moved = [frame, box("a", "text", 900, 10, 50, 50)];
    expect(holdLayers(before, moved, "f")[1]?.config).toEqual({ frame: "f" });
  });

  it("takes a new layer placed on the frame, not new frames beside it", () => {
    const before = [frame, box("a", "text", 10, 10, 50, 50)];
    const next = [
      ...before,
      box("new", "text", 20, 20, 50, 50),
      box("f2", "frame", 2000, 0, 400, 400),
      box("a2", "text", 2010, 10, 50, 50),
    ];
    const out = holdLayers(before, next, "f");
    expect(out[2]?.config).toEqual({ frame: "f" });
    // "Make every size": the copies stay with their own frames.
    expect(out[3]?.config).toBeNull();
    expect(out[4]?.config).toBeNull();
    expect(holders(out).get("a2")).toBe("f2");
  });
});

describe("copies", () => {
  it("are held by the frame's copy, or by none when their frame stayed", () => {
    const copies = [
      box("a2", "text", 0, 0, 10, 10, "f"),
      box("b2", "text", 0, 0, 10, 10, "elsewhere"),
      box("c2", "text", 0, 0, 10, 10, NO_FRAME),
      box("d2", "text", 0, 0, 10, 10),
    ];
    const out = rehome(copies, new Map([["f", "f2"]]));
    expect(out.map((c) => c.config)).toEqual([
      { frame: "f2" },
      {},
      { frame: NO_FRAME },
      null,
    ]);
  });
});
