/**
 * States on a canvas (brand) component, and the transition between two of
 * them, as Framer's variants with smart animate: the component as it was
 * drawn is the first state, and every other state only says how its layers
 * differ (moved, resized, turned, faded). A transition plays one state into
 * another on a trigger: once on load, looping back and forth, on hover, on
 * click, or when it scrolls into view.
 *
 * Kept in the component's placement (brand_components.placement.motion), so
 * no column was added, and cleaned here for the server and the page builder
 * alike.
 */

/** How one layer differs from the first state. Offsets are in component px. */
export interface LayerPose {
  /** Height change; like width, it keeps the top left at (dx, dy). */
  dh?: number;
  /** Degrees turned, on top of the layer's own rotation. */
  dr?: number;
  dw?: number;
  dx?: number;
  dy?: number;
  /** 0 to 1, in place of the layer's own. */
  opacity?: number;
}

export interface MotionState {
  id: string;
  /** Layer id (lid) to how it differs. Missing: as in the first state. */
  layers: Record<string, LayerPose>;
  name: string;
}

export const MOTION_TRIGGERS = [
  "loop",
  "load",
  "hover",
  "click",
  "inView",
] as const;
export type MotionTrigger = (typeof MOTION_TRIGGERS)[number];

export const MOTION_TRIGGER_LABELS: Record<MotionTrigger, string> = {
  click: "On click",
  hover: "While hovering",
  inView: "When scrolled into view",
  load: "Once, on load",
  loop: "Loop back and forth",
};

export const MOTION_EASINGS = [
  "linear",
  "ease",
  "easeIn",
  "easeOut",
  "easeInOut",
  "spring",
] as const;
export type MotionEasing = (typeof MOTION_EASINGS)[number];

export const MOTION_EASING_LABELS: Record<MotionEasing, string> = {
  ease: "Ease",
  easeIn: "Ease in",
  easeInOut: "Ease in and out",
  easeOut: "Ease out",
  linear: "Linear",
  spring: "Spring",
};

export const EASING_CSS: Record<MotionEasing, string> = {
  ease: "ease",
  easeIn: "ease-in",
  easeInOut: "ease-in-out",
  easeOut: "ease-out",
  linear: "linear",
  spring: "cubic-bezier(0.34, 1.56, 0.64, 1)",
};

export interface MotionTransition {
  /** Milliseconds before it starts. */
  delay: number;
  /** Milliseconds it takes. */
  duration: number;
  easing: MotionEasing;
  /** State ids. */
  from: string;
  to: string;
  trigger: MotionTrigger;
}

export interface VariantInteraction {
  delay?: number;
  duration?: number;
  easing?: MotionEasing;
  from: string;
  /** Absent for a click on the whole component. */
  source?: string;
  to: string;
}
export const MAX_VARIANT_INTERACTIONS = 48;
export interface ComponentMotion {
  interactions?: VariantInteraction[];
  /** The first is the component as drawn; its layers are always empty. */
  states: MotionState[];
  /** The first is the one that plays. */
  transitions: MotionTransition[];
}

export const MAX_STATES = 12;
const MAX_MS = 120_000;
const MAX_OFFSET = 100_000;
const ID = /^[a-zA-Z0-9_-]{1,64}$/;
const NAME_MAX = 40;

const bag = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;

const num = (v: unknown, min: number, max: number): number | undefined =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, Math.round(v * 100) / 100))
    : undefined;

const cleanPose = (value: unknown): LayerPose | null => {
  const o = bag(value);
  if (!o) {
    return null;
  }
  const pose: LayerPose = {};
  for (const key of ["dx", "dy", "dw", "dh"] as const) {
    const n = num(o[key], -MAX_OFFSET, MAX_OFFSET);
    if (n) {
      pose[key] = n;
    }
  }
  const dr = num(o.dr, -3600, 3600);
  if (dr) {
    pose.dr = dr;
  }
  const opacity = num(o.opacity, 0, 1);
  if (opacity !== undefined) {
    pose.opacity = opacity;
  }
  return Object.keys(pose).length > 0 ? pose : null;
};

