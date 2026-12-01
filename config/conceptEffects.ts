import { bounded } from "./conceptValues.js";

/**
 * A layer's effects, Framer style: how it looks at rest (opacity, rotation,
 * blur, backdrop blur, blend), how it moves under the pointer and when
 * pressed, and how it appears, on load or as it scrolls into view.
 *
 * Drawn with CSS custom properties and a few rules (ConceptEffects.css), so
 * the builder, Preview and the published page move the same way. A published
 * page shows appear effects with a few lines of script (siteDocument.ts).
 */

export const BLEND_MODES = [
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "difference",
  "exclusion",
  "luminosity",
] as const;
export type BlendMode = (typeof BLEND_MODES)[number];

export const EFFECT_EASES = [
  "ease",
  "easeOut",
  "linear",
  "spring",
  "bouncy",
] as const;
export type EffectEase = (typeof EFFECT_EASES)[number];

export const APPEAR_TRIGGERS = ["load", "inView"] as const;
export type AppearTrigger = (typeof APPEAR_TRIGGERS)[number];

/** A pose a layer moves to or from: an offset, a turn, a scale, a fade. */
export interface EffectPose {
  blur?: number;
  opacity?: number;
  rotate?: number;
  scale?: number;
  x?: number;
  y?: number;
}

export interface AppearEffect {
  delay: number;
  duration: number;
  /** Where it starts; it ends at the layer's resting pose. */
  from: EffectPose;
  trigger: AppearTrigger;
}

/**
 * How a layer moves as the page scrolls: faster or slower than the page
 * (parallax, 100 is with it), from one pose to another across its trip
 * through the window, and held at a top offset for a distance.
 */
export interface ScrollEffect {
  from?: EffectPose;
  speed?: number;
  sticky?: { distance: number; top: number };
  to?: EffectPose;
}

export interface LayerEffects {
  appear?: AppearEffect;
  backdropBlur?: number;
  blend?: BlendMode;
  blur?: number;
  hover?: EffectPose;
  opacity?: number;
  press?: EffectPose;
  rotate?: number;
  scroll?: ScrollEffect;
  /** How hover and press move: their length and curve. */
  transition?: { duration: number; ease: EffectEase };
}

const POSE_LIMITS: Record<keyof EffectPose, [number, number]> = {
  blur: [0, 100],
  opacity: [0, 100],
  rotate: [-360, 360],
  scale: [0, 5],
  x: [-2000, 2000],
  y: [-2000, 2000],
};

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const cleanPose = (value: unknown): EffectPose | undefined => {
  if (!value || typeof value !== "object") {
    return;
  }
  const raw = value as Record<string, unknown>;
  const pose: EffectPose = {};
  for (const [key, [min, max]] of Object.entries(POSE_LIMITS)) {
    const n = raw[key];
    if (isNumber(n)) {
      pose[key as keyof EffectPose] = bounded(n, min, max, 0);
    }
  }
  return Object.keys(pose).length ? pose : undefined;
};

const oneOf = <T extends string>(list: readonly T[], value: unknown) =>
  list.includes(value as T) ? (value as T) : undefined;

const cleanAppear = (value: unknown): AppearEffect | undefined => {
  const raw = value as Partial<AppearEffect> | null;
  const from = cleanPose(raw?.from);
  if (!(raw && from)) {
    return;
  }
  return {
    delay: bounded(raw.delay, 0, 10_000, 0),
    duration: bounded(raw.duration, 0, 10_000, 600),
    from,
    trigger: oneOf(APPEAR_TRIGGERS, raw.trigger) ?? "inView",
  };
};

const cleanScroll = (value: unknown): ScrollEffect | undefined => {
  if (!value || typeof value !== "object") {
    return;
  }
  const raw = value as Record<string, unknown>;
  const scroll: ScrollEffect = {};
  if (isNumber(raw.speed) && raw.speed !== 100) {
    scroll.speed = bounded(raw.speed, -200, 300, 100);
  }
  const from = cleanPose(raw.from);
  const to = cleanPose(raw.to);
  if (from || to) {
    scroll.from = from ?? {};
    scroll.to = to ?? {};
  }
  const sticky = raw.sticky as ScrollEffect["sticky"];
  if (sticky && typeof sticky === "object") {
    scroll.sticky = {
      distance: bounded(sticky.distance, 0, 20_000, 400),
      top: bounded(sticky.top, -2000, 2000, 0),
    };
  }
  return Object.keys(scroll).length ? scroll : undefined;
};

