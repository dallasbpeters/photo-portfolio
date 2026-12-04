import type { FramerControl, FramerValue } from "./framerComponent.js";
import { imageUrlOf, type SanitySource } from "./sanityCms.js";
import {
  fromSanityColor,
  type SanityColor,
  sameCssColor,
  toSanityColor,
} from "./sanityColor.js";
import {
  fieldChanges,
  keyedChanges,
  type SanityMutation,
} from "./sanityPatch.js";

/**
 * A Framer component's props as Sanity fields (the `framerProp` type in the
 * Studio). Every prop is a real field of its kind, at any depth:
 *
 * - a plain value is text, a number, an on/off switch, a color, a choice,
 *   an image or a link;
 * - an object is a group of props (`fields`);
 * - a list is a list of items (`items`), each a group of props, or a single
 *   `value` prop for a list of plain values.
 *
 * The shape is generic, so a component pasted in the builder reaches Sanity
 * with all its props and no schema change. `json` is only read, from
 * documents written before props were split into fields.
 *
 * Shared by the browser and the server, so it uses no browser or Node globals.
 */

type Source = Pick<SanitySource, "dataset" | "projectId">;

export type PropKind =
  | "text"
  | "longText"
  | "number"
  | "boolean"
  | "color"
  | "enum"
  | "image"
  | "link"
  | "object"
  | "array"
  | "json";

export interface PropOption {
  _key: string;
  title: string;
  /** The option's value as JSON, so numbers and booleans survive. */
  value: string;
}

export interface SanityItem {
  _key: string;
  _type: "framerItem";
  fields?: SanityProp[];
  /** One plain value, kept as a prop keyed "value". */
  scalar?: boolean;
}

export interface SanityProp {
  _key: string;
  _type: "framerProp";
  alt?: string;
  boolean?: boolean;
  /** The color as CSS text: what an older builder reads, and the fallback. */
  color?: string;
  /** The color in Sanity's picker (sanity-plugin-color-input). */
  colorValue?: SanityColor;
  /** The chosen option's value as JSON (PropOption.value). */
  enumValue?: string;
  /** An object's props. */
  fields?: SanityProp[];
  image?: { _type?: string; asset?: { _ref?: string } };
  imageUrl?: string;
  /** A list's items. */
  items?: SanityItem[];
  json?: string;
  key: string;
  kind: PropKind;
  link?: string;
  longText?: string;
  number?: number;
  options?: PropOption[];
  text?: string;
  title: string;
}

export const PROP_FIELDS = [
  "kind",
  "title",
  "options",
  "alt",
  "boolean",
  "color",
  "colorValue",
  "enumValue",
  "fields",
  "image",
  "imageUrl",
  "items",
  "json",
  "link",
  "longText",
  "number",
  "text",
] as const;

/**
 * Sanity refuses a document nested deeper than 20 attributes. A top-level
 * prop sits at depth 4 (components, a component, props, the prop); a group's
 * props sit 2 deeper (fields, the prop), a list item's 4 (items, the item,
 * fields, the prop); and a prop's own value can be 3 deeper again (an
 * image's asset reference). A group or list that would go past this is kept
 * whole as JSON instead, so it never stops the rest of the page syncing.
 */
const TOP_DEPTH = 4;
const MAX_DEPTH = 16;
const MAX_ITEMS = 100;
const CAMEL = /([a-z0-9])([A-Z])/g;

