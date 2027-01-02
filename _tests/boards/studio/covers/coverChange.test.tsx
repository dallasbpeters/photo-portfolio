import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { CoverMaker } from "../../../../boards/studio/covers/CoverMaker";
import {
  addCover,
  madeCovers,
} from "../../../../boards/studio/covers/madeCovers";
import { costLine } from "../../../../boards/studio/covers/promptCopy";
import { changeToSend } from "../../../../boards/studio/covers/useCoverChange";
import type { CoverStudio } from "../../../../boards/studio/covers/useCoverStudio";
import { coverModel } from "../../../../config/coverModels";
import { coverSize } from "../../../../config/coverScene";
import { coversApi } from "../../../../services/coverService";

const COVER = "https://store.example.com/cover.png";
const CUBE = "https://store.example.com/cube.png";
const DRAWN = "https://store.example.com/drawn.png";
const ladder = { asked: "trust", scene: "A ladder" };
const roots: Root[] = [];

const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });

const render = async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<CoverMaker keepLabel="Save" onKeep={vi.fn()} />));
  await settle();
  return host;
};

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

const write = async (host: HTMLElement, words: string) => {
  const box = host.querySelector("textarea");
  const set = Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value"
  )?.set;
  act(() => {
    set?.call(box, words);
    box?.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await settle();
};

const madeBy = (model: string) =>
  addCover({
    ...ladder,
    height: 1440,
    model,
    prompt: "p",
    url: COVER,
    width: 2560,
  });

const answering = () =>
  vi.spyOn(coversApi, "make").mockResolvedValue({
    height: 1440,
    model: "gpt",
    prompt: "p",
    scene: "",
    url: DRAWN,
    width: 2560,
  });

/** Opens the pictures, and uses the one kept in this browser. */
const addCube = async (host: HTMLElement) => {
  await press(host, "Add a picture");
  await press(document, "Use this picture");
  await press(document, "Done");
};

beforeEach(async () => {
  localStorage.clear();
  localStorage.setItem("studio:made-images", JSON.stringify([CUBE]));
  await page.viewport(1280, 800);
});

afterEach(() => {
  for (const root of roots.splice(0)) {
    act(() => root.unmount());
  }
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it("sends a picture along with the change, and leaves new covers without it", async () => {
  const make = answering();
  madeBy("gpt");
  const host = await render();
  await press(host, "Change");
  await addCube(host);
  expect(host.querySelectorAll(".change-refs__one")).toHaveLength(1);
  expect(host.querySelector(".change-refs")?.textContent).toBe("Go by it");
  // The cover and the picture are both sent, and both add to the price.
  expect(host.textContent).toContain("1 cover, about 6 to 15¢");
  await write(host, "put this on the top step");
  await press(host, "Make the change");
  expect(make.mock.calls[0]?.[0]).toMatchObject({
    changeUrl: COVER,
    idea: "put this on the top step",
    model: "gpt",
    references: [{ url: CUBE, use: "subject" }],
  });
  expect(madeCovers().map(({ url }) => url)).toEqual([DRAWN, COVER]);
  expect(buttonIn(host, "Look: No brand")).toBeDefined();
});

it("can be asked for with a picture alone", async () => {
  const make = answering();
  madeBy("gpt");
  const host = await render();
  await press(host, "Change");
  expect(buttonIn(host, "Make the change")?.disabled).toBe(true);
  await addCube(host);
  await press(host, "Make the change");
  expect(make.mock.calls[0]?.[0].idea).toBe(
    "Work in what the attached reference shows"
  );
});

it("names a picture in the words of a change, counted on from the cover", async () => {
  const make = answering();
  madeBy("gpt");
  const host = await render();
  await press(host, "Change");
  await write(host, "swap the ladder for @");
  const [offered] = host.querySelectorAll<HTMLButtonElement>(
    '[aria-label="Pictures to use"] [role=option]'
  );
  act(() => offered?.click());
  await settle();
  await press(host, "Make the change");
  const [asked] = make.mock.calls[0] ?? [];
  expect(asked?.idea).toContain("(attached picture 2)");
  expect(asked?.references).toHaveLength(1);
});

it("says when a model takes no pictures, and offers one that does", async () => {
  const make = answering();
  madeBy("recraft-pro");
  const host = await render();
  await press(host, "Change");
  expect(buttonIn(host, "Add a picture")).toBeUndefined();
  expect(host.textContent).toContain("can't go by a picture");
  await press(host, "Change it with GPT Image 2.6 SVG");
  expect(host.textContent).not.toContain("can't go by a picture");
  await addCube(host);
  await press(host, "Make the change");
  expect(make.mock.calls[0]?.[0]).toMatchObject({
    changeUrl: COVER,
    model: "gpt-svg",
    references: [{ url: CUBE, use: "subject" }],
  });
});

it("starts each change with no pictures", async () => {
  madeBy("gpt");
  const host = await render();
  await press(host, "Change");
  await addCube(host);
  await press(host, "Cancel");
  await press(host, "Change");
  expect(host.querySelector(".change-refs")).toBeNull();
});

it("draws the scene again, like the picture, where a model can't see the cover", () => {
  const sent = changeToSend(ladder, coverModel("recraft"), "  shorter ", [
    { url: CUBE, use: "subject" },
  ]);
  expect(sent).toEqual({
    exact: true,
    idea: "A ladder\n\nDrawn with this change: shorter",
    references: [{ url: CUBE, use: "style" }],
  });
});

it("prices a picture inside a cover at the size it is drawn", () => {
  const studio = {
    changeCost: ({ id }: { id: string }) => `the ${id} price`,
    changing: ladder,
    cost: "the cover's price",
    count: 2,
    kind: "scene",
    model: coverModel("gpt"),
    waiting: 0,
  } as unknown as CoverStudio;
  expect(costLine(studio)).toBe("1 cover, the cover's price");
  expect(costLine(studio, coverSize("square"))).toBe(
    "1 cover, the square price"
  );
});
