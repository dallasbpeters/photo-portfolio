import { MOTION_EASINGS, type MotionEasing } from "./componentMotion.js";
import type { ConceptSlot } from "./conceptSlots.js";
import type { ReviewConceptElement } from "./reviewConcept.js";

/**
 * Variant triggers, as Framer has them: while a component shows one variant,
 * a hover, a press, a click or a delay moves it to another, with a short
 * transition. Hover and press hold only while the pointer is there; click
 * and delay stay.
 *
 * Variants are referred to by position, not id, so a copied component (which
 * gets new ids) keeps its interactions.
 */

export const STATE_TRIGGERS = ["hover", "press", "click", "delay"] as const;
export type StateTriggerKind = (typeof STATE_TRIGGERS)[number];

export interface StateTrigger {
  /** Time before a timed transition or a click changes state. */
  delay?: number;
  /** Milliseconds the change animates over; 0 cuts. Default 200. */
  duration?: number;
  easing?: MotionEasing;
  /** The authored element inside this variant, optionally containing a canvas sublayer. */
  elementId?: string;
  /** The variant this trigger listens on. */
  from: number;
  on: StateTriggerKind;
  /** A click on one stable canvas-layer ID within this variant. */
  source?: string;
  /** The variant it shows. */
  to: number;
}

export const TRIGGER_LABELS: Record<StateTriggerKind, string> = {
  click: "On click",
  delay: "After delay",
  hover: "While hovering",
  press: "While pressing",
};

export const DEFAULT_DURATION = 200;
export const DEFAULT_DELAY = 1000;
const LAYER_ID = /^[a-zA-Z0-9_-]{1,64}$/;
const MAX_DURATION = 2000;
const MAX_DELAY = 30_000;
export const MAX_TRIGGERS = 24;

const whole = (value: unknown, max: number) =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.min(max, Math.round(value)))
    : undefined;

const validSource = (source: unknown, on: StateTriggerKind | undefined) =>
  source === undefined ||
  (on === "click" && typeof source === "string" && LAYER_ID.test(source));

function triggerTiming(raw: Partial<StateTrigger>, on: StateTriggerKind) {
  const duration = whole(raw.duration, MAX_DURATION);
  const delay = whole(raw.delay, MAX_DELAY);
  return {
    ...(on === "delay" ? { delay: delay ?? DEFAULT_DELAY } : {}),
    ...(on === "click" && delay !== undefined ? { delay } : {}),
    ...(raw.easing && MOTION_EASINGS.includes(raw.easing)
      ? { easing: raw.easing }
      : {}),
    ...(duration === undefined ? {} : { duration }),
  };
}

/** Triggers kept to variants that exist, one per variant and kind. */
export const cleanTriggers = (
  value: unknown,
  variants: number
): StateTrigger[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<string>();
  const out: StateTrigger[] = [];
  for (const raw of value as (Partial<StateTrigger> | null)[]) {
    if (!raw) {
      continue;
    }
    const from = whole(raw.from, variants - 1);
    const to = whole(raw.to, variants - 1);
    const on = STATE_TRIGGERS.find((kind) => kind === raw.on);
    const { source } = raw;
    if (!validSource(source, on)) {
      continue;
    }
    const { elementId } = raw;
    if (!validSource(elementId, on)) {
      continue;
    }
    const key = `${from}:${on}:${elementId ?? ""}:${source ?? ""}`;
    if (
      on === undefined ||
      from === undefined ||
      to === undefined ||
      raw.from !== from ||
      raw.to !== to ||
      from === to ||
      seen.has(key)
    ) {
      continue;
    }
    seen.add(key);
    out.push({
      ...triggerTiming(raw, on),
      from,
      ...(source ? { source } : {}),
      ...(elementId ? { elementId } : {}),
      on,
      to,
    });
    if (out.length >= MAX_TRIGGERS) {
      break;
    }
  }
  return out;
};

export const triggerSource = (t: Pick<StateTrigger, "elementId" | "source">) =>
  t.elementId ? `${t.elementId}:${t.source ?? ""}` : t.source;

export const remapTriggerElements = (
  triggers: StateTrigger[],
  idOf: (id: string) => string | undefined
) =>
  triggers.flatMap((t) => {
    if (!t.elementId) {
      return [t];
    }
    const elementId = idOf(t.elementId);
    return elementId ? [{ ...t, elementId }] : [];
  });

export const triggersFrom = (group: ConceptSlot, variant: number) =>
  (group.triggers ?? []).filter((trigger) => trigger.from === variant);

/** Triggers after removing variant `index`: those touching it go, and the
 * later ones shift down. */
export const withoutVariant = (
  triggers: StateTrigger[] | undefined,
  index: number
): StateTrigger[] =>
  (triggers ?? [])
    .filter((t) => t.from !== index && t.to !== index)
    .map((t) => ({
      ...t,
      from: t.from > index ? t.from - 1 : t.from,
      to: t.to > index ? t.to - 1 : t.to,
    }));

/** The stateful component holding `id` as one of its variants, if any. */
export const variantOwner = (
  all: ReviewConceptElement[],
  id: string | null
): { component: ReviewConceptElement; index: number } | null => {
  if (!id) {
    return null;
  }
  for (const component of all) {
    if (component.group?.stateful) {
      const index = component.group.elements.findIndex((el) => el.id === id);
      if (index >= 0) {
        return { component, index };
      }
    }
  }
  return null;
};
