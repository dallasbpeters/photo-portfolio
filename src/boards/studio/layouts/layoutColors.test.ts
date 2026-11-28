import { beforeAll, expect, it } from "vitest";
import { fontReady } from "../generators/vectorType";
import { DEFAULT_PALETTE, defaultsOf } from "../tools";
import { contrast } from "./colorMath";
import { rolesOf } from "./layoutKit";
import { socialLayoutsTool as tool } from "./socialLayouts";
import { type Op, recording } from "./tape";

const WORDS = {
  body: "Labs produce evidence fast.\\nBoardrooms act slow.",
  headline: "Research moves. Decisions lag behind.",
  kicker: "The translation problem",
};

const textOps = (ops: Op[]) =>
  ops.filter((o): o is Extract<Op, { kind: "text" }> => o.kind === "text");

beforeAll(async () => {
  await fontReady("DM Sans", 800);
  await fontReady("DM Sans", 400);
});

it("keeps the ink readable on a Background picked against the theme", () => {
  const v = { ...defaultsOf(tool.params), bgColor: "#000000", theme: "light" };
  const c = rolesOf(DEFAULT_PALETTE, v);
  expect(contrast(c.ink, c.ground)).toBeGreaterThanOrEqual(4.5);
  // The numbered list's items read on it too.
  const ops = recording(() =>
    tool.render(
      { ...v, ...WORDS, body: "Labs produce evidence fast.", layout: "list" },
      { height: 1350, image: null, palette: DEFAULT_PALETTE, width: 1080 }
    )
  );
  const item = textOps(ops).find((o) => o.text.startsWith("Labs"));
  expect(item).toBeTruthy();
  expect(contrast(item?.fill ?? "#000", "#000000")).toBeGreaterThanOrEqual(4.5);
});

it("puts a picked photo behind a layout with no place for one", () => {
  const picture = document.createElement("canvas");
  picture.width = 40;
  picture.height = 40;
  const at = { height: 1080, palette: DEFAULT_PALETTE, width: 1080 };
  const photosIn = (layout: string) =>
    recording(() =>
      tool.render(
        { ...defaultsOf(tool.params), ...WORDS, layout },
        { ...at, image: picture as unknown as HTMLImageElement }
      )
    ).filter((o) => o.kind === "photo");
  const [behind] = photosIn("list");
  expect(behind).toMatchObject({ h: 1080, w: 1080, x: 0, y: 0 });
  // A layout with its own place for it draws it there, once.
  expect(photosIn("photo-full")).toHaveLength(1);
  // The testimonial's picture is its avatar, not a background.
  expect(
    photosIn("testimonial").some((p) => p.kind === "photo" && p.w === 1080)
  ).toBe(false);
});
