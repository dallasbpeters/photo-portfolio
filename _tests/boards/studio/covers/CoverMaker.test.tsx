import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CoverMaker } from "../../../../boards/studio/covers/CoverMaker";
import {
  addCover,
  madeCovers,
} from "../../../../boards/studio/covers/madeCovers";
import { type CoverAsk, coversApi } from "../../../../services/coverService";

const PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const roots: Root[] = [];

const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });

const render = async (onKeep = vi.fn()) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<CoverMaker keepLabel="Save" onKeep={onKeep} />));
  await settle();
  return { host, onKeep };
};

const buttonIn = (host: HTMLElement, text: string) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent === text);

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

beforeEach(() => localStorage.clear());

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
  expect(host.textContent).toContain("Costs about 12 to 18¢");
  write(host, "checking a source");
  act(() => buttonIn(host, "Make 2 covers")?.click());
  await settle();
  expect(make.mock.calls.map(([ask]) => ask.take)).toEqual([1, 2]);
  expect(make.mock.calls[0]?.[0]).toMatchObject({
    exact: false,
    idea: "checking a source",
    size: "cover",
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
  act(() => buttonIn(host, "Edit the scene")?.click());
  expect(host.querySelector("textarea")?.value).toBe("A ladder against a wall");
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
  expect(buttonIn(host, "PNG")).toBeDefined();
  const box = host.querySelector<HTMLInputElement>(
    'input[aria-label="What to change"]'
  );
  const set = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  )?.set;
  act(() => {
    set?.call(box, "a shorter ladder");
    box?.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => buttonIn(host, "Change")?.click());
  await settle();
  const [asked] = make.mock.calls[0] ?? [];
  expect(asked).toMatchObject({ exact: true, model: "recraft" });
  expect(asked?.changeUrl).toBeUndefined();
  expect(asked?.idea).toContain("A ladder against a wall");
  expect(asked?.idea).toContain("a shorter ladder");
});
