import { expect, it } from "vitest";
import {
  addState,
  basesOf,
  enterState,
  leaveState,
  removeState,
} from "../../../../../src/boards/creative/components/motionStates";
import { makeStack } from "../../../../../src/boards/stack/stackCommands";
import type { BoardItem } from "../../../../../src/types";

const INSTANCE = "0b9f3c1e-6b8a-4e3c-9f55-2c1d4e5f6a7b";

const layer = (lid: string, x: number): BoardItem =>
  ({
    body: null,
    config: { component: { base: {}, c: "c", i: INSTANCE, l: lid } },
    height: 80,
    id: `id-${lid}`,
    kind: "text",
    rotation: 0,
    width: 200,
    x,
    y: 10,
    z: 1,
  }) as unknown as BoardItem;

const move = (items: BoardItem[], lid: string, patch: Partial<BoardItem>) =>
  items.map((i) => (i.id === `id-${lid}` ? { ...i, ...patch } : i));

it("keeps what changes in a state as its difference, and puts the layers back", () => {
  const start = [layer("cloud", 0), layer("sun", 300)];
  const motion = addState(undefined, 0);
  expect(motion.states.map((s) => s.name)).toEqual(["Start", "State 2"]);
  expect(motion.transitions[0]).toMatchObject({ trigger: "loop" });

  // In State 2 the cloud drifts 400 right and fades to 60%.
  const bases = basesOf(start, INSTANCE);
  const inState = enterState(start, INSTANCE, motion.states[1], bases);
  const drifted = move(inState, "cloud", {
    config: { ...inState[0].config, opacity: 0.6 },
    x: 400,
  });
  const left = leaveState(drifted, INSTANCE, motion, 1, bases);
  expect(left.motion.states[1]?.layers).toEqual({
    cloud: { dx: 400, opacity: 0.6 },
  });
  // Back in the first state, as the component is saved.
  expect(left.items.map((i) => i.x)).toEqual([0, 300]);
  expect(
    (left.items[0].config as { opacity?: number }).opacity ?? 1
  ).toBeCloseTo(1);

  // Going back into the state shows the drift again.
  const again = enterState(left.items, INSTANCE, left.motion.states[1], bases);
  expect(again[0]).toMatchObject({ x: 400 });
  expect((again[0].config as { opacity?: number }).opacity).toBe(0.6);
});

it("keeps an auto layout made in a state holding its layers in every state", () => {
  const start = [
    { ...layer("company", 0), y: 0 },
    { ...layer("tools", 0), y: 200 },
    { ...layer("about", 0), y: 400 },
  ];
  const motion = addState(undefined, 0);
  const bases = basesOf(start, INSTANCE);
  const inState = enterState(start, INSTANCE, motion.states[1], bases);
  const made = makeStack(
    inState,
    inState.map((i) => i.id)
  );
  const stacked = made?.items ?? [];
  const left = leaveState(stacked, INSTANCE, motion, 1, bases);
  // The layout places them, in the first state as in this one.
  expect(left.motion.states[1]?.layers).toEqual({});
  const ys = (items: BoardItem[]) =>
    items.filter((i) => i.kind === "text").map((i) => i.y);
  expect(ys(left.items)).toEqual(ys(stacked));
  expect(ys(left.items)).toEqual([0, 92, 184]);
});

it("removes a state with its transition, and none are left at one", () => {
  const two = addState(undefined, 0);
  const three = addState(two, 1);
  expect(three.states).toHaveLength(3);
  const fewer = removeState(three, 1);
  expect(fewer?.states).toHaveLength(2);
  expect(fewer?.transitions[0]).toMatchObject({
    from: three.states[0].id,
    to: three.states[2].id,
  });
  expect(removeState(two, 1)).toBeNull();
});
