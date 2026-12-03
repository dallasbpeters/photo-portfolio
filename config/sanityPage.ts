import { mapChildren } from "./conceptSlots.js";
import { stepsOf } from "./conceptSteps.js";
import type {
  FramerComponent,
  FramerControl,
  FramerValue,
} from "./framerComponent.js";
import type { PageDesign } from "./pageDesign.js";
import type { ReviewConceptElement } from "./reviewConcept.js";
import { imageUrlOf, type SanitySource } from "./sanityCms.js";

/**
 * A site page's content in Sanity: one `sitePage` document per page frame,
 * holding every content section and every Framer component's props. The
 * builder owns the structure (which sections and components a page has);
 * either side may change the words, pictures and settings.
 *
 * - Builder to Sanity: `pageMutations` sends only what changed in the
 *   builder since the last sync, so an edit made in Sanity meanwhile is kept.
 * - Sanity to builder: `applySitePage` writes Sanity's values onto the page.
 *
 * Props are stored generically (key, kind, a value field per kind), so a
 * newly pasted Framer component reaches Sanity with no schema change.
 *
 * Shared by the browser and the server, so it uses no browser or Node globals.
 */

export const SITE_PAGE_TYPE = "sitePage";

export type PropKind =
  | "text"
  | "longText"
  | "number"
  | "boolean"
  | "color"
  | "enum"
  | "image"
  | "link"
  | "json";

export interface PropOption {
  _key: string;
  title: string;
  /** The option's value as JSON, so numbers and booleans survive. */
  value: string;
}

export interface SanityProp {
  _key: string;
  _type: "framerProp";
  alt?: string;
  boolean?: boolean;
  color?: string;
  /** The chosen option's value as JSON (PropOption.value). */
  enumValue?: string;
  image?: { _type?: string; asset?: { _ref?: string } };
  imageUrl?: string;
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

export interface SanityComponent {
  _key: string;
  _type: "framerComponent";
  name: string;
  /** Sanity drops an empty array, so a fetched component may have none. */
  props?: SanityProp[];
  url: string;
}

export interface SanitySection {
  _key: string;
  _type: "pageSection";
  body?: string;
  eyebrow?: string;
  heading?: string;
  href?: string;
  linkLabel?: string;
  placement: string;
}

export interface SitePageDoc {
  _id: string;
  _type: typeof SITE_PAGE_TYPE;
  boardId: string;
  /** Sanity drops an empty array, so a fetched page may have none. */
  components?: SanityComponent[];
  frameId: string;
  sections?: SanitySection[];
  slug: string;
  title: string;
}

const VALUE_FIELDS = [
  "alt",
  "boolean",
  "color",
  "enumValue",
  "image",
  "imageUrl",
  "json",
  "link",
  "longText",
  "number",
  "text",
] as const;
const SECTION_FIELDS = [
  "eyebrow",
  "heading",
  "body",
  "linkLabel",
  "href",
] as const;
const SAFE_ID = /[^a-zA-Z0-9_-]/g;

/** The page's document id: one per board frame, and only that board's. */
export const sitePageId = (boardId: string, frameId: string) =>
  `sitePage-${boardId}-${frameId}`.replace(SAFE_ID, "_");

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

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
    case "componentinstance":
    case "eventhandler":
      return null;
    case undefined:
      break;
    default:
      return "json";
  }
  // No controls yet (the component hasn't loaded): judged from the value.
  if (typeof value === "string") {
    return "text";
  }
  if (typeof value === "number") {
    return "number";
  }
  if (typeof value === "boolean") {
    return "boolean";
  }
  return value === undefined || value === null ? null : "json";
};

/** An image value (a URL, or a record with src and alt) as Sanity fields. */
const imageFieldsOf = (value: FramerValue): Partial<SanityProp> => {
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

/** A builder value as the Sanity fields of its kind. */
const fieldsOf = (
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
    case "color":
    case "link":
      return typeof value === "string" ? { [kind]: value } : {};
    case "number":
      return typeof value === "number" ? { number: value } : {};
    case "boolean":
      return typeof value === "boolean" ? { boolean: value } : {};
    case "enum": {
      const json = JSON.stringify(value);
      return options?.some((o) => o.value === json) ? { enumValue: json } : {};
    }
    case "image":
      return imageFieldsOf(value);
    default:
      return { json: JSON.stringify(value, null, 2) };
  }
};

/**
 * A Sanity prop as the builder value it stands for, given what the builder
 * holds now. Undefined when Sanity has no value: the component's default.
 */
