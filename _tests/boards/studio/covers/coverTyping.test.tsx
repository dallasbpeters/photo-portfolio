import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { CoverMaker } from "../../../../boards/studio/covers/CoverMaker";
import { addCover } from "../../../../boards/studio/covers/madeCovers";
import { LABEL } from "../../../../boards/studio/covers/promptCopy";
import { COVER_STYLE } from "../../../../config/coverScene";
import { type CoverAsk, coversApi } from "../../../../services/coverService";

/**
 * Every box of words in Covers, typed in one key at a time, as a person does:
 * it has to hold exactly what was typed. A box that tidies its words as they
 * arrive loses the space at the end before the next letter is there.
 */

// Real presses, which move the focus as a person's do, land out of act.
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = false;

const TYPED = "two soft inks{Enter}{Enter}on rough paper ";
const HELD = "two soft inks\n\non rough paper ";
const PICTURE =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const STYLE = "The style, in words for the model";
const LOOK = /^Look/;
const OPEN = /^Open: A door/;
const MAKE = /^Make \d cover/;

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

const button = (name: RegExp | string) => page.getByRole("button", { name });
const styleBox = () => page.getByLabelText(STYLE);
const promptBox = () =>
  document.querySelector<HTMLTextAreaElement>(".prompt-words__box");

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  act(() => root?.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe.each([
  ["a desktop", 1280, 800],
  ["a phone", 390, 844],
])("typed on %s", (_, width, height) => {
  beforeEach(async () => {
    await page.viewport(width, height);
  });

  it("the style keeps every space and line", async () => {
    show();
    await userEvent.click(button(LOOK));
    await userEvent.clear(styleBox());
    await expect.element(styleBox()).toHaveValue("");
    await userEvent.type(styleBox(), TYPED);
    await expect.element(styleBox()).toHaveValue(HELD);
  });

  it("the style can be emptied, and put back", async () => {
    show();
    await userEvent.click(button(LOOK));
    await expect.element(styleBox()).toHaveValue(COVER_STYLE);
    await userEvent.clear(styleBox());
    await expect.element(styleBox()).toHaveValue("");
    await userEvent.click(button("Back to the usual style"));
    await expect.element(styleBox()).toHaveValue(COVER_STYLE);
  });

  it("the scene keeps every space and line", async () => {
    show();
    await userEvent.click(page.getByLabelText(LABEL.scene));
    await userEvent.keyboard(TYPED);
    expect(promptBox()?.value).toBe(HELD);
  });

  it("a change to a cover keeps every space and line", async () => {
    addCover({
      asked: "A door",
      height: 1440,
      model: "gpt",
      prompt: "",
      scene: "A door",
      url: PICTURE,
      width: 2560,
    });
    show();
    await userEvent.click(button(OPEN));
    await userEvent.click(button("Change something"));
    await userEvent.click(page.getByLabelText(LABEL.change));
    await userEvent.keyboard(TYPED);
    expect(promptBox()?.value).toBe(HELD);
  });
});

it("sends the style tidied, and the usual one for an emptied box", async () => {
  await page.viewport(1280, 800);
  const asked: CoverAsk[] = [];
  vi.spyOn(coversApi, "make").mockImplementation((ask: CoverAsk) => {
    asked.push(ask);
    return Promise.reject(new Error("not asked here"));
  });
  show();
  const send = async () => {
    await userEvent.keyboard("{Escape}");
    await userEvent.click(page.getByLabelText(LABEL.scene));
    await userEvent.keyboard("{Control>}{Enter}{/Control}");
  };
  await userEvent.click(page.getByLabelText(LABEL.scene));
  await userEvent.keyboard("A door");
  await userEvent.click(button(LOOK));
  await userEvent.clear(styleBox());
  await userEvent.type(styleBox(), "  in one ink ");
  await send();
  await vi.waitFor(() => expect(asked[0]?.style).toBe("in one ink"));
  await expect.element(button(MAKE)).toBeEnabled();
  asked.length = 0;
  await userEvent.click(button(LOOK));
  await userEvent.clear(styleBox());
  await send();
  await vi.waitFor(() => expect(asked[0]?.style).toBe(COVER_STYLE));
});
