import { expect, it } from "vitest";
import { cleanEffects, effectsProps } from "../../config/conceptEffects.js";

it("keeps a layer's effects, bounded, and drops what is not set", () => {
  expect(
    cleanEffects({
      appear: { from: { opacity: 0, y: 9000 }, trigger: "sometime" },
      blend: "multiply",
      blur: 400,
      hover: { scale: 1.1 },
      opacity: 50,
      transition: { duration: 300, ease: "wobble" },
    })
  ).toEqual({
    effects: {
      appear: {
        delay: 0,
        duration: 600,
        from: { opacity: 0, y: 2000 },
        trigger: "inView",
      },
      blend: "multiply",
      blur: 100,
      hover: { scale: 1.1 },
      opacity: 50,
      transition: { duration: 300, ease: "ease" },
    },
  });
  // A transition with nothing to move, a normal blend and an empty appear
  // are not kept.
  expect(
    cleanEffects({ appear: { from: {} }, blend: "normal", transition: {} })
  ).toEqual({});
});

it("writes the poses as transforms over the resting rotation", () => {
  const { attrs, style } = effectsProps({
    appear: {
      delay: 100,
      duration: 500,
      from: { blur: 8, opacity: 0 },
      trigger: "load",
    },
    hover: { scale: 1.2, y: -4 },
    opacity: 80,
    rotate: 10,
  });
  expect(attrs).toMatchObject({
    "data-fx-appear": "load",
    "data-fx-hover": "",
  });
  expect(attrs["data-fx-press"]).toBeUndefined();
  expect(style).toMatchObject({
    "--fx-appear-delay": "100ms",
    "--fx-from-filter": "blur(8px)",
    "--fx-from-o": "0",
    "--fx-hover": "translate(0px, -4px) rotate(10deg) scale(1.2)",
    "--fx-hover-o": "0.8",
    "--fx-o": "0.8",
    "--fx-rest": "translate(0px, 0px) rotate(10deg) scale(1)",
  });
});

it("keeps a scroll effect, bounded, and drops a speed that matches the page", () => {
  expect(
    cleanEffects({
      scroll: { speed: 900, sticky: { top: 80 }, to: { opacity: 0 } },
    })
  ).toEqual({
    effects: {
      scroll: {
        from: {},
        speed: 300,
        sticky: { distance: 400, top: 80 },
        to: { opacity: 0 },
      },
    },
  });
  expect(cleanEffects({ scroll: { speed: 100 } })).toEqual({});
  expect(effectsProps({ scroll: { speed: 50 } }).attrs["data-fx-scroll"]).toBe(
    '{"speed":50}'
  );
});