export const builderValueOf = (
  prop: SanityProp,
  current: FramerValue | undefined,
  source: Pick<SanitySource, "dataset" | "projectId">
): FramerValue | undefined => {
  switch (prop.kind) {
    case "text":
    case "longText":
    case "color":
    case "link":
      return prop[prop.kind];
    case "number":
      return prop.number;
    case "boolean":
      return prop.boolean;
    case "enum":
      try {
        return prop.enumValue === undefined
          ? undefined
          : (JSON.parse(prop.enumValue) as FramerValue);
      } catch {
        return current;
      }
    case "image": {
      const ref = prop.image?.asset?._ref;
      const src = (ref ? imageUrlOf(source, ref) : null) ?? prop.imageUrl;
      if (!src) {
        return undefined;
      }
      return isRecord(current)
        ? {
            ...current,
            src,
            ...(prop.alt ? { alt: prop.alt } : {}),
          }
        : src;
    }
    default:
      try {
        return prop.json === undefined
          ? undefined
          : (JSON.parse(prop.json) as FramerValue);
      } catch {
        return current;
      }
  }
};

const optionsOf = (control: FramerControl | undefined): PropOption[] =>
  (control?.options ?? []).map((option, i) => ({
    _key: `o${i}`,
    title: control?.optionTitles?.[i] ?? String(option),
    value: JSON.stringify(option),
  }));

const CONTROL_OF_KIND: Record<PropKind, string> = {
  boolean: "boolean",
  color: "color",
  enum: "enum",
  image: "image",
  json: "object",
  link: "link",
  longText: "multilinestring",
  number: "number",
  text: "string",
};

/**
 * A component's controls as Sanity last stored them: what the sync goes by
 * while the component hasn't loaded in the builder, so its props keep their
 * kinds rather than being guessed from their values.
 */
