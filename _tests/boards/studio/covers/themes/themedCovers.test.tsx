import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { CoverMaker } from "../../../../../boards/studio/covers/CoverMaker";
import {
  addCover,
  madeCovers,
} from "../../../../../boards/studio/covers/madeCovers";
import { coversApi } from "../../../../../services/coverService";
import { portfolioService } from "../../../../../services/portfolioService";

// The brand's type comes from Google; what is tested here is not its shape.
vi.mock("../../../../../theme/remoteFonts", async (original) => ({
  ...(await original<typeof import("../../../../../theme/remoteFonts")>()),
  loadFontRefReady: () => Promise.resolve(true),
}));

const PICTURE = "https://store.example.com/drawn.png";
const roots: Root[] = [];

const settle = (ms = 50) =>
  act(async () => {
    await new Promise((done) => setTimeout(done, ms));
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

const button = (host: ParentNode, name: string) =>
  [...host.querySelectorAll("button")].find(
    (b) => b.textContent === name || b.getAttribute("aria-label") === name
  );

const press = async (host: ParentNode, name: string) => {
  const found = button(host, name);
  expect(found, name).toBeDefined();
  act(() => found?.click());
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

const withTheme = (theme: string, layout: string) =>
  localStorage.setItem(
    "studio:cover-theme",
    JSON.stringify({ drawing: 0, layout, theme, tone: 0 })
  );

beforeEach(async () => {
  localStorage.clear();
  await page.viewport(1280, 800);
  let n = 0;
  vi.spyOn(portfolioService, "uploadImageFile").mockImplementation(() => {
    n += 1;
    return Promise.resolve({ url: `https://store.example.com/made-${n}.png` });
  });
});

afterEach(() => {
  for (const root of roots.splice(0)) {
    act(() => root.unmount());
  }
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

it("makes a cover with words for nothing, and keeps its layers' recipe", async () => {
  withTheme("line-study", "drawing");
  const make = vi.spyOn(coversApi, "make");
  const host = await render();
  await write(host, "@headline Every claim earns its place @label Precision");
  expect(host.textContent).toContain("1 cover, free");
  await press(host, "Make the cover");
  await settle(600);
  const [cover] = madeCovers();
  expect(make).not.toHaveBeenCalled();
  expect(cover?.asked).toBe("Every claim earns its place");
  expect(cover?.design).toMatchObject({
    layout: "drawing",
    theme: "line-study",
    words: { headline: "Every claim earns its place", label: "Precision" },
  });
});

it("draws the picture once, and uses it again when only words change", async () => {
  withTheme("panel", "corner");
  const make = vi.spyOn(coversApi, "make").mockResolvedValue({
    height: 1440,
    prompt: "p",
    scene: "s",
    url: PICTURE,
    width: 2560,
  });
  const host = await render();
  await write(host, "Two hands over a page @headline One");
  await press(host, "Make the cover");
  await settle(600);
  expect(make).toHaveBeenCalledTimes(1);
  expect(make.mock.calls[0]?.[0].idea).toBe("Two hands over a page");
  await write(host, "Two hands over a page @headline Two");
  expect(host.textContent).toContain("1 cover, free");
  await press(host, "Make the cover");
  await settle(600);
  expect(make).toHaveBeenCalledTimes(1);
  expect(madeCovers().map((c) => c.design?.words.headline)).toEqual([
    "Two",
    "One",
  ]);
  expect(madeCovers().every((c) => c.design?.image === PICTURE)).toBe(true);
});

it("draws the same words again in another theme's way, and not on the way back", async () => {
  withTheme("panel", "corner");
  let n = 0;
  const make = vi.spyOn(coversApi, "make").mockImplementation(() => {
    n += 1;
    return Promise.resolve({
      height: 1440,
      prompt: "p",
      scene: "s",
      url: `https://store.example.com/drawn-${n}.png`,
      width: 2560,
    });
  });
  const host = await render();
  const turnTo = async (name: string) => {
    act(() =>
      host
        .querySelector<HTMLButtonElement>('button[aria-label^="Theme:"]')
        ?.click()
    );
    await settle(200);
    const found = [
      ...document.querySelectorAll<HTMLButtonElement>(".theme-list button"),
    ].find((b) =>
      [...b.querySelectorAll("span")].some((s) => s.textContent === name)
    );
    expect(found, name).toBeDefined();
    act(() => found?.click());
    await settle();
  };
  await write(host, "Portrait of a scientist @headline One");
  await press(host, "Make the cover");
  await settle(600);
  await turnTo("Woven");
  expect(host.textContent).not.toContain("1 cover, free");
  await press(host, "Make the cover");
  await settle(600);
  const sent = make.mock.calls.map(([ask]) => ask.style);
  expect(sent).toHaveLength(2);
  expect(sent[0]).toContain("studio photograph");
  expect(sent[1]).toContain("even, level lines");
  await turnTo("Panel");
  expect(host.textContent).toContain("1 cover, free");
});

it("offers the theme's parts when an @ is typed, and puts one in", async () => {
  withTheme("panel", "corner");
  const host = await render();
  await write(host, "@he");
  await press(host, "@headlineThe large words");
  expect(host.querySelector("textarea")?.value).toBe("@headline ");
});

it("sets a cover made before in a theme, to write on", async () => {
  addCover({
    asked: "An idea",
    height: 1440,
    prompt: "",
    scene: "A scene",
    url: PICTURE,
    width: 2560,
  });
  const host = await render();
  await press(host, "Add words");
  expect(host.querySelector(".theme-bar__hand img")?.getAttribute("src")).toBe(
    PICTURE
  );
  expect(host.querySelector("textarea")?.value).toBe("@headline ");
});

it("shows each wordless cover once, and every layout once there are words", async () => {
  withTheme("headliner", "in-front");
  const host = await render();
  const shown = () => host.querySelectorAll(".theme-bar__layout").length;
  await settle(200);
  const wordless = shown();
  expect(wordless).toBeGreaterThan(0);
  await write(host, "@headline Every claim earns its place");
  expect(shown()).toBeGreaterThan(wordless);
});

it("finds a theme for words written without one, and never draws them", async () => {
  const make = vi.spyOn(coversApi, "make").mockResolvedValue({
    height: 1440,
    prompt: "p",
    scene: "s",
    url: PICTURE,
    width: 2560,
  });
  const host = await render();
  await write(host, "Two hands @headline One");
  expect(button(host, "Theme: Plain")).toBeDefined();
  await press(host, "Make the cover");
  await settle(600);
  expect(make.mock.calls.map(([ask]) => ask.idea)).toEqual(["Two hands"]);
  expect(madeCovers()[0]?.design?.words.headline).toBe("One");
});
