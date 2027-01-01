import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { CoverMaker } from "../../../../boards/studio/covers/CoverMaker";
import {
  addCover,
  madeCovers,
} from "../../../../boards/studio/covers/madeCovers";
import { COVER_TYPES } from "../../../../boards/studio/generators/coverTypes";
import { COVER_STYLE } from "../../../../config/coverScene";
import { type CoverAsk, coversApi } from "../../../../services/coverService";

const PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const CUBE = "https://store.example.com/cube.png";
const roots: Root[] = [];

const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });

const render = async (onKeep = vi.fn(), patterns = false) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() =>
    root.render(
      <CoverMaker keepLabel="Save" onKeep={onKeep} patterns={patterns} />
    )
  );
  await settle();
  return { host, onKeep };
};

/** By what it says, or its name where it is an icon. Popups are outside it. */
const buttonIn = (host: ParentNode, text: string) =>
  [...host.querySelectorAll("button")].find(
    (b) => b.textContent === text || b.getAttribute("aria-label") === text
  );

const press = async (host: ParentNode, text: string) => {
  const button = buttonIn(host, text);
  expect(button, text).toBeDefined();
  act(() => button?.click());
  await settle();
};

const write = (host: HTMLElement, words: string) => {
  const box = host.querySelector("textarea");
  const set = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value"
  )?.set;
  act(() => {
    set?.call(box, words);
    box?.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

// The test browser opens at a phone's width, which has a layout of its own.
beforeEach(async () => {
  localStorage.clear();
  await page.viewport(1280, 800);
});

afterEach(() => {
  for (const root of roots.splice(0)) {
    act(() => root.unmount());
  }
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it("makes the number asked for, each one different, and shows them", async () => {
  const make = vi.spyOn(coversApi, "make").mockImplementation((ask: CoverAsk) =>
    Promise.resolve({
      height: 1440,
      prompt: "p",
      scene: `Scene ${ask.take}`,
      url: `${PIXEL}#${ask.take}`,
      width: 2560,
    })
  );
  const { host } = await render();
  expect(buttonIn(host, "Make 2 covers")?.disabled).toBe(true);
  expect(host.textContent).toContain("2 covers, about 12 to 18¢");
  expect(buttonIn(host, "Start from: An exact scene")).toBeDefined();
  write(host, "a page lifted out of a drawer");
  act(() => buttonIn(host, "Make 2 covers")?.click());
  await settle();
  expect(make.mock.calls.map(([ask]) => ask.take)).toEqual([1, 2]);
  expect(make.mock.calls[0]?.[0]).toMatchObject({
    exact: true,
    idea: "a page lifted out of a drawer",
    size: "cover",
    style: COVER_STYLE,
  });
  expect(host.querySelectorAll(".cover-card")).toHaveLength(2);
  expect(madeCovers()).toHaveLength(2);
});

it("keeps a cover where the page says, once", async () => {
  addCover({
    asked: "trust",
    height: 1440,
    prompt: "p",
    scene: "A ladder",
    url: PIXEL,
    width: 2560,
  });
  const { host, onKeep } = await render();
  act(() => buttonIn(host, "Save")?.click());
  await settle();
  expect(onKeep).toHaveBeenCalledTimes(1);
  expect(onKeep.mock.calls[0]?.[0]).toMatchObject({ url: PIXEL });
  expect(buttonIn(host, "Saved")?.disabled).toBe(true);
});

it("has a cover's buttons where it opens, on a phone", async () => {
  await page.viewport(390, 844);
  addCover({
    asked: "trust",
    height: 1440,
    prompt: "p",
    scene: "A ladder",
    url: PIXEL,
    width: 2560,
  });
  const { host, onKeep } = await render();
  expect(buttonIn(host, "Save")).toBeUndefined();
  await press(host, "Open: A ladder");
  await press(document, "Save");
  expect(onKeep).toHaveBeenCalledTimes(1);
  expect(host.querySelector(".cover-card__marks")?.textContent).toBe("Saved");
});

it("puts a cover's scene in the box to be edited", async () => {
  addCover({
    asked: "trust",
    height: 1440,
    prompt: "p",
    scene: "A ladder against a wall",
    url: PIXEL,
    width: 2560,
  });
  const { host } = await render();
  await press(host, "Open: A ladder against a wall");
  await press(document, "Edit the scene");
  expect(host.querySelector("textarea")?.value).toBe("A ladder against a wall");
  expect(buttonIn(host, "Start from: An exact scene")).toBeDefined();
});

it("changes a vector cover by drawing its scene again with the change", async () => {
  const make = vi
    .spyOn(coversApi, "make")
    .mockRejectedValue(new Error("not now"));
  addCover({
    asked: "trust",
    height: 1440,
    model: "recraft",
    prompt: "p",
    scene: "A ladder against a wall",
    url: "https://store.example.com/cover.svg",
    width: 2560,
  });
  const { host } = await render();
  write(host, "an idea for later");
  await press(host, "Change");
  expect(host.textContent).toContain("Changing this cover with Recraft 4.1");
  write(host, "a shorter ladder");
  await press(host, "Make the change");
  const [asked] = make.mock.calls[0] ?? [];
  expect(asked).toMatchObject({ exact: true, model: "recraft" });
  expect(asked?.changeUrl).toBeUndefined();
  expect(asked?.idea).toContain("A ladder against a wall");
  expect(asked?.idea).toContain("a shorter ladder");
  // The prompt is back to new covers, with the idea that was in it.
  expect(host.querySelector("textarea")?.value).toBe("an idea for later");
});

it("offers the PNG of a vector cover too", async () => {
  addCover({
    asked: "trust",
    height: 1440,
    prompt: "p",
    scene: "A ladder",
    url: "https://store.example.com/cover.svg",
    width: 2560,
  });
  const { host } = await render();
  await press(host, "Open: A ladder");
  expect(buttonIn(document, "Download SVG")).toBeDefined();
  expect(buttonIn(document, "Download PNG")).toBeDefined();
});

it("remembers what the prompt was set to, references included", async () => {
  addCover({
    asked: "trust",
    height: 1440,
    prompt: "p",
    scene: "A ladder",
    url: "https://store.example.com/cover.png",
    width: 2560,
  });
  const first = await render();
  await press(first.host, "Match its style");
  await press(first.host, "Output: GPT Image 2.6, 16:9, 2 at a time");
  await press(document, "4");
  const again = await render();
  expect(
    buttonIn(again.host, "Output: GPT Image 2.6, 16:9, 4 at a time")
  ).toBeDefined();
  expect(buttonIn(again.host, "Look: No brand, 1 reference")).toBeDefined();
});

it("starts on the flat look once, and keeps the rest of what was set", async () => {
  const last = "board-studio:last:story-covers";
  const words = () => JSON.parse(localStorage.getItem(last) ?? "{}").style;
  localStorage.setItem(
    last,
    JSON.stringify({ model: "gpt-svg", size: "square", style: "Soft grain." })
  );
  localStorage.setItem(
    "studio:cover-bar",
    JSON.stringify({ kind: "idea", references: [{ url: CUBE, use: "style" }] })
  );
  const { host } = await render();
  expect(words()).toBe("");
  expect(buttonIn(host, "Start from: An exact scene")).toBeDefined();
  expect(buttonIn(host, "Look: No brand, 1 reference")).toBeDefined();
  expect(
    buttonIn(host, "Output: GPT Image 2.6 SVG, 1:1, 2 at a time")
  ).toBeDefined();
  // From then on, a style written here stays.
  localStorage.setItem(last, JSON.stringify({ style: "In one ink." }));
  await render();
  expect(words()).toBe("In one ink.");
});

it("makes patterns from the same prompt, and no file until one is saved", async () => {
  const make = vi.spyOn(coversApi, "make");
  const { host, onKeep } = await render(vi.fn(), true);
  await press(host, "Start from: An exact scene");
  const pattern = [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.startsWith("A pattern")
  );
  act(() => pattern?.click());
  await settle();
  expect(host.querySelector("textarea")).toBeNull();
  expect(host.querySelectorAll(".cover-looks__one")).toHaveLength(
    COVER_TYPES.length
  );
  await press(host, "Rings");
  expect(buttonIn(host, "Rings")?.getAttribute("aria-pressed")).toBe("true");
  await press(host, "Make 2 patterns");
  expect(make).not.toHaveBeenCalled();
  expect(host.querySelectorAll(".cover-card")).toHaveLength(2);
  const [one, two] = madeCovers();
  expect(one?.pattern?.values.seed).not.toBe(two?.pattern?.values.seed);
  expect(two?.pattern?.values.type).toBe("rings");
  await press(host, "Save");
  expect(onKeep.mock.calls[0]?.[0]).toMatchObject({ url: one?.url });
});

it("names a picture in the words, and sends it along", async () => {
  const make = vi.spyOn(coversApi, "make").mockResolvedValue({
    height: 1440,
    prompt: "p",
    scene: "A robot at a desk",
    url: PIXEL,
    width: 2560,
  });
  localStorage.setItem("studio:made-images", JSON.stringify([CUBE]));
  const { host } = await render();
  write(host, "a robot solving @");
  await settle();
  // The parts of a cover's words are offered above it, in a list of their own.
  const offered = host.querySelectorAll<HTMLButtonElement>(
    '[aria-label="Pictures to use"] [role=option]'
  );
  expect(offered).toHaveLength(1);
  act(() => offered[0]?.click());
  await settle();
  expect(host.querySelector("textarea")?.value).toBe(
    "a robot solving \u2003@Made here 1 "
  );
  await press(host, "Make 2 covers");
  expect(make.mock.calls[0]?.[0]).toMatchObject({
    idea: "a robot solving Made here 1 (attached picture 1)",
    references: [{ url: CUBE, use: "subject" }],
  });
  // What is shown for the cover is what was typed, not what the model reads.
  expect(madeCovers()[0]?.asked).toBe("a robot solving Made here 1");
  // Rubbed out of the words, it is no longer a reference.
  write(host, "a robot");
  await settle();
  expect(buttonIn(host, "Look: No brand")).toBeDefined();
});