export const controlsFromDoc = (
  component: SanityComponent | undefined,
  source: Pick<SanitySource, "dataset" | "projectId">
): Record<string, FramerControl> | undefined => {
  if (!component?.props?.length) {
    return;
  }
  const out: Record<string, FramerControl> = {};
  for (const prop of component.props) {
    const options = (prop.options ?? []).flatMap((option) => {
      try {
        const value = JSON.parse(option.value) as unknown;
        return ["string", "number", "boolean"].includes(typeof value)
          ? [{ title: option.title, value: value as string | number | boolean }]
          : [];
      } catch {
        return [];
      }
    });
    // What Sanity holds stands in for the default the component would give.
    const stored = builderValueOf(prop, undefined, source);
    out[prop.key] = {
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
  }
  return out;
};

const componentDoc = (
  element: ReviewConceptElement,
  framer: FramerComponent,
  controls: Record<string, FramerControl> | undefined
): SanityComponent => {
  const keys = [
    ...new Set([...Object.keys(controls ?? {}), ...Object.keys(framer.props)]),
  ];
  const props = keys.flatMap((key): SanityProp[] => {
    const control = controls?.[key];
    const value = framer.props[key] ?? control?.defaultValue;
    const kind = kindOf(control, value);
    if (!kind) {
      return [];
    }
    const options = kind === "enum" ? optionsOf(control) : undefined;
    return [
      {
        _key: key,
        _type: "framerProp",
        key,
        kind,
        title: control?.title || key,
        ...(options ? { options } : {}),
        ...fieldsOf(kind, value, options),
      },
    ];
  });
  return {
    _key: element.id,
    _type: "framerComponent",
    name: element.text || framer.name,
    props,
    url: framer.url,
  };
};

const allElements = (page: PageDesign): ReviewConceptElement[] => {
  const out: ReviewConceptElement[] = [];
  const visit = (element: ReviewConceptElement): ReviewConceptElement => {
    out.push(element);
    return mapChildren(element, visit);
  };
  for (const step of stepsOf(page.concept)) {
    step.elements.map(visit);
  }
  return out;
};

/** The page as its Sanity document. `controlsOf` gives each Framer layer's. */
export const sitePageDoc = (
  boardId: string,
  frameId: string,
  page: PageDesign,
  controlsOf: (elementId: string) => Record<string, FramerControl> | undefined
): SitePageDoc => {
  const seen = new Set<string>();
  const components = allElements(page).flatMap((element) => {
    if (
      !(element.kind === "framer" && element.framer) ||
      seen.has(element.id)
    ) {
      return [];
    }
    seen.add(element.id);
    return [componentDoc(element, element.framer, controlsOf(element.id))];
  });
  return {
    _id: sitePageId(boardId, frameId),
    _type: SITE_PAGE_TYPE,
    boardId,
    components,
    frameId,
    sections: (page.sections ?? []).map((section) => {
      const doc: SanitySection = {
        _key: section.id,
        _type: "pageSection",
        placement: section.placement,
      };
      for (const field of SECTION_FIELDS) {
        if (section[field]) {
          doc[field] = section[field];
        }
      }
      return doc;
    }),
    slug: page.route?.slug ?? "",
    title: page.route?.title || page.concept.title || "Page",
  };
};

/* ------------------------------------------------------------ to Sanity */

export type SanityMutation = Record<string, unknown>;

const at = (key: string) => `[_key==${JSON.stringify(key)}]`;

const patch = (id: string, op: Record<string, unknown>): SanityMutation => ({
  patch: { id, ...op },
});

/** Two props mean the same to the builder: no need to send either. */
const sameProp = (
  a: SanityProp,
  b: SanityProp,
  source: Pick<SanitySource, "dataset" | "projectId">
) =>
  a.kind === b.kind &&
  a.title === b.title &&
  JSON.stringify(a.options ?? []) === JSON.stringify(b.options ?? []) &&
  JSON.stringify(builderValueOf(a, undefined, source) ?? null) ===
    JSON.stringify(builderValueOf(b, undefined, source) ?? null) &&
  (a.kind !== "image" || (a.alt ?? "") === (b.alt ?? ""));

/** The changes, one keyed array at a time: removed, changed, added. */
const keyedChanges = <T extends { _key: string }>(
  id: string,
  path: string,
  before: readonly T[],
  after: readonly T[],
  changed: (a: T, b: T, base: string) => SanityMutation[]
): SanityMutation[] => {
  const old = new Map(before.map((item) => [item._key, item]));
  const now = new Set(after.map((item) => item._key));
  const out: SanityMutation[] = [];
  for (const item of before) {
    if (!now.has(item._key)) {
      out.push(patch(id, { unset: [`${path}${at(item._key)}`] }));
    }
  }
  const added: T[] = [];
  for (const item of after) {
    const was = old.get(item._key);
    if (was) {
      out.push(...changed(was, item, `${path}${at(item._key)}`));
    } else {
      added.push(item);
    }
  }
  if (added.length) {
    out.push(
      patch(id, { setIfMissing: { [path]: [] } }),
      patch(id, { insert: { after: `${path}[-1]`, items: added } })
    );
  }
  return out;
};

/** Fields set to their new value, or unset when they have none. */
const fieldChanges = (
  id: string,
  base: string,
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  fields: readonly string[]
): SanityMutation[] => {
  const set: Record<string, unknown> = {};
  const unset: string[] = [];
  for (const field of fields) {
    if (JSON.stringify(before[field]) === JSON.stringify(after[field])) {
      continue;
    }
    // The document's own fields have no base path.
    const path = base ? `${base}.${field}` : field;
    if (after[field] === undefined) {
      unset.push(path);
    } else {
      set[path] = after[field];
    }
  }
  return [
    ...(Object.keys(set).length ? [patch(id, { set })] : []),
    ...(unset.length ? [patch(id, { unset })] : []),
  ];
};

/**
 * What to send Sanity so it holds `next`: a new document when there was
 * none, otherwise only what differs from `prev` (the last state both sides
 * agreed on). Empty when nothing changed.
 */
export const pageMutations = (
  prev: SitePageDoc | null,
  next: SitePageDoc,
  source: Pick<SanitySource, "dataset" | "projectId">
): SanityMutation[] => {
  if (!prev) {
    return [{ createIfNotExists: next }];
  }
  const id = next._id;
  const out = fieldChanges(
    id,
    "",
    prev as unknown as Record<string, unknown>,
    next as unknown as Record<string, unknown>,
    ["title", "slug"]
  );
  out.push(
    ...keyedChanges(
      id,
      "sections",
      prev.sections ?? [],
      next.sections ?? [],
      (a, b, base) =>
        fieldChanges(
          id,
          base,
          a as unknown as Record<string, unknown>,
          b as unknown as Record<string, unknown>,
          [...SECTION_FIELDS, "placement"]
        )
    ),
    ...keyedChanges(
      id,
      "components",
      prev.components ?? [],
      next.components ?? [],
      (a, b, base) => [
        ...fieldChanges(
          id,
          base,
          a as unknown as Record<string, unknown>,
          b as unknown as Record<string, unknown>,
          ["name", "url"]
        ),
        ...keyedChanges(
          id,
          `${base}.props`,
          a.props ?? [],
          b.props ?? [],
          (p, q, propBase) =>
            sameProp(p, q, source)
              ? []
              : fieldChanges(
                  id,
                  propBase,
                  p as unknown as Record<string, unknown>,
                  q as unknown as Record<string, unknown>,
                  ["kind", "title", "options", ...VALUE_FIELDS]
                )
        ),
      ]
    )
  );
  return out;
};
