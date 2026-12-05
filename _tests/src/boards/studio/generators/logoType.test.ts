import { expect, it } from "vitest";
import { logoTypeTool } from "../../../../../src/boards/studio/generators/logoType";
import { fontReady } from "../../../../../src/boards/studio/generators/vectorType";
import { withNewLogo } from "../../../../../src/boards/studio/KitLogoButton";
import { defaultsOf } from "../../../../../src/boards/studio/tools";

it("draws the bracketed word, its brackets and the rest as outlines", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const values = {
    ...defaultsOf(logoTypeTool.params),
    bracketColor: "#00ab8c",
    ink: "#020402",
  };
  const svg = logoTypeTool.render(values, {
    height: 300,
    image: null,
    palette: ["#00ab8c", "#020402"],
    width: 900,
  });
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const paths = [...doc.querySelectorAll("path")];
  expect(paths).toHaveLength(3);
  expect(paths[0]?.getAttribute("fill")).toBe("#00ab8c");
  // Two brackets, three bars each.
  expect(paths[0]?.getAttribute("d")?.match(/M/g)).toHaveLength(6);
  expect(paths[1]?.getAttribute("d")?.length).toBeGreaterThan(50);
  expect(paths[2]?.getAttribute("d")?.length).toBeGreaterThan(50);
  expect(doc.querySelector("title")?.textContent).toBe("viaskai");
  expect(doc.documentElement.getAttribute("viewBox")).toBeTruthy();
});

it("leaves the brackets out when they are turned off", async () => {
  await Promise.all([fontReady("DM Sans", 600), fontReady("DM Sans", 400)]);
  const svg = logoTypeTool.render(
    { ...defaultsOf(logoTypeTool.params), brackets: false },
    { height: 300, image: null, palette: ["#00ab8c"], width: 900 }
  );
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  expect(doc.querySelector("path")?.getAttribute("d")).toBe("");
});

it("adds a logo to the kit under a name of its own, and refuses a full kit", () => {
  const logo = (label: string) => ({
    clearSpace: 0.25,
    label,
    minWidth: 80,
    rules: "",
    url: `https://x.test/${label}.svg`,
  });
  const next = withNewLogo(
    [logo("Logo type")],
    "Logo type",
    "https://x.test/n.svg"
  );
  expect(next.map((l) => l.label)).toEqual(["Logo type", "Logo type 2"]);
  const full = Array.from({ length: 8 }, (_, i) => logo(`L${i}`));
  expect(() => withNewLogo(full, "Logo type", "u")).toThrow("holds 8 logos");
});
