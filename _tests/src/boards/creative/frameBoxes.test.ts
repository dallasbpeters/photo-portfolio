import { expect, it } from "vitest";
import { boxesOf, leadBox } from "../../../../src/boards/creative/frameBoxes";
import type { BoardItem } from "../../../../src/types";

const t = (id: string, x: number, y: number, size: number, role?: string) =>
  ({
    body: id,
    config: role ? { copyRole: role } : {},
    fontSize: size,
    id,
    kind: "text",
    x,
    y,
  }) as unknown as BoardItem;

it("lists the frame's text in reading order, with each layer's own job", () => {
  const empty = {
    background: null,
    body: null,
    cta: null,
    ctaShape: null,
    headline: null,
    image: null,
    logo: null,
  };
  const boxes = boxesOf(
    { x: 100, y: 100 },
    [
      t("handle", 900, 1400, 18),
      t("head", 140, 200, 80, "headline"),
      t("kick", 140, 150, 20, "kicker"),
    ],
    empty as never
  );
  expect(boxes.map((b) => b.id)).toEqual(["kick", "head", "handle"]);
  expect(boxes[0]).toMatchObject({ role: "kicker", x: 40, y: 50 });
  expect(leadBox(boxes)?.id).toBe("head");
});
