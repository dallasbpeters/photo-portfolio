import { afterEach, expect, it } from "vitest";
import "../../../components/admin/CustomCursor.css";

/**
 * The photo editor opens over the board and hides the drawn cursor. The
 * native one must come back with it, or its panel has no pointer at all.
 */

let board: HTMLDivElement | null = null;
afterEach(() => {
  board?.remove();
  document.body.classList.remove("custom-cursor-active");
});

const mount = (isEditing: boolean) => {
  board = document.createElement("div");
  board.className = "board";
  if (isEditing) {
    board.dataset.editing = "";
  }
  const panel = document.createElement("button");
  board.append(panel);
  document.body.append(board);
  document.body.classList.add("custom-cursor-active");
  return panel;
};

it("hides the native cursor on the board while the drawn one shows", () => {
  const panel = mount(false);
  expect(getComputedStyle(panel).cursor).toBe("none");
});

it("gives the native cursor back while the photo editor is open", () => {
  const panel = mount(true);
  expect(getComputedStyle(panel).cursor).not.toBe("none");
});

it("gives the native cursor back while a color picker is open", () => {
  const panel = mount(false);
  document.body.classList.add("cursor-precise");
  try {
    expect(getComputedStyle(panel).cursor).toBe("default");
  } finally {
    document.body.classList.remove("cursor-precise");
  }
});
