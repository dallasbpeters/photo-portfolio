import { expect, it } from "vitest";
import {
  cleanFramerComponent,
  editableControls,
  framerModuleUrl,
  framerName,
  framerScope,
  plainControls,
} from "../../config/framerComponent.js";

it("takes Framer module links and nothing else", () => {
  expect(framerModuleUrl(" https://framer.com/m/Arc-1oMe.js@abc ")).toBe(
    "https://framer.com/m/Arc-1oMe.js@abc"
  );
  expect(
    framerModuleUrl("https://framerusercontent.com/modules/abc/def/Ticker.js")
  ).toBe("https://framerusercontent.com/modules/abc/def/Ticker.js");
  expect(framerModuleUrl("https://framer.com/pricing")).toBeNull();
  expect(framerModuleUrl("http://framer.com/m/Arc.js")).toBeNull();
  expect(framerModuleUrl("https://evil.example/m/Arc.js")).toBeNull();
  expect(framerModuleUrl("not a link")).toBeNull();
});

it("names a component from its link", () => {
  expect(framerName("https://framer.com/m/Arc-1oMe.js@abc")).toBe("Arc");
  expect(framerName("https://framer.com/m/Fancy_Button-x9Yz.js")).toBe(
    "Fancy Button"
  );
});

it("keeps a stored component's plain values only", () => {
  expect(
    cleanFramerComponent({
      name: "",
      props: { items: [{ title: "FAQ" }], label: "Hi", on: true, size: 12 },
      url: "https://framer.com/m/Arc-1oMe.js",
    })
  ).toEqual({
    name: "Arc",
    props: { items: [{ title: "FAQ" }], label: "Hi", on: true, size: 12 },
    url: "https://framer.com/m/Arc-1oMe.js",
  });
  expect(cleanFramerComponent({ url: "https://example.com/x.js" })).toBeNull();
});

it("turns property controls into fields the inspector can edit", () => {
  const controls = plainControls({
    color: { defaultValue: "#f00", title: "Color", type: "color" },
    hidden: "nope",
    onTap: { type: "eventhandler" },
    speed: { hidden: () => false, max: 10, min: 0, type: "number" },
    variant: {
      options: ["s", "l"],
      optionTitles: ["Small", "Large"],
      type: "enum",
    },
  });
  expect(controls.speed).toEqual({ max: 10, min: 0, type: "number" });
  expect(editableControls(controls).map(([key]) => key)).toEqual([
    "color",
    "onTap",
    "speed",
    "variant",
  ]);
});

it("retains each nested accordion field and its structured default value", () => {
  const items = {
    control: {
      controls: {
        image: { type: "responsiveImage" },
        title: { type: "string" },
      },
      type: "object",
    },
    defaultValue: [{ image: { src: "one.jpg" }, title: "One" }],
    type: "array",
  };
  expect(plainControls({ items }).items).toMatchObject({
    ...items,
    control: {
      controls: {
        image: { type: "responsiveimage" },
        title: { type: "string" },
      },
      type: "object",
    },
  });
});

it("uses the page for Stage Menu and honors the selected context for other modules", () => {
  const regular = {
    name: "Accordion",
    props: {},
    url: "https://framer.com/m/Accordion-abcd.js",
  };
  expect(framerScope(regular)).toBe("layer");
  expect(framerScope({ ...regular, scope: "page" })).toBe("page");
  expect(
    framerScope({
      ...regular,
      scope: "layer",
      url: "https://framer.com/m/StageMenu-CrlsA4.js@version",
    })
  ).toBe("page");
});
