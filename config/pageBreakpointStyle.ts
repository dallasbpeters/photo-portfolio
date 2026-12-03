import { type ConceptSlot, mapChildren } from "./conceptSlots.js";
import { cleanElement, type ReviewConceptElement } from "./reviewConcept.js";

/**
 * What a tablet or phone layout may set apart from desktop, as Framer's
 * breakpoints do: type sizes, padding, how a layer sizes in its stack, and
 * how a stack lays out. Words, colours and links stay shared, so changing
 * them anywhere changes every width.
 */
export const BREAKPOINT_ELEMENT_KEYS = [
  "flex",
  "fontSize",
  "fontWeight",
  "gridPlacement",
  "layoutItem",
  "lineHeight",
  "paddingX",
  "paddingY",
] as const satisfies readonly (keyof ReviewConceptElement)[];

export const BREAKPOINT_STACK_KEYS = [
  "align",
  "clip",
  "columnMin",
  "columns",
  "fill",
  "full",
  "gap",
  "justify",
  "layout",
  "paddingBottom",
  "paddingLeft",
  "paddingRight",
  "paddingTop",
  "paddingX",
  "paddingY",
  "rowGap",
  "rowHeight",
  "rows",
  "wrap",
] as const satisfies readonly (keyof ConceptSlot)[];

export type ElementKey = (typeof BREAKPOINT_ELEMENT_KEYS)[number];
export type StackKey = (typeof BREAKPOINT_STACK_KEYS)[number];

/**
 * A layer's own values at one width. `null` clears there what desktop sets
 * (a Fill width back to Auto on phone).
 */
export type BreakpointStyle = {
  [K in ElementKey]?: ReviewConceptElement[K] | null;
} & {
  stack?: { [K in StackKey]?: ConceptSlot[K] | null };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const has = (raw: Record<string, unknown>, key: string) =>
  raw[key] !== undefined && raw[key] !== null;

/** Each key that was set, cleaned as `clean` has it; `null` stays a clear. */
const pick = (
  keys: readonly string[],
  raw: Record<string, unknown>,
  clean: object | undefined
): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const value = (clean as Record<string, unknown> | undefined)?.[key];
    if (raw[key] === null) {
      out[key] = null;
    } else if (has(raw, key) && value !== undefined) {
      out[key] = value;
    }
  }
  return out;
};

/** Only the keys that were set, each cleaned as a layer's own would be. */
const cleanStyle = (raw: unknown): BreakpointStyle | null => {
  if (!isRecord(raw)) {
    return null;
  }
  const stackRaw = isRecord(raw.stack) ? raw.stack : {};
  // A group cleans every key a stack or a layer can hold.
  const clean = cleanElement({
    ...raw,
    group: { ...stackRaw, elements: [] },
    kind: "group",
  });
  const out: BreakpointStyle = pick(BREAKPOINT_ELEMENT_KEYS, raw, clean);
  const stack = pick(BREAKPOINT_STACK_KEYS, stackRaw, clean.group);
  if (Object.keys(stack).length > 0) {
    out.stack = stack;
  }
  return Object.keys(out).length > 0 ? out : null;
};

export const cleanBreakpointStyles = (
  value: unknown,
  ids: ReadonlySet<string>
): Record<string, BreakpointStyle> => {
  const out: Record<string, BreakpointStyle> = {};
  if (!isRecord(value)) {
    return out;
  }
  for (const [id, raw] of Object.entries(value)) {
    const style = ids.has(id) ? cleanStyle(raw) : null;
    if (style) {
      out[id] = style;
    }
  }
  return out;
};

/** `base` with `own` over it, where `null` takes a value away. */
const over = <T extends object>(base: T, own: object | undefined): T => {
  const next = { ...base } as Record<string, unknown>;
  for (const [key, value] of Object.entries(own ?? {})) {
    if (value === null) {
      delete next[key];
    } else if (key !== "stack") {
      next[key] = value;
    }
  }
  return next as T;
};