/** Copies the numbers at rest, bounded, where they are set. */
const restOf = (raw: Record<string, unknown>): Partial<LayerEffects> => {
  const rest: Partial<LayerEffects> = {};
  const limits = {
    backdropBlur: [0, 100],
    blur: [0, 100],
    opacity: [0, 100],
    rotate: [-360, 360],
  } as const;
  for (const [key, [min, max]] of Object.entries(limits)) {
    if (isNumber(raw[key])) {
      rest[key as keyof typeof limits] = bounded(raw[key], min, max, 0);
    }
  }
  return rest;
};

export function cleanEffects(value: unknown): { effects?: LayerEffects } {
  if (!value || typeof value !== "object") {
    return {};
  }
  const raw = value as Record<string, unknown>;
  const effects: LayerEffects = { ...restOf(raw) };
  const blend = oneOf(BLEND_MODES, raw.blend);
  if (blend && blend !== "normal") {
    effects.blend = blend;
  }
  const hover = cleanPose(raw.hover);
  const press = cleanPose(raw.press);
  const appear = cleanAppear(raw.appear);
  if (hover) {
    effects.hover = hover;
  }
  if (press) {
    effects.press = press;
  }
  if (appear) {
    effects.appear = appear;
  }
  const scroll = cleanScroll(raw.scroll);
  if (scroll) {
    effects.scroll = scroll;
  }
  const transition = raw.transition as LayerEffects["transition"];
  if (transition && (hover || press)) {
    effects.transition = {
      duration: bounded(transition.duration, 0, 5000, 200),
      ease: oneOf(EFFECT_EASES, transition.ease) ?? "ease",
    };
  }
  return Object.keys(effects).length ? { effects } : {};
}

/** CSS easing for each curve; springs as a sampled linear() curve. */
export const EASE_CSS: Record<EffectEase, string> = {
  bouncy:
    "linear(0, 0.2 8%, 0.6 16%, 1.05 28%, 1.14 34%, 1.1 40%, 0.98 52%, 0.96 58%, 1.01 72%, 1)",
  ease: "ease",
  easeOut: "cubic-bezier(0.16, 1, 0.3, 1)",
  linear: "linear",
  spring:
    "linear(0, 0.25 9%, 0.66 19%, 0.93 30%, 1.04 40%, 1.06 48%, 1.02 62%, 1 100%)",
};

/** A pose as a CSS transform, over the layer's resting rotation. */
const transformOf = (pose: EffectPose, rotate = 0): string =>
  `translate(${pose.x ?? 0}px, ${pose.y ?? 0}px) rotate(${rotate + (pose.rotate ?? 0)}deg) scale(${pose.scale ?? 1})`;

const fraction = (percent: number | undefined, fallback: number) =>
  percent === undefined ? fallback : percent / 100;

/**
 * The layer's effect variables and the data attributes that switch the
 * matching rules on. Hover and press poses add to the resting rotation.
 */
export const effectsProps = (
  effects: LayerEffects
): {
  attrs: Record<string, string | undefined>;
  style: Record<string, string>;
} => {
  const rest = fraction(effects.opacity, 1);
  const filters = effects.blur ? `blur(${effects.blur}px)` : "none";
  const style: Record<string, string> = {
    "--fx-filter": filters,
    "--fx-o": String(rest),
    "--fx-rest": transformOf({}, effects.rotate),
  };
  if (effects.backdropBlur) {
    style["--fx-backdrop"] = `blur(${effects.backdropBlur}px)`;
  }
  if (effects.blend) {
    style["--fx-blend"] = effects.blend;
  }
  for (const state of ["hover", "press"] as const) {
    const pose = effects[state];
    if (pose) {
      style[`--fx-${state}`] = transformOf(pose, effects.rotate);
      style[`--fx-${state}-o`] = String(fraction(pose.opacity, rest));
    }
  }
  if (effects.hover || effects.press) {
    const { duration = 200, ease = "ease" } = effects.transition ?? {};
    style["--fx-dur"] = `${duration}ms`;
    style["--fx-ease"] = EASE_CSS[ease];
  }
  const { appear } = effects;
  if (appear) {
    style["--fx-from"] = transformOf(appear.from, effects.rotate);
    style["--fx-from-o"] = String(fraction(appear.from.opacity, rest));
    style["--fx-from-filter"] = appear.from.blur
      ? `blur(${appear.from.blur}px)`
      : filters;
    style["--fx-appear-dur"] = `${appear.duration}ms`;
    style["--fx-appear-delay"] = `${appear.delay}ms`;
  }
  return {
    attrs: {
      "data-fx": "",
      "data-fx-appear": appear?.trigger,
      "data-fx-hover": effects.hover ? "" : undefined,
      "data-fx-press": effects.press ? "" : undefined,
      "data-fx-scroll": effects.scroll
        ? JSON.stringify(effects.scroll)
        : undefined,
    },
    style,
  };
};
