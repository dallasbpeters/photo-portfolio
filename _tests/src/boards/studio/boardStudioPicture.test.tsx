import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { studioPictureEditing } from "../../../../src/boards/studio/boardStudioPicture";
import { FrameStudioButton } from "../../../../src/boards/studio/FrameStudioButton";
import {
  onOpenStudio,
  onOpenStudioOnFrame,
} from "../../../../src/boards/studio/studioEvents";
import type { StudioRecipe } from "../../../../src/boards/studio/types";
import { BLANK_ITEM } from "../../../../src/components/admin/boardEditor/placement";
import type { BoardItem } from "../../../../src/types";

/**
 * A picture a Studio image tool placed on the board keeps its recipe, so
 * it can be opened in the Studio again from its tool bar and remade.
 */

const recipe: StudioRecipe = {
  image: null,
  size: { h: 600, w: 600 },
  tool: "gridboxes",
  values: { cells: 6 },
};

const item = (over: Partial<BoardItem>): BoardItem =>
  ({
    ...BLANK_ITEM,
    height: 100,
    id: "a",
    kind: "reference",
    width: 100,
    x: 0,
    y: 0,
    z: 1,
    ...over,
  }) as BoardItem;

const clickButton = async (of: BoardItem) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => root.render(<FrameStudioButton item={of} />));
  const button = host.querySelector("button");
  button?.click();
  await act(() => root.unmount());
  host.remove();
  return Boolean(button);
};

it("reopens a board picture in the tool that made it", async () => {
  const opened = vi.fn();
  const off = onOpenStudio(opened);
  const shown = await clickButton(item({ config: { studio: recipe } }));
  off();
  expect(shown).toBe(true);
  expect(opened).toHaveBeenCalledWith("gridboxes", "a");
});

it("still rebuilds a layout's frame through the frame event", async () => {
  const frame = vi.fn();
  const off = onOpenStudioOnFrame(frame);
  await clickButton(item({ config: { studio: recipe }, kind: "frame" }));
  off();
  expect(frame).toHaveBeenCalledWith("a");
});

it("shows nothing on a picture the Studio did not make", async () => {
  expect(await clickButton(item({ config: null }))).toBe(false);
});

it("gives the Studio the picture's recipe to edit", () => {
  const live = { current: [item({ config: { studio: recipe } })] };
  const editing = studioPictureEditing(live.current[0], live, () => undefined);
  expect(editing?.layerId).toBe("a");
  expect(editing?.recipe.tool).toBe("gridboxes");
  expect(
    studioPictureEditing(item({ config: null }), live, () => undefined)
  ).toBeUndefined();
});