/** Every layer that has a style, or holds one that has. */
const touchedBy = (
  elements: ReviewConceptElement[],
  styles: Record<string, BreakpointStyle>
): Set<string> => {
  const touched = new Set<string>();
  const visit = (element: ReviewConceptElement): boolean => {
    let hit = Object.hasOwn(styles, element.id);
    mapChildren(element, (child) => {
      hit = visit(child) || hit;
      return child;
    });
    if (hit) {
      touched.add(element.id);
    }
    return hit;
  };
  for (const element of elements) {
    visit(element);
  }
  return touched;
};

/** A layer as a breakpoint draws it: its own sizes over desktop's. A layer
 * with nothing set in it or under it is returned as it was, so what didn't
 * change keeps its identity and isn't drawn again. */
const styled = (
  element: ReviewConceptElement,
  styles: Record<string, BreakpointStyle>,
  touched: ReadonlySet<string>
): ReviewConceptElement => {
  if (!touched.has(element.id)) {
    return element;
  }
  const style = styles[element.id];
  const next = mapChildren(over(element, style), (child) =>
    styled(child, styles, touched)
  );
  return style?.stack && next.group
    ? { ...next, group: over(next.group, style.stack) }
    : next;
};

export const withBreakpointStyles = (
  elements: ReviewConceptElement[],
  styles: Record<string, BreakpointStyle> | undefined
): ReviewConceptElement[] => {
  if (!styles || Object.keys(styles).length === 0) {
    return elements;
  }
  const touched = touchedBy(elements, styles);
  return elements.map((element) => styled(element, styles, touched));
};

/** Equal as data, whatever order an object's keys were written in. */
const same = (a: unknown, b: unknown) => {
  const sorted = (_key: string, value: unknown) =>
    isRecord(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([x], [y]) => x.localeCompare(y))
        )
      : value;
  return (
    JSON.stringify(a ?? null, sorted) === JSON.stringify(b ?? null, sorted)
  );
};

const isElementKey = (key: string): key is ElementKey =>
  (BREAKPOINT_ELEMENT_KEYS as readonly string[]).includes(key);
const isStackKey = (key: string): key is StackKey =>
  (BREAKPOINT_STACK_KEYS as readonly string[]).includes(key);

/** A width's own value: none where it matches desktop, `null` to clear. */
const ownValue = (
  target: Record<string, unknown>,
  key: string,
  value: unknown,
  desktop: unknown
) => {
  if (same(value, desktop)) {
    delete target[key];
  } else {
    target[key] = value === undefined ? null : value;
  }
};

/** Puts `value` on `target`, or takes the key away when it is undefined. */
const setOrDrop = (
  target: Record<string, unknown>,
  key: string,
  value: unknown
) => {
  if (value === undefined) {
    delete target[key];
  } else {
    target[key] = value;
  }
};

const keysOf = (...values: (object | undefined)[]) => [
  ...new Set(values.flatMap((value) => Object.keys(value ?? {}))),
];

interface Split {
  /** Every breakpoint style, updated as each layer is split. */
  styles: Record<string, BreakpointStyle>;
}

type Layers = ReviewConceptElement[] | undefined;

/** The layers a layer holds, each split against how it was shown. */
const splitChildren = (from: Layers, seen: Layers, to: Layers, out: Split) =>
  (to ?? []).map((child) => {
    const was = from?.find((item) => item.id === child.id);
    const drawn = seen?.find((item) => item.id === child.id);
    return was && drawn ? splitLayer(was, drawn, child, out, false) : child;
  });

/** The layer's own keys: a width's sizes to `own`, the rest to `next`. */
const splitOwn = (
  desktop: ReviewConceptElement,
  shown: ReviewConceptElement,
  changed: ReviewConceptElement,
  follow: boolean,
  own: Record<string, unknown>,
  next: Record<string, unknown>
) => {
  for (const key of keysOf(shown, changed)) {
    const value = changed[key as keyof ReviewConceptElement];
    // A kit style's values are measured against desktop, which they set.
    const before =
      follow && isElementKey(key)
        ? desktop[key]
        : shown[key as keyof ReviewConceptElement];
    if (key === "group" || key === "slots" || same(value, before)) {
      continue;
    }
    if (isElementKey(key) && !follow) {
      ownValue(own, key, value, desktop[key]);
    } else {
      setOrDrop(next, key, value);
      delete own[key];
    }
  }
};

