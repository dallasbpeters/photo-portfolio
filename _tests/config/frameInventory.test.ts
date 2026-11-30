import { describe, expect, it } from "vitest";
import {
  cleanTags,
  framesOf,
  matchesQuery,
  parseTagInput,
  statusOf,
} from "../../config/frameInventory";

const box = (
  id: string,
  kind: string,
  x: number,
  y: number,
  size: number,
  extra: Partial<{ body: string; config: Record<string, unknown> }> = {}
) => ({
  body: extra.body ?? null,
  config: extra.config ?? null,
  height: size,
  id,
  kind,
  width: size,
  x,
  y,
});

describe("framesOf", () => {
  it("lists frames in reading order with what each holds", () => {
    const items = [
      box("lower", "frame", 0, 500, 300, { body: "Lower" }),
      box("upper", "frame", 0, 0, 300, {
        config: { status: "approved", tags: ["Print", "print", " q4 "] },
      }),
      box("pic", "photo", 10, 10, 50),
      box("note", "note", 20, 520, 40),
      box("outside", "photo", 900, 900, 50),
    ];
    const frames = framesOf(items, (i) =>
      i.kind === "photo" ? `${i.id}.jpg` : null
    );
    expect(frames.map((f) => f.id)).toEqual(["upper", "lower"]);
    expect(frames[0]).toMatchObject({
      count: 1,
      name: "Untitled frame",
      status: "approved",
      tags: ["print", "q4"],
      thumb: "pic.jpg",
    });
    expect(frames[1]).toMatchObject({
      count: 1,
      name: "Lower",
      status: "draft",
      thumb: null,
    });
  });
});

describe("frame fields", () => {
  it("treats an unknown status as a draft", () => {
    expect(statusOf({ status: "shipped" })).toBe("draft");
    expect(statusOf(null)).toBe("draft");
  });

  it("cleans tags", () => {
    expect(cleanTags("x")).toEqual([]);
    expect(parseTagInput("Logo, print,, logo")).toEqual(["logo", "print"]);
  });

  it("searches names and tags", () => {
    const entry = { name: "Hero poster", tags: ["print"] };
    expect(matchesQuery(entry, "hero")).toBe(true);
    expect(matchesQuery(entry, "PRI")).toBe(true);
    expect(matchesQuery(entry, "web")).toBe(false);
    expect(matchesQuery(entry, "  ")).toBe(true);
  });
});
