import { expect, it, vi } from "vitest";
import type { MadeCover } from "../../../../../boards/studio/covers/madeCovers";
import {
  frameFor,
  layersFor,
} from "../../../../../boards/studio/covers/themes/coverDesign";
import { COVER_THEMES } from "../../../../../boards/studio/covers/themes/coverThemes";
import { pictureInside } from "../../../../../boards/studio/covers/themes/pictureInside";
import type { ThemeBrand } from "../../../../../boards/studio/covers/themes/themeBrand";
import { COVER_SIZES, coverSize } from "../../../../../config/coverScene";

const OLD = "https://store.example.com/old.png";
const NEW = "https://store.example.com/new.png";
const size = coverSize("portrait");
const colors = {
  accent: "#e3c51f",
  ground: "#2c312b",
  main: "#0b41e0",
  second: "#00ab8c",
};
const brand: ThemeBrand = {
  colors,
  faces: { body: "g:Geist", headline: "g:Literata", mono: "g:Space Mono" },
  ink: "#080807",
  logo: { dark: null, light: null },
  measure: (line) => line.length * 0.56,
  name: "viaskai",
  paper: "#f7f7f2",
};

const coverIn = (theme: string, layout: string, image: string | null) => {
  const words = { body: "", headline: "Say it once", label: "" };
  const design = {
    drawing: 0,
    image,
    layout,
    text: "@headline Say it once",
    theme,
    tone: 1,
    words,
  };
  const layers = [frameFor(size), ...layersFor(design, brand, size)];
  const cover: MadeCover = {
    asked: "Say it once",
    design,
    height: size.h,
    prompt: "",
    scene: "",
    size: size.id,
    url: "https://store.example.com/cover.png",
    width: size.w,
  };
  return { cover, layers };
};

const all = COVER_THEMES.flatMap((theme) =>
  theme.layouts
    .filter(({ picture }) => picture !== "none")
    .map((layout) => ({ layout, theme }))
);

it.each(all)(
  "$theme.name, $layout.label: its picture can be changed",
  ({ layout, theme }) => {
    const { cover, layers } = coverIn(theme.id, layout.id, OLD);
    const inside = pictureInside(cover, { brand, layers, save: vi.fn() });
    expect(COVER_SIZES).toContain(inside?.size);
    // Only what is cut out needs a ground to be cut from.
    expect(inside?.note === "").toBe(layout.picture === "photo");
  }
);

it("puts the new picture in the old one's place, and keeps the words", async () => {
  const found = all.find(({ layout }) => layout.picture === "photo");
  const { cover, layers } = coverIn(
    found?.theme.id ?? "",
    found?.layout.id ?? "",
    OLD
  );
  const save = vi.fn().mockResolvedValue({ ...cover, asked: "", url: NEW });
  const inside = pictureInside(cover, { brand, layers, save });
  expect(await inside?.picture()).toBe(OLD);
  const made = await inside?.finish({
    height: 10,
    prompt: "",
    scene: "",
    url: NEW,
    width: 10,
  });
  const [design, drawn, frame, madeFor] = save.mock.calls[0] ?? [];
  expect(design).toMatchObject({ image: NEW, words: cover.design?.words });
  expect(drawn).toHaveLength(layers.length - 1);
  expect(JSON.stringify(drawn)).toContain(NEW);
  expect(JSON.stringify(drawn)).not.toContain(OLD);
  expect(frame).toBe(layers[0]);
  expect(madeFor).toBe(size.id);
  expect(made?.asked).toBe("Say it once");
});

it("has nothing to change in a cover with no picture", () => {
  const [first] = all;
  const { cover, layers } = coverIn(
    first?.theme.id ?? "",
    first?.layout.id ?? "",
    null
  );
  expect(pictureInside(cover, { brand, layers, save: vi.fn() })).toBeNull();
});