/** A group's stack keys to the width's `stack`, the rest to desktop's. */
const splitStack = (
  desktop: ReviewConceptElement,
  shown: ReviewConceptElement,
  group: ConceptSlot,
  out: Split,
  follow: boolean,
  stack: Record<string, unknown>
): ConceptSlot => {
  const next: Record<string, unknown> = { ...desktop.group };
  for (const key of keysOf(shown.group, group)) {
    const value = group[key as keyof ConceptSlot];
    if (key === "elements" || same(value, shown.group?.[key as StackKey])) {
      continue;
    }
    if (isStackKey(key) && !follow) {
      ownValue(stack, key, value, desktop.group?.[key]);
    } else {
      setOrDrop(next, key, value);
    }
  }
  next.elements = splitChildren(
    desktop.group?.elements,
    shown.group?.elements,
    group.elements,
    out
  );
  return next as unknown as ConceptSlot;
};

type Slots = NonNullable<ReviewConceptElement["slots"]>;

/** A card's or panel's slots: their layers split, the rest shared. */
const splitSlots = (
  desktop: ReviewConceptElement,
  shown: ReviewConceptElement,
  slots: Slots,
  out: Split
): Slots =>
  Object.fromEntries(
    Object.entries(slots).map(([name, slot]) => {
      const at = name as keyof Slots;
      return [
        name,
        slot && {
          ...slot,
          elements: splitChildren(
            desktop.slots?.[at]?.elements,
            shown.slots?.[at]?.elements,
            slot.elements,
            out
          ),
        },
      ];
    })
  );

/** One layer's change, made against what was shown, sent where it belongs. */
function splitLayer(
  desktop: ReviewConceptElement,
  shown: ReviewConceptElement,
  changed: ReviewConceptElement,
  out: Split,
  follow: boolean
): ReviewConceptElement {
  const { stack: oldStack, ...oldOwn } = out.styles[desktop.id] ?? {};
  const own: Record<string, unknown> = { ...oldOwn };
  const stack: Record<string, unknown> = { ...oldStack };
  const next: Record<string, unknown> = { ...desktop };
  splitOwn(desktop, shown, changed, follow, own, next);
  if (changed.group) {
    next.group = splitStack(desktop, shown, changed.group, out, follow, stack);
  }
  if (changed.slots) {
    next.slots = splitSlots(desktop, shown, changed.slots, out);
  }
  const style: BreakpointStyle = { ...own };
  if (Object.keys(stack).length > 0) {
    style.stack = stack;
  }
  const { [desktop.id]: _old, ...rest } = out.styles;
  out.styles =
    Object.keys(style).length > 0 ? { ...rest, [desktop.id]: style } : rest;
  return next as unknown as ReviewConceptElement;
}

/**
 * A change made while tablet or phone is shown, to a layer as that width
 * draws it. Type sizes, padding, sizing and stack layout stay at that width,
 * kept only where they differ from desktop (desktop's value clears them);
 * everything else reaches desktop, for the layer and each layer it holds.
 * What still matches what was shown is no change, so a layer's own phone
 * sizes never leak into desktop. `followStyle` (linking a kit style) gives
 * the layer desktop's values and clears its own.
 */
export const splitAtBreakpoint = (
  desktop: ReviewConceptElement,
  styles: Record<string, BreakpointStyle>,
  patch: Partial<ReviewConceptElement>,
  followStyle = false
): {
  element: ReviewConceptElement;
  styles: Record<string, BreakpointStyle>;
} => {
  const [shown = desktop] = withBreakpointStyles([desktop], styles);
  const out: Split = { styles };
  const changed = { ...shown, ...patch };
  const element = splitLayer(desktop, shown, changed, out, followStyle);
  if (followStyle) {
    const { [desktop.id]: _own, ...rest } = out.styles;
    out.styles = rest;
  }
  return { element, styles: out.styles };
};

/** What a breakpoint sets apart, for the inspector to name. */
export const overriddenKeys = (
  style: BreakpointStyle | undefined
): (ElementKey | StackKey)[] => [
  ...BREAKPOINT_ELEMENT_KEYS.filter((key) => style && key in style),
  ...BREAKPOINT_STACK_KEYS.filter((key) => style?.stack && key in style.stack),
];
