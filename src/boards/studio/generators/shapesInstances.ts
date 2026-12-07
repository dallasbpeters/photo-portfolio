import type { StudioParam, StudioValues } from "../types";
import { numOr } from "./cellField";

/**
 * Shapes, more than once: up to six instances in one picture, each a whole
 * Shapes setup of its own (shape, path, count, colors, place), and an
 * interaction between them: their copies push apart, pull together, or
 * shrink to make room where they meet.
 *
 * The first instance is the tool's own settings, as before; each further
 * one is kept in `instances` (JSON, a list of settings). The panel edits
 * one instance at a time (ImageTool.edit): picking "Editing instance" shows
 * that instance's settings in every control, and a change goes to it.
 */

export const MAX_INSTANCES = 6;

/** Settings the whole picture shares, never one instance's own. */
const SHARED = new Set([
  "instance",
  "instanceCount",
  "instances",
  "interaction",
  "interactionStrength",
  "fill",
  "bg",
]);

export const INTERACTIONS = ["none", "repel", "attract", "room"] as const;
export type Interaction = (typeof INTERACTIONS)[number];

const isRecord = (value: unknown): value is StudioValues =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

/** The further instances' own settings, as stored. */
const extrasOf = (v: StudioValues): StudioValues[] => {
  if (typeof v.instances !== "string" || !v.instances) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(v.instances);
    return Array.isArray(parsed) ? parsed.filter(isRecord) : [];
  } catch {
    return [];
  }
};

export const countOf = (v: StudioValues): number =>
  Math.max(1, Math.min(MAX_INSTANCES, Math.round(numOr(v.instanceCount, 1))));

/** The one being edited, 1 to the count. */
const editingOf = (v: StudioValues): number =>
  Math.max(1, Math.min(countOf(v), Math.round(numOr(v.instance, 1))));

const ownOf = (v: StudioValues): StudioValues =>
  Object.fromEntries(Object.entries(v).filter(([k]) => !SHARED.has(k)));

/** How far from the centre new instances sit, in % of the picture. */
const SPREAD = 20;
/** The golden angle: each new instance as far as can be from the last. */
const GOLDEN = 2.4;

/**
 * A new instance: the last one's settings, placed round the centre and
 * varied, so it shows beside the others rather than on top of them, and
 * always inside the picture.
 */
const nextInstance = (from: StudioValues, n: number): StudioValues => ({
  ...ownOf(from),
  cx: Math.round(50 + SPREAD * Math.cos(n * GOLDEN)),
  cy: Math.round(50 + SPREAD * Math.sin(n * GOLDEN)),
  seed: numOr(from.seed, 1) + 7 * n,
});

/** Every instance's full settings, the shared ones on each. */
export const instancesOf = (v: StudioValues): StudioValues[] => {
  const extras = extrasOf(v);
  const shared = Object.fromEntries(
    Object.entries(v).filter(([k]) => SHARED.has(k))
  );
  const all = [v];
  for (let i = 1; i < countOf(v); i += 1) {
    const own = extras[i - 1] ?? nextInstance(all[i - 1] ?? v, i);
    all.push({ ...ownOf(v), ...own, ...shared });
  }
  return all;
};

/** The settings as the panel shows them: the instance being edited. */
export const instanceView = (v: StudioValues): StudioValues => {
  const k = editingOf(v);
  return k === 1 ? v : (instancesOf(v)[k - 1] ?? v);
};

/** A change from the panel, written to the instance being edited. */
export const instanceWrite = (
  v: StudioValues,
  key: string,
  value: boolean | number | string
): StudioValues => {
  if (key === "instanceCount") {
    const count = Math.max(
      1,
      Math.min(MAX_INSTANCES, Math.round(Number(value)))
    );
    // The instances as they are now, kept, grown or cut to the new count.
    const now = instancesOf({ ...v, instanceCount: count })
      .slice(1)
      .map(ownOf);
    return {
      ...v,
      instance: Math.min(editingOf(v), count),
      instanceCount: count,
      instances: JSON.stringify(now),
    };
  }
  const k = editingOf(v);
  if (SHARED.has(key) || k === 1) {
    return { ...v, [key]: value };
  }
  const extras = instancesOf(v).slice(1).map(ownOf);
  extras[k - 2] = { ...extras[k - 2], [key]: value };
  return { ...v, instances: JSON.stringify(extras) };
};

