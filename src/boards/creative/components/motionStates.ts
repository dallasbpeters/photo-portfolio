import type {
  ComponentMotion,
  LayerPose,
  MotionState,
  MotionTransition,
} from "../../../../config/componentMotion";
import { layoutStacks, stackHolding } from "../../../../config/stackLayout";
import type { BoardItem } from "../../../types";
import { newItemId } from "../../io/newItemId";
import { opacityOf, withOpacity } from "../layerOpacity";
import { rotationOf } from "../rotate";
import { editLinkOf } from "./useComponents";

/**
 * Editing a component's states on its own screen, as Framer edits a
 * variant: the open layers always hold the first state while nothing else
 * is chosen. Choosing another state moves them to it; whatever is then
 * moved, sized, turned or faded is kept as that state's difference from the
 * first, and the layers go back to the first state before anything else
 * (another state, or saving) reads them.
 */

export interface Geometry {
  height: number;
  opacity: number;
  rotation: number;
  width: number;
  x: number;
  y: number;
}

/** Below half a pixel (or degree, or percent) is rounding, not a change. */
const NOISE = 0.5;

export const geometryOf = (item: BoardItem): Geometry => ({
  height: item.height,
  opacity: opacityOf(item),
  rotation: rotationOf(item),
  width: item.width,
  x: item.x,
  y: item.y,
});

const round = (n: number) => Math.round(n * 100) / 100;

/** How a layer now differs from the first state, or null when it doesn't. */
export const poseBetween = (
  base: Geometry,
  now: Geometry
): LayerPose | null => {
  const pose: LayerPose = {};
  const deltas = [
    ["dx", now.x - base.x],
    ["dy", now.y - base.y],
    ["dw", now.width - base.width],
    ["dh", now.height - base.height],
    ["dr", now.rotation - base.rotation],
  ] as const;
  for (const [key, d] of deltas) {
    if (Math.abs(d) >= NOISE) {
      pose[key] = round(d);
    }
  }
  if (Math.abs(now.opacity - base.opacity) >= 0.005) {
    pose.opacity = round(now.opacity);
  }
  return Object.keys(pose).length > 0 ? pose : null;
};

/** A layer put at its first-state geometry, moved by a pose if given. */
export const posed = (
  item: BoardItem,
  base: Geometry,
  pose?: LayerPose
): BoardItem => {
  const placed: BoardItem = {
    ...item,
    height: Math.max(1, base.height + (pose?.dh ?? 0)),
    rotation: base.rotation + (pose?.dr ?? 0),
    width: Math.max(1, base.width + (pose?.dw ?? 0)),
    x: base.x + (pose?.dx ?? 0),
    y: base.y + (pose?.dy ?? 0),
  };
  const opacity = pose?.opacity ?? base.opacity;
  return opacity === opacityOf(placed)
    ? placed
    : { ...placed, ...withOpacity(placed, opacity) };
};

const lidIn = (item: BoardItem, instanceId: string) => {
  const link = editLinkOf(item);
  return link?.i === instanceId ? link.l : null;
};

/** The first-state geometry of every open layer, by layer id. */
export const basesOf = (items: BoardItem[], instanceId: string) =>
  new Map(
    items.flatMap((item) => {
      const lid = lidIn(item, instanceId);
      return lid ? [[lid, geometryOf(item)] as const] : [];
    })
  );

/** The open layers moved from the first state into a state. */
export const enterState = (
  items: BoardItem[],
  instanceId: string,
  state: MotionState,
  bases: Map<string, Geometry>
): BoardItem[] =>
  items.map((item) => {
    const lid = lidIn(item, instanceId);
    const base = lid ? bases.get(lid) : undefined;
    return lid && base ? posed(item, base, state.layers[lid]) : item;
  });

/** A pose without its move: an auto layout places the layers it holds. */
const unmoved = (pose: LayerPose | null): LayerPose | null => {
  if (!pose) {
    return null;
  }
  const { dx: _dx, dy: _dy, ...rest } = pose;
  return Object.keys(rest).length > 0 ? rest : null;
};

/**
 * Leaving a state: what the layers now show is kept as that state, and the
 * layers go back to the first state. A layer added while in the state has
 * no first-state geometry, so it stays as it is, in every state.
 *
 * An auto layout decides where its layers sit, in every state: a layer it
 * holds keeps no move of its own, and the layout is run again on the way
 * back. An auto layout made while a state showed otherwise held its layers
 * only there, and the first state, which is what is saved, had them back
 * where they were, outside an empty box.
 */
export const leaveState = (
  items: BoardItem[],
  instanceId: string,
  motion: ComponentMotion,
  index: number,
  bases: Map<string, Geometry>
): { items: BoardItem[]; motion: ComponentMotion } => {
  const layers: Record<string, LayerPose> = {};
  const back = items.map((item) => {
    const lid = lidIn(item, instanceId);
    const base = lid ? bases.get(lid) : undefined;
    if (!(lid && base)) {
      return item;
    }
    const held = stackHolding(items, item.id) !== null;
    const moved = poseBetween(base, geometryOf(item));
    const pose = held ? unmoved(moved) : moved;
    if (pose) {
      layers[lid] = pose;
    }
    return posed(item, base);
  });
  return {
    items: layoutStacks(back),
    motion: {
      ...motion,
      states: motion.states.map((s, i) => (i === index ? { ...s, layers } : s)),
    },
  };
};

/** Until another is chosen: back and forth, a second each way. */
const loopBetween = (from: string, to: string): MotionTransition => ({
  delay: 0,
  duration: 1000,
  easing: "easeInOut",
  from,
  to,
  trigger: "loop",
});

const stateId = () => newItemId().replaceAll("-", "").slice(0, 12);

/**
 * A new state, a copy of the one shown (as Framer duplicates a variant).
 * The first one added also names the component as drawn "Start", and plays
 * from it to the new state in a loop until another trigger is chosen.
 */
export const addState = (
  motion: ComponentMotion | undefined,
  from: number
): ComponentMotion => {
  const states = motion?.states ?? [
    { id: stateId(), layers: {}, name: "Start" },
  ];
  const copy = states[from] ?? states[0];
  const added: MotionState = {
    id: stateId(),
    layers: { ...copy.layers },
    name: `State ${states.length + 1}`,
  };
  const transitions = motion?.transitions.length
    ? motion.transitions
    : [loopBetween(states[0].id, added.id)];
  return { ...motion, states: [...states, added], transitions };
};

/**
 * A state taken away, and any transition to or from it. With only the
 * first state left, the component has no states.
 */
export const removeState = (
  motion: ComponentMotion,
  index: number
): ComponentMotion | null => {
  const gone = motion.states[index];
  if (!gone || index === 0) {
    return motion;
  }
  const states = motion.states.filter((_, i) => i !== index);
  if (states.length < 2) {
    return null;
  }
  const transitions = motion.transitions.filter(
    (t) => t.from !== gone.id && t.to !== gone.id
  );
  return {
    ...motion,
    ...(motion.interactions
      ? {
          interactions: motion.interactions.filter(
            (rule) => rule.from !== gone.id && rule.to !== gone.id
          ),
        }
      : {}),
    states,
    transitions: transitions.length
      ? transitions
      : [loopBetween(states[0].id, states[1].id)],
  };
};