const isRecord = (value: unknown): value is Record<string, FramerValue> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** "footerLinks" reads "Footer links". */
const titleOf = (key: string) => {
  const words = key.replace(CAMEL, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const isImageValue = (value: unknown) =>
  isRecord(value) && typeof value.src === "string";

/** What a value is, when no control says. */
const kindOfValue = (value: FramerValue | undefined): PropKind | null => {
  if (typeof value === "string") {
    return "text";
  }
  if (typeof value === "number") {
    return "number";
  }
  if (typeof value === "boolean") {
    return "boolean";
  }
  if (Array.isArray(value)) {
    return "array";
  }
  if (isImageValue(value)) {
    return "image";
  }
  return isRecord(value) ? "object" : null;
};

/** What a control holds, as Sanity edits it; null for what isn't content. */
export const kindOf = (
  control: FramerControl | undefined,
  value: FramerValue | undefined
): PropKind | null => {
  switch (control?.type) {
    case "string":
    case "date":
      return "text";
    case "multilinestring":
      return "longText";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "color":
      return "color";
    case "enum":
      return control.options?.length ? "enum" : "text";
    case "image":
    case "responsiveimage":
      return "image";
    case "link":
    case "file":
      return "link";
    case "object":
      return "object";
    case "array":
      return "array";
    case "componentinstance":
    case "eventhandler":
    // A card's shader stack is design, made in the builder, not content.
    case "cardshader":
    // A card's slot holds page components, laid out in the builder.
    case "cardslot":
    // A card's Studio background is design too, made with the Studio.
    case "cardstudio":
      return null;
    default:
      // No control yet, or one the inspector draws specially (font, shader):
      // judged from the value.
      return kindOfValue(value);
  }
};

const optionsOf = (control: FramerControl | undefined): PropOption[] =>
  (control?.options ?? []).map((option, i) => ({
    _key: `o${i}`,
    title: control?.optionTitles?.[i] ?? String(option),
    value: JSON.stringify(option),
  }));

/** An image value (a URL, or a record with src and alt) as Sanity fields. */
const imageFields = (value: FramerValue): Partial<SanityProp> => {
  if (typeof value === "string") {
    return value ? { imageUrl: value } : {};
  }
  if (!isRecord(value)) {
    return {};
  }
  const { src, alt } = value;
  return {
    ...(typeof src === "string" && src ? { imageUrl: src } : {}),
    ...(typeof alt === "string" && alt ? { alt } : {}),
  };
};

/** A plain value as the Sanity field of its kind. */
const plainFields = (
  kind: PropKind,
  value: FramerValue | undefined,
  options: PropOption[] | undefined
): Partial<SanityProp> => {
  if (value === undefined || value === null) {
    return {};
  }
  switch (kind) {
    case "text":
    case "longText":
    case "link":
      return typeof value === "string" ? { [kind]: value } : {};
    case "color": {
      if (typeof value !== "string") {
        return {};
      }
      const picked = toSanityColor(value);
      return { color: value, ...(picked ? { colorValue: picked } : {}) };
    }
    case "number":
      return typeof value === "number" ? { number: value } : {};
    case "boolean":
      return typeof value === "boolean" ? { boolean: value } : {};
    case "enum": {
      const json = JSON.stringify(value);
      return options?.some((o) => o.value === json) ? { enumValue: json } : {};
    }
    case "image":
      return imageFields(value);
    default:
      return {};
  }
};

/** The props of an object, from its controls and its value. */
const objectFields = (
  controls: Record<string, FramerControl> | undefined,
  value: FramerValue | undefined,
  depth: number
): SanityProp[] => {
  const own = isRecord(value) ? value : {};
  const keys = [
    ...new Set([...Object.keys(controls ?? {}), ...Object.keys(own)]),
  ];
  return keys.flatMap((key) => {
    const control = controls?.[key];
    const prop = propDoc(
      key,
      control,
      own[key] ?? control?.defaultValue,
      depth
    );
    return prop ? [prop] : [];
  });
};

const itemDoc = (
  index: number,
  control: FramerControl | undefined,
  value: FramerValue,
  depth: number
): SanityItem => {
  const kind = kindOf(control, value);
  if (kind === "object") {
    return {
      _key: `i${index}`,
      _type: "framerItem",
      fields: objectFields(control?.controls, value, depth),
    };
  }
  const single = propDoc("value", control, value, depth);
  return {
    _key: `i${index}`,
    _type: "framerItem",
    fields: single ? [single] : [],
    scalar: true,
  };
};

/** One prop and everything inside it, as Sanity fields. */
export function propDoc(
  key: string,
  control: FramerControl | undefined,
  value: FramerValue | undefined,
  depth = TOP_DEPTH
): SanityProp | null {
  const found = kindOf(control, value);
  if (!found) {
    return null;
  }
  const nested = found === "object" || found === "array";
  const tooDeep = nested && depth + (found === "object" ? 2 : 4) > MAX_DEPTH;
  const kind: PropKind = tooDeep ? "json" : found;
  const base: SanityProp = {
    _key: key,
    _type: "framerProp",
    key,
    kind,
    title: control?.title || titleOf(key),
  };
  if (kind === "object") {
    return {
      ...base,
      fields: objectFields(control?.controls, value, depth + 2),
    };
  }
  if (kind === "array") {
    const list = Array.isArray(value) ? value.slice(0, MAX_ITEMS) : [];
    return {
      ...base,
      items: list.map((item, i) =>
        itemDoc(i, control?.control, item, depth + 4)
      ),
    };
  }
  if (kind === "json") {
    return value === undefined || value === null
      ? base
      : { ...base, json: JSON.stringify(value, null, 2) };
  }
  const options = kind === "enum" ? optionsOf(control) : undefined;
  return {
    ...base,
    ...(options ? { options } : {}),
    ...plainFields(kind, value, options),
  };
}

const parse = (json: string | undefined, current: FramerValue | undefined) => {
  try {
    return json === undefined ? undefined : (JSON.parse(json) as FramerValue);
  } catch {
    return current;
  }
};

/** An object's props written over what the builder holds. */
const objectValue = (
  fields: readonly SanityProp[] | undefined,
  current: FramerValue | undefined,
  source: Source
): Record<string, FramerValue> => {
  const out: Record<string, FramerValue> = isRecord(current)
    ? { ...current }
    : {};
  for (const field of fields ?? []) {
    const value = builderValueOf(field, out[field.key], source);
    // Sanity fills values in; a value it lacks is never taken away.
    if (value !== undefined) {
      out[field.key] = value;
    }
  }
  return out;
};

/** A color prop as CSS, from the picker when it holds one. */
const colorOf = (prop: SanityProp): string | undefined => {
  const picked = prop.colorValue ? fromSanityColor(prop.colorValue) : null;
  if (!picked) {
    return prop.color;
  }
  // The builder's own spelling, while it is still the same color.
  return prop.color && sameCssColor(prop.color, picked) ? prop.color : picked;
};

/** An image prop as the builder holds it: a URL, or a record with src. */
const imageOf = (
  prop: SanityProp,
  current: FramerValue | undefined,
  source: Source
): FramerValue | undefined => {
  const ref = prop.image?.asset?._ref;
  const src = (ref ? imageUrlOf(source, ref) : null) ?? prop.imageUrl;
  if (!src) {
    return;
  }
  return isRecord(current)
    ? { ...current, src, ...(prop.alt ? { alt: prop.alt } : {}) }
    : src;
};

/**
 * A Sanity prop as the builder value it stands for, given what the builder
 * holds now. Undefined when Sanity has no value; the caller then keeps what
 * the builder has, so a missing or unreadable value never erases one.
 */
export function builderValueOf(
  prop: SanityProp,
  current: FramerValue | undefined,
  source: Source
): FramerValue | undefined {
  switch (prop.kind) {
    case "text":
    case "longText":
    case "link":
      return prop[prop.kind];
    case "color":
      return colorOf(prop);
    case "number":
      return prop.number;
    case "boolean":
      return prop.boolean;
    case "enum":
      return parse(prop.enumValue, current);
    case "image":
      return imageOf(prop, current, source);
    case "object":
      return objectValue(prop.fields, current, source);
    case "array": {
      const was = Array.isArray(current) ? current : [];
      return (prop.items ?? []).flatMap((item, i): FramerValue[] => {
        if (!item.scalar) {
          return [objectValue(item.fields, was[i], source)];
        }
        const [single] = item.fields ?? [];
        const value = single
          ? builderValueOf(single, was[i], source)
          : undefined;
        const kept = value ?? was[i];
        return kept === undefined ? [] : [kept];
      });
    }
    case "json":
      return parse(prop.json, current) ?? current;
    default:
      // A kind this version doesn't know: leave the builder's value alone.
      return current;
  }
}

/** What a prop looks like, apart from its value: kinds, titles, choices. */
const shapeOf = (prop: SanityProp): unknown => [
  prop.kind,
  // A color stored before the picker gains one when the builder next syncs.
  prop.kind === "color" && prop.color ? Boolean(prop.colorValue) : null,
  prop.title,
  prop.options ?? [],
  (prop.fields ?? []).map(shapeOf),
];

/** Two props mean the same to the builder: no need to send either. */
export const sameProp = (a: SanityProp, b: SanityProp, source: Source) =>
  JSON.stringify(shapeOf(a)) === JSON.stringify(shapeOf(b)) &&
  JSON.stringify(builderValueOf(a, undefined, source) ?? null) ===
    JSON.stringify(builderValueOf(b, undefined, source) ?? null) &&
  (a.kind !== "image" || (a.alt ?? "") === (b.alt ?? ""));

/**
 * What to send so Sanity's prop `a` becomes the builder's `b`. Inside an
 * object only the props that changed are sent, so an edit made in Sanity to
 * another prop of the same object is kept.
 */
export const propChanges = (
  id: string,
  base: string,
  a: SanityProp,
  b: SanityProp,
  source: Source
): SanityMutation[] => {
  if (sameProp(a, b, source)) {
    return [];
  }
  if (a.kind === "object" && b.kind === "object" && a.title === b.title) {
    return keyedChanges(
      id,
      `${base}.fields`,
      a.fields ?? [],
      b.fields ?? [],
      (p, q, path) => propChanges(id, path, p, q, source)
    );
  }
  return fieldChanges(id, base, a, b, PROP_FIELDS);
};

const CONTROL_OF_KIND: Record<PropKind, string> = {
  array: "array",
  boolean: "boolean",
  color: "color",
  enum: "enum",
  image: "image",
  json: "object",
  link: "link",
  longText: "multilinestring",
  number: "number",
  object: "object",
  text: "string",
};

const optionValues = (prop: SanityProp) =>
  (prop.options ?? []).flatMap((option) => {
    try {
      const value = JSON.parse(option.value) as unknown;
      return ["string", "number", "boolean"].includes(typeof value)
        ? [{ title: option.title, value: value as string | number | boolean }]
        : [];
    } catch {
      return [];
    }
  });

/** Controls with every default taken out, at any depth. */
const withoutDefaults = (
  controls: Record<string, FramerControl>
): Record<string, FramerControl> =>
  Object.fromEntries(
    Object.entries(controls).map(([key, { defaultValue: _d, ...control }]) => [
      key,
      {
        ...control,
        ...(control.controls
          ? { controls: withoutDefaults(control.controls) }
          : {}),
        ...(control.control
          ? {
              control: withoutDefaults({ item: control.control }).item,
            }
          : {}),
      },
    ])
  );

/**
 * Props as the controls they came from, as Sanity last stored them: what
 * the sync goes by while a component hasn't loaded in the builder, so its
 * props keep their kinds rather than being guessed from their values.
 */
export function controlsFromProps(
  props: readonly SanityProp[] | undefined,
  source: Source
): Record<string, FramerControl> {
  const out: Record<string, FramerControl> = {};
  for (const prop of props ?? []) {
    const options = optionValues(prop);
    // What Sanity holds stands in for the default the component would give.
    const stored = builderValueOf(prop, undefined, source);
    const control: FramerControl = {
      ...(stored === undefined ? {} : { defaultValue: stored }),
      title: prop.title,
      type: CONTROL_OF_KIND[prop.kind] ?? "object",
      ...(options.length
        ? {
            options: options.map((o) => o.value),
            optionTitles: options.map((o) => o.title),
          }
        : {}),
    };
    if (prop.kind === "object") {
      control.controls = controlsFromProps(prop.fields, source);
    }
    const first = prop.items?.[0];
    if (prop.kind === "array" && first) {
      // The first item gives the items' shape, never their values: one
      // item's values are not a default for the others.
      const shape = withoutDefaults(controlsFromProps(first.fields, source));
      control.control = first.scalar
        ? shape.value
        : { controls: shape, type: "object" };
    }
    out[prop.key] = control;
  }
  return out;
}