/** The panel's settings for instances, listed first. */
export const INSTANCE_PARAMS: StudioParam[] = [
  {
    default: 1,
    key: "instanceCount",
    label: "Instances",
    max: MAX_INSTANCES,
    min: 1,
    step: 1,
    type: "range",
  },
  {
    default: "1",
    key: "instance",
    label: "Editing instance",
    options: Array.from({ length: MAX_INSTANCES }, (_, i) => ({
      label: `Instance ${i + 1}`,
      value: String(i + 1),
    })),
    type: "select",
    when: (v) => countOf(v) > 1,
  },
  {
    default: "repel",
    key: "interaction",
    label: "How they meet",
    options: [
      { label: "Overlap", value: "none" },
      { label: "Push apart", value: "repel" },
      { label: "Pull together", value: "attract" },
      { label: "Make room (shrink)", value: "room" },
    ],
    type: "select",
    when: (v) => countOf(v) > 1,
  },
  {
    default: 60,
    key: "interactionStrength",
    label: "Strength (%)",
    max: 100,
    min: 0,
    step: 1,
    type: "range",
    when: (v) => countOf(v) > 1 && (v.interaction ?? "repel") !== "none",
  },
];

/** A shape's place and size, as the interaction moves it. */
export interface Placed {
  size: number;
  x: number;
  y: number;
}

/** How far apart two copies' edges start to feel each other, in sizes. */
const REACH = 1.6;

interface Effect {
  dx: number;
  dy: number;
  room: number;
}

/** What one other copy does to `c`: its push or pull, and the room left. */
const effectOf = (
  c: Placed,
  o: Placed,
  interaction: Interaction,
  k: number,
  room: number
): Effect => {
  const ax = c.x - o.x;
  const ay = c.y - o.y;
  const dist = Math.hypot(ax, ay) || 0.001;
  const touch = c.size + o.size;
  const reach = touch * REACH;
  if (dist >= reach) {
    return { dx: 0, dy: 0, room };
  }
  if (interaction === "room") {
    return {
      dx: 0,
      dy: 0,
      room: Math.min(room, Math.max(c.size * 0.15, dist - o.size)),
    };
  }
  // Stronger the closer: full at touching, none at the reach.
  const pull = ((reach - dist) / reach) * touch * 0.5 * k;
  const sign = interaction === "repel" ? 1 : -1;
  // Pulled no further than to touching.
  const move = sign < 0 ? Math.min(pull, Math.max(0, dist - touch)) : pull;
  return {
    dx: (ax / dist) * move * sign,
    dy: (ay / dist) * move * sign,
    room,
  };
};

/**
 * Each instance's copies, moved by the others': pushed off, pulled in, or
 * shrunk where they would overlap. Worked from where every copy started,
 * so the result is the same each time and does not depend on order.
 */
export const interact = <T extends Placed>(
  groups: T[][],
  interaction: Interaction,
  strength: number
): T[][] => {
  const k = Math.max(0, Math.min(1, strength / 100));
  if (interaction === "none" || k === 0 || groups.length < 2) {
    return groups;
  }
  return groups.map((group, gi) =>
    group.map((c) => {
      let dx = 0;
      let dy = 0;
      let room = c.size;
      groups.forEach((others, oi) => {
        if (oi === gi) {
          return;
        }
        for (const o of others) {
          const effect = effectOf(c, o, interaction, k, room);
          dx += effect.dx;
          dy += effect.dy;
          ({ room } = effect);
        }
      });
      return interaction === "room"
        ? { ...c, size: c.size + (room - c.size) * k }
        : { ...c, x: c.x + dx, y: c.y + dy };
    })
  );
};