const cleanState = (value: unknown, first: boolean): MotionState | null => {
  const o = bag(value);
  if (!(o && typeof o.id === "string" && ID.test(o.id))) {
    return null;
  }
  const name =
    typeof o.name === "string" && o.name.trim()
      ? o.name.trim().slice(0, NAME_MAX)
      : "State";
  const layers: Record<string, LayerPose> = {};
  for (const [lid, pose] of Object.entries(bag(o.layers) ?? {})) {
    const clean = first || !ID.test(lid) ? null : cleanPose(pose);
    if (clean) {
      layers[lid] = clean;
    }
  }
  return { id: o.id, layers, name };
};

const pick = <T extends string>(
  list: readonly T[],
  v: unknown,
  fallback: T
): T => (list.includes(v as T) ? (v as T) : fallback);

function interactionTiming(rule: Record<string, unknown>) {
  const duration = num(rule.duration, 0, MAX_MS);
  const delay = num(rule.delay, 0, MAX_MS);
  return {
    ...(duration === undefined ? {} : { duration }),
    ...(delay === undefined ? {} : { delay }),
    ...(rule.easing === undefined
      ? {}
      : { easing: pick(MOTION_EASINGS, rule.easing, "easeInOut") }),
  };
}

function cleanInteractions(
  value: unknown,
  ids: ReadonlySet<string>,
  layerIds?: ReadonlySet<string>
) {
  const interactions: VariantInteraction[] = [];
  const used = new Set<string>();
  for (const raw of Array.isArray(value)
    ? value.slice(0, MAX_VARIANT_INTERACTIONS)
    : []) {
    const rule = bag(raw);
    if (!rule) {
      continue;
    }
    const { from, source, to } = rule;
    if (
      typeof from !== "string" ||
      typeof to !== "string" ||
      !ids.has(from) ||
      !ids.has(to) ||
      from === to
    ) {
      continue;
    }
    if (
      source !== undefined &&
      (typeof source !== "string" ||
        !ID.test(source) ||
        (layerIds && !layerIds.has(source)))
    ) {
      continue;
    }
    const key = `${from}:${source ?? ""}`;
    if (used.has(key)) {
      continue;
    }
    used.add(key);
    interactions.push({
      ...interactionTiming(rule),
      from,
      to,
      ...(typeof source === "string" ? { source } : {}),
    });
  }
  return interactions;
}

/** A component's motion, or undefined when it has fewer than two states. */
export const cleanMotion = (
  value: unknown,
  layerIds?: ReadonlySet<string>
): ComponentMotion | undefined => {
  const o = bag(value);
  if (!(o && Array.isArray(o.states))) {
    return undefined;
  }
  const states = o.states
    .slice(0, MAX_STATES)
    .map((s, i) => cleanState(s, i === 0))
    .filter((s): s is MotionState => s !== null)
    .filter((s, i, all) => all.findIndex((t) => t.id === s.id) === i);
  if (states.length < 2) {
    return undefined;
  }
  const ids = new Set(states.map((s) => s.id));
  const transitions = (Array.isArray(o.transitions) ? o.transitions : [])
    .slice(0, MAX_STATES)
    .map(bag)
    .filter(
      (t): t is Record<string, unknown> =>
        t !== null &&
        ids.has(t.from as string) &&
        ids.has(t.to as string) &&
        t.from !== t.to
    )
    .map(
      (t): MotionTransition => ({
        delay: num(t.delay, 0, MAX_MS) ?? 0,
        duration: num(t.duration, 0, MAX_MS) ?? 600,
        easing: pick(MOTION_EASINGS, t.easing, "easeInOut"),
        from: t.from as string,
        to: t.to as string,
        trigger: pick(MOTION_TRIGGERS, t.trigger, "loop"),
      })
    );
  const interactions = cleanInteractions(o.interactions, ids, layerIds);
  return {
    states,
    transitions,
    ...(interactions.length ? { interactions } : {}),
  };
};

/** The transition a component plays, with its two states, if it has one. */
export const playedTransition = (motion: ComponentMotion | undefined) => {
  const transition = motion?.transitions[0];
  const from = motion?.states.find((s) => s.id === transition?.from);
  const to = motion?.states.find((s) => s.id === transition?.to);
  return transition && from && to ? { from, to, transition } : null;
};
