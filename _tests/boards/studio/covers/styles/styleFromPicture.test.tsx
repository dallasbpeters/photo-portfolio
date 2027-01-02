import "../../../../../index.css";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { CoverMaker } from "../../../../../boards/studio/covers/CoverMaker";
import { presetsApi } from "../../../../../boards/studio/presets";
import { COVER_STYLE } from "../../../../../config/coverScene";
import { coversApi } from "../../../../../services/coverService";
import { portfolioService } from "../../../../../services/portfolioService";

/**
 * A picture's way of drawing, from dropping it in to drawing by it: read
 * once, in words that can be changed, saved under a name and picked again.
 * The reading and the saving are stood in for; nothing here is billed.
 */

// Real presses, which move the focus as a person's do, land out of act.
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = false;

const PICTURE =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const READ = { name: "Hatched ink", style: "Fine even hatching, no outlines." };
const LOOK = /^Look/;
const STYLE = "The style, in words for the model";
const WORDS = "How it is drawn";

let root: Root | null = null;

const show = () => {
  const host = document.createElement("div");
  document.body.append(host);
  const made = createRoot(host);
  root = made;
  act(() =>
    made.render(<CoverMaker keepLabel="Save" onKeep={vi.fn()} patterns />)
  );
};

const button = (name: RegExp | string) =>
  page.getByRole("button", { exact: true, name });
const look = () => page.getByRole("button", { name: LOOK });

/** A picture let go over the window. */
const drop = () => {
  const files = new DataTransfer();
  files.items.add(new File(["x"], "a.png", { type: "image/png" }));
  document
    .querySelector(".style-window")
    ?.dispatchEvent(
      new DragEvent("drop", { bubbles: true, dataTransfer: files })
    );
};

const readOne = async () => {
  await userEvent.click(look());
  await userEvent.click(button("From a picture"));
  await expect.element(button("Made here")).toBeVisible();
  drop();
};

beforeEach(async () => {
  localStorage.clear();
  await page.viewport(1280, 800);
  vi.spyOn(presetsApi, "list").mockResolvedValue([]);
  vi.spyOn(portfolioService, "uploadImageFile").mockResolvedValue({
    url: PICTURE,
  } as Awaited<ReturnType<typeof portfolioService.uploadImageFile>>);
});

afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe("a style from a picture", () => {
  it("is read once, changed, saved and then drawn by", async () => {
    const read = vi.spyOn(coversApi, "readStyle").mockResolvedValue(READ);
    const save = vi
      .spyOn(presetsApi, "save")
      .mockImplementation((preset) =>
        Promise.resolve({ ...preset, id: "s1", updatedAt: "" })
      );
    show();
    await readOne();
    await expect.element(page.getByLabelText(WORDS)).toHaveValue(READ.style);
    expect(read).toHaveBeenCalledExactlyOnceWith(PICTURE);

    await userEvent.fill(
      page.getByLabelText(WORDS),
      `${READ.style} One thin weight.`
    );
    await userEvent.click(button("Save and use"));
    await vi.waitFor(() =>
      expect(save.mock.calls[0]?.[0]).toMatchObject({
        name: READ.name,
        tool: "cover-style",
        values: {
          picture: PICTURE,
          style: `${READ.style} One thin weight.`,
          usesColors: false,
        },
      })
    );

    await userEvent.click(look());
    await expect
      .element(page.getByLabelText(STYLE))
      .toHaveValue(`${READ.style} One thin weight.`);
    await expect
      .element(button(READ.name))
      .toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("Flat"));
    await expect.element(page.getByLabelText(STYLE)).toHaveValue(COVER_STYLE);
  });

  it("keeps the picture clear of the words on a tablet", async () => {
    await page.viewport(800, 600);
    vi.spyOn(coversApi, "readStyle").mockResolvedValue(READ);
    show();
    await readOne();
    await expect.element(page.getByLabelText(WORDS)).toBeVisible();
    const picture = document.querySelector(".style-words__picture img");
    const name = page.getByLabelText("Name", { exact: true }).element();
    expect(picture?.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      name.getBoundingClientRect().top
    );
    await userEvent.click(button("Use without saving"));
    await expect.element(look()).toBeVisible();
  });

  it("says why when a picture can't be read, and can try it again", async () => {
    const read = vi
      .spyOn(coversApi, "readStyle")
      .mockRejectedValueOnce(new Error("Not just now"))
      .mockResolvedValue(READ);
    show();
    await readOne();
    await expect.element(page.getByText("Not just now")).toBeVisible();
    await userEvent.click(button("Try again"));
    await expect.element(page.getByLabelText(WORDS)).toHaveValue(READ.style);
    expect(read).toHaveBeenCalledTimes(2);
  });
});
