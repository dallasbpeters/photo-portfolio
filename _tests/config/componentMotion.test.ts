import { expect, it } from "vitest";
import { cleanMotion, playedTransition } from "../../config/componentMotion.js";
import { cleanReviewCanvasComponent } from "../../config/reviewCanvasComponent.js";

/** Dallas's clouds: Start, then Drift 400px right at 60%, looping over 8s. */
const clouds = {
  states: [
    { id: "start", layers: { cloud: { dx: 99 } }, name: "Start" },
    {
      id: "drift",
      layers: { cloud: { dx: 400, opacity: 0.6 } },
      name: "Drift",
    },
  ],
  transitions: [
    {
      delay: 0,
      duration: 8000,
      easing: "easeInOut",
      from: "start",
      to: "drift",
      trigger: "loop",
    },
  ],
};

it("keeps a component's states and the transition that plays", () => {
  const motion = cleanMotion(clouds);
  // The first state is the component as drawn: it never differs.
  expect(motion?.states[0]?.layers).toEqual({});
  expect(motion?.states[1]?.layers).toEqual({
    cloud: { dx: 400, opacity: 0.6 },
  });
  expect(playedTransition(motion)?.transition).toMatchObject({
    duration: 8000,
    easing: "easeInOut",
    trigger: "loop",
  });
});

it("refuses what it can't play", () => {
  expect(cleanMotion({ states: [clouds.states[0]] })).toBeUndefined();
  expect(cleanMotion("clouds")).toBeUndefined();
  const odd = cleanMotion({
    ...clouds,
    states: [
      ...clouds.states,
      { id: "bad id!", layers: {}, name: "Bad" },
      { id: "x", layers: { "../l": { dx: 1 }, k: { dx: "far" } }, name: "" },
    ],
    transitions: [
      { from: "start", to: "nowhere", trigger: "loop" },
      { easing: "bounce", from: "drift", to: "start", trigger: "shake" },
    ],
  });
  expect(odd?.states.map((s) => s.name)).toEqual(["Start", "Drift", "State"]);
  expect(odd?.states[2]?.layers).toEqual({});
  expect(odd?.transitions).toEqual([
    {
      delay: 0,
      duration: 600,
      easing: "easeInOut",
      from: "drift",
      to: "start",
      trigger: "loop",
    },
  ]);
});

it("carries the states onto a page", () => {
  const component = {
    height: 100,
    id: "component",
    layers: [
      {
        body: null,
        config: null,
        fontSize: null,
        height: 100,
        imageUrl: null,
        kind: "drawing",
        lid: "cloud",
        thumbUrl: null,
        width: 100,
        x: 0,
        y: 0,
      },
    ],
    name: "Clouds",
    placement: { motion: clouds, x: 40 },
    width: 100,
  };
  expect(cleanReviewCanvasComponent(component)?.placement).toEqual({
    motion: cleanMotion(clouds),
  });
});

it("retains independent clicks on two layer IDs and prunes missing sources and states", () => {
  const open = { from: "start", source: "menu", to: "drift" };
  const close = { from: "drift", source: "close", to: "start" };
  const interactions = [
    open,
    close,
    open,
    { ...open, source: "deleted" },
    { ...close, to: "gone" },
  ];
  expect(
    cleanMotion({ ...clouds, interactions }, new Set(["menu", "close"]))
      ?.interactions
  ).toEqual([open, close]);
});
