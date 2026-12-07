import { afterEach, expect, it, vi } from "vitest";
import {
  onSvgEdit,
  onUnclaimedSvgEdit,
  saveSvgEdit,
} from "../../../../src/boards/io/svgEditEvents";

/** Who saves an edited SVG: its owner, else the board, else nobody. */

const stops: (() => void)[] = [];
afterEach(() => {
  for (const stop of stops.splice(0)) {
    stop();
  }
});

it("lets the owner save, and never the board's fallback too", async () => {
  const owner = vi.fn(async () => undefined);
  const board = vi.fn(async () => undefined);
  stops.push(onSvgEdit(owner, (id) => id === "mine"));
  stops.push(onUnclaimedSvgEdit(board));
  await saveSvgEdit("mine", "<svg/>");
  expect(owner).toHaveBeenCalledWith("mine", "<svg/>");
  expect(board).not.toHaveBeenCalled();
});

it("has the board save a picture no listener owned", async () => {
  const owner = vi.fn(async () => undefined);
  const board = vi.fn(async () => undefined);
  stops.push(onSvgEdit(owner, (id) => id === "mine"));
  stops.push(onUnclaimedSvgEdit(board));
  await saveSvgEdit("missed", "<svg/>");
  expect(owner).not.toHaveBeenCalled();
  expect(board).toHaveBeenCalledWith("missed", "<svg/>");
});

it("says so when nothing can save it", async () => {
  await expect(saveSvgEdit("x", "<svg/>")).rejects.toThrow(
    "This board can't be changed here"
  );
});

it("passes on the board's own failure", async () => {
  stops.push(
    onUnclaimedSvgEdit(() => Promise.reject(new Error("Server said no")))
  );
  await expect(saveSvgEdit("x", "<svg/>")).rejects.toThrow("Server said no");
});
