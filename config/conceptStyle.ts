import { cleanIcon } from "./conceptKinds.js";
import {
  type ConceptSlot,
  type ConceptSlotName,
  type ConceptSlots,
  hasSlots,
  mapChildren,
  SLOT_NAMES,
  SLOT_STYLE_FIELD_KEYS,
  SLOT_STYLE_FIELDS,
  type SlotStyleProp,
  slotStyleProp,
} from "./conceptSlots.js";

import {
  type ConceptCellLook,
  type ConceptTable,
  type ConceptTableBorders,
  type ConceptTableColumn,
  type ConceptTableHeader,
  cellStyleKinds,
  cleanTable,
  tableOf,
} from "./conceptTable.js";
import { cleanTooltip } from "./conceptTooltip.js";
import { newItemId } from "./proposal.js";
import type { ReviewDoc } from "./review.js";
import {
  CONCEPT_STYLE_KEYS,
  type ConceptStyleKey,
  cleanElement,
  ELEMENT_STYLE_KEYS,
  joinCardText,
  PANEL_HEADER_STYLE_KEYS,
  type ReviewConcept,
  type ReviewConceptElement,
  type ReviewConceptElementKind,
  STYLE_ID,
} from "./reviewConcept.js";

/**
 * Brand kit component styles: a button, badge, card or table styled once in
 * the kit and followed by every concept element that picks it.
 *
 * Linked, not copied. An element stores the style's id and the settings it
 * has changed itself (`overrides`); everything else is read from the style
 * whenever the element is drawn. The element also keeps its own values, so a
 * deleted style or kit leaves it looking as it last did rather than broken.
 *
 * The server applies the kit's styles when it sends a review (the public page
 * can't read kits) and the editor to its preview: a change shows everywhere.
 */

type ElementStyleKey = (typeof ELEMENT_STYLE_KEYS)[number];

export type ConceptStyleLook = Partial<
  Pick<ReviewConceptElement, ElementStyleKey>
> & {
  /**
   * A panel's or card's starting items (header, body, footer, close), set in
   * the kit. A new element made from the style starts with them; one that
   * already follows the style keeps its own, since they are its content.
   */
  contents?: ConceptSlots;
  /** Default body copy for a new card. Its title comes from the style name. */
  cardBody?: string;
  groupContents?: ReviewConceptElement["group"];
  tableContents?: Pick<ConceptTable, "columns" | "rows" | "icons">;
  tableBorders?: ConceptTableBorders;
  tableHeader?: ConceptTableHeader;
};

/** A component prop exposed to the instance editors. */
export type ConceptStyleProp =
  | "title"
  | "body"
  | "text"
  | "placeholder"
  | "options"
  | "inputType"
  | "checked"
  | "direction"
  | "progress"
  | "progressCount"
  | "toastAction"
  | "toastClose"
  | "tableContents"
  | "headerText"
  | SlotStyleProp
  | ConceptStyleKey;

export interface ConceptStyle {
  id: string;
  kind: ReviewConceptElementKind;
  look: ConceptStyleLook;
  name: string;
  /** Props an instance may change; slots and their contents remain available. */
  overridableProps?: ConceptStyleProp[];
}

export const MAX_CONCEPT_STYLES = 256;
/** These settings keep the element's value when a style leaves them unset. */
const INHERIT_IF_SET = new Set<ConceptStyleKey>([
  "iconColor",
  "iconSize",
  "background",
  "color",
  "tooltip",
  "fontFamily",
  "fontSize",
  "fontWeight",
  "lineHeight",
  "paddingX",
  "paddingY",
  "radius",
]);
const ICON_CHOICES = [
  ["iconName", "iconSvg"],
  ["iconEndName", "iconEndSvg"],
  ["summaryIconName", "summaryIconSvg"],
] as const;

function instanceProp(key: ConceptStyleProp): ConceptStyleProp {
  return ICON_CHOICES.find(([, drawing]) => key === drawing)?.[0] ?? key;
}
/** One choice each, kept or overridden whole. */
const LINKED_KEYS = [
  new Set<ConceptStyleKey>(["fontFamily", "fontId", "fontRef", "fontVar"]),
  ...ICON_CHOICES.map((pair) => new Set<ConceptStyleKey>(pair)),
];
const MAX_STYLE_NAME = 60;

/** Only content or behaviour that makes sense to vary per instance. */
const ICON_PROPS: readonly ConceptStyleProp[] = [
  "iconName",
  "iconEndName",
  "iconSize",
  "iconColor",
];
const BUTTON_PROPS: readonly ConceptStyleProp[] = ["text", ...ICON_PROPS];
const KIND_COMPONENT_PROPS: Record<
  ReviewConceptElementKind,
  readonly ConceptStyleProp[]
> = {
  accordion: [
    "text",
    "accordionExpanded",
    "iconName",
    "iconSize",
    "iconColor",
    "summaryIconName",
  ],
  alert: ["text", "toastAction", "toastClose", ...ICON_PROPS],
  avatar: ["avatarUrl", "avatarInitials"],
  badge: BUTTON_PROPS,
  button: BUTTON_PROPS,
  buttonGroup: ["selected"],
  canvas: [],
  card: [
    "title",
    "body",
    "text",
    "bodySize",
    "titleWeight",
    "fullHeight",
    "dividers",
    "iconName",
    "iconSize",
    "iconColor",
  ],
  checkbox: ["text", "checked", "accentColor", "checkSize"],
  dialog: ["text"],
  divider: [],
  group: [],
  icon: ["iconName", "iconSize", "iconColor"],
  input: ["text"],
  label: ["text"],
  link: ["text"],
  logo: ["logoUrl", "logoHeight"],
  menu: ["text", "menuLook", "options"],
  navbar: [],
  orderedList: ["text"],
  panel: [
    "headerText",
    ...PANEL_HEADER_STYLE_KEYS,
    "direction",
    "panelToggleSide",
  ],
  progress: [
    "text",
    "barHeight",
    "accentColor",
    "showValue",
    "progress",
    "progressCount",
  ],
  select: ["text"],
  shader: [],
  skeleton: ["text"],
  table: ["tableBorders", "tableHeader", "tableContents"],
  tabs: ["text", "tabLook", "options"],
  tag: BUTTON_PROPS,
  text: ["text"],
  textarea: ["text"],
  toast: ["text", "toastAction", "toastClose"],
  tooltip: ["text"],
  upload: ["text"],
};

const SLOT_NAMES_BY_KIND: Partial<
  Record<
    ReviewConceptElementKind,
    readonly ("header" | "body" | "footer" | "hide")[]
  >
> = {
  accordion: ["header", "body"],
  card: ["header", "body", "footer"],
  navbar: ["header", "body", "footer"],
  panel: ["header", "body", "footer", "hide"],
};

/** Props a custom component of this kind can offer to an instance. */
export const componentPropOptionsForKind = (
  kind: ReviewConceptElementKind
): ConceptStyleProp[] => [
  ...KIND_COMPONENT_PROPS[kind],
  "flex",
  ...(kind === "tooltip" ? [] : (["tooltip"] as const)), // any but a tooltip
  ...(SLOT_NAMES_BY_KIND[kind] ?? []).flatMap((slot) =>
    SLOT_STYLE_FIELDS.filter(
      (field) => field !== "flex" || kind === "navbar"
    ).map((field) => slotStyleProp(slot, field))
  ),
];

/** Props a kit style may expose on an instance. */
export const componentPropOptionsOf = (
  style: ConceptStyle
): ConceptStyleProp[] => componentPropOptionsForKind(style.kind);

/** Props shown as editable controls on an instance. */
export const componentPropsOf = (style: ConceptStyle): ConceptStyleProp[] => [
  ...new Set(style.overridableProps?.map(instanceProp)),
];

/** An element's look: the part a style holds. */
export const lookOf = (element: ReviewConceptElement): ConceptStyleLook => {
  const look: Record<string, unknown> = {};
  for (const key of ELEMENT_STYLE_KEYS) {
    if (element[key] !== undefined) {
      look[key] = element[key];
    }
  }
  return {
    ...(look as ConceptStyleLook),
    ...(element.table?.borders ? { tableBorders: element.table.borders } : {}),
    ...(element.table?.header ? { tableHeader: element.table.header } : {}),
  };
};

/** A style, checked as an element is (cleanElement): nothing more. */
const cleanStyle = (value: unknown): ConceptStyle | null => {
  const raw = (value ?? {}) as Partial<ConceptStyle>;
  if (typeof raw.id !== "string" || !STYLE_ID.test(raw.id)) {
    return null;
  }
  const look = (raw.look ?? {}) as ConceptStyleLook;
  const element = cleanElement({
    ...look,
    group: look.groupContents,
    kind: raw.kind,
    slots: look.contents,
    // A table's borders and header are checked by the table's own rules.
    table: {
      borders: look.tableBorders,
      columns: [{ kind: "text", label: "Sample" }],
      header: look.tableHeader,
      rows: [],
    },
  });
  const table = element.kind === "table" && cleanTable(look.tableContents);
  const tableContents = table
    ? {
        columns: table.columns,
        rows: table.rows,
        ...(table.icons ? { icons: table.icons } : {}),
      }
    : undefined;
  const name =
    typeof raw.name === "string"
      ? raw.name.trim().slice(0, MAX_STYLE_NAME)
      : "";
  const cleaned = lookOf(element);
  // A standalone icon element defaults to a star. A style can leave it unset.
  const { iconName: _name, iconSvg: _svg, ...iconless } = cleaned;
  const contents =
    look.contents && hasSlots(element.kind) && element.slots
      ? { contents: element.slots }
      : {};
  const cleanedLook = {
    ...(look.iconName ? cleaned : iconless),
    ...contents,
    ...(element.kind === "card" &&
      typeof look.cardBody === "string" && {
        cardBody: look.cardBody.slice(0, 500),
      }),
    ...(look.groupContents && element.group
      ? { groupContents: element.group }
      : {}),
    ...(tableContents ? { tableContents } : {}),
  };
  const props = componentPropOptionsOf({
    id: raw.id,
    kind: element.kind,
    look: cleanedLook,
    name,
  });
  const cleanedProps = Array.isArray(raw.overridableProps)
    ? raw.overridableProps.map((key) =>
        element.kind === "panel" && key === "slideFrom"
          ? "direction"
          : instanceProp(key)
      )
    : [];
  const overridableProps = cleanedProps.filter(
    (key, index, all): key is ConceptStyleProp =>
      props.includes(key as ConceptStyleProp) && all.indexOf(key) === index
  );
  return {
    id: raw.id,
    kind: element.kind,
    look: cleanedLook,
    name: name || "Untitled",
    overridableProps,
  };
};

export const cleanConceptStyles = (value: unknown): ConceptStyle[] =>
  (Array.isArray(value) ? value : [])
    .map(cleanStyle)
    .filter((style): style is ConceptStyle => style !== null)
    .filter(
      (style, index, all) => all.findIndex((s) => s.id === style.id) === index
    )
    .slice(0, MAX_CONCEPT_STYLES);

const keepsOwnStyleSetting = (
  key: ConceptStyleKey,
  style: ConceptStyle
): boolean => INHERIT_IF_SET.has(key) && style.look[key] === undefined;

const applyTableStyle = (
  element: ReviewConceptElement,
  style: ConceptStyle,
  own: Set<ConceptStyleKey>,
  overridable: Set<ConceptStyleProp>
): ReviewConceptElement => {
  if (element.kind !== "table") {
    return element;
  }
  const table = tableOf(element);
  const borders =
    own.has("tableBorders") && overridable.has("tableBorders")
      ? table.borders
      : style.look.tableBorders;
  const header =
    own.has("tableHeader") && overridable.has("tableHeader")
      ? table.header
      : style.look.tableHeader;
  const { borders: _b, header: _h, ...rest } = table;
  element.table = {
    ...rest,
    ...(borders ? { borders } : {}),
    ...(header ? { header } : {}),
  };
  return element;
};

function withStyleIcons(
  element: ReviewConceptElement,
  look: ConceptStyleLook,
  own: Set<ConceptStyleKey>,
  overridable: Set<ConceptStyleProp>
) {
  const next: Record<string, unknown> = { ...element };
  // Resolve the name and artwork together. Older instances can have just one
  // override key, and a name-only kit icon must never reuse a different glyph.
  for (const [name, drawing] of ICON_CHOICES) {
    if (overridable.has(name) && (own.has(name) || own.has(drawing))) {
      continue;
    }
    if (Object.hasOwn(look, name)) {
      next[name] = look[name];
      next[drawing] =
        look[drawing] ??
        (element[name] === look[name] ? element[drawing] : undefined);
    }
  }
  return next;
}

/** The element as its style draws it, keeping the settings it set itself. */
export const applyConceptStyle = (
  element: ReviewConceptElement,
  styles: ConceptStyle[]
): ReviewConceptElement => {
  const style = styles.find((s) => s.id === element.styleId);
  if (!style || style.kind !== element.kind) {
    return element;
  }
  return applyLinkedStyle(element, style);
};

function applyLinkedStyle(
  element: ReviewConceptElement,
  style: ConceptStyle
): ReviewConceptElement {
  const own = new Set(element.overrides);
  const overridable = new Set(componentPropsOf(style));
  const next = withStyleIcons(element, style.look, own, overridable);
  for (const key of ELEMENT_STYLE_KEYS) {
    if (
      ICON_CHOICES.some(([name, drawing]) => key === name || key === drawing)
    ) {
      continue;
    }
    const ownProp =
      key === "slideFrom" && overridable.has("direction") ? "direction" : key;
    // A style that sets no icon, or (incomplete) no basic setting, leaves
    // the element's own; its unset border and shadow mean "none".
    if (
      !(
        (own.has(key) && (overridable.has(key) || overridable.has(ownProp))) ||
        keepsOwnStyleSetting(key, style)
      )
    ) {
      next[key] = style.look[key];
    }
  }
  const result = applyTableStyle(
    next as unknown as ReviewConceptElement,
    style,
    own,
    overridable
  );
  // A style's optional settings it does not set mean "none", not "leave".
  for (const key of Object.keys(result) as (keyof ReviewConceptElement)[]) {
    if (result[key] === undefined) {
      delete result[key];
    }
  }
  return result;
}

/** The part of a badge or button style a table cell draws with. */
export const cellLookOf = (look: ConceptStyleLook): ConceptCellLook => ({
  ...cleanIcon("button", look),
  ...(look.accentColor && { accentColor: look.accentColor }),
  ...(look.barHeight !== undefined && { barHeight: look.barHeight }),
  ...(look.showValue !== undefined && { showValue: look.showValue }),
  background: look.background,
  borderColor: look.borderColor,
  borderWidth: look.borderColor ? look.borderWidth : 0,
  color: look.color,
  fontSize: look.fontSize,
  fontWeight: look.fontWeight,
  lineHeight: look.lineHeight,
  paddingX: look.paddingX,
  paddingY: look.paddingY,
  radius: look.radius,
  shadow: look.shadow,
});

/** A column's `styleId` when it was set to its own color on purpose. */
export const CUSTOM_CELL_STYLE = "custom";

/**
 * The kit style a tag, chip or button column draws with: the one it picked,
 * or — when it picked none — the kit's first style of that kind. A table
 * made by hand, by a starter or by an agent then wears the brand's badges
 * without anyone linking each column. Only an explicit "Custom" opts out.
 */
export const columnStyleOf = (
  column: ConceptTableColumn,
  styles: ConceptStyle[]
): ConceptStyle | undefined => {
  const kinds = cellStyleKinds(column.kind);
  if (column.styleId) {
    return styles.find(
      (s) =>
        s.id === column.styleId &&
        column.styleId !== CUSTOM_CELL_STYLE &&
        kinds.includes(s.kind)
    );
  }
  for (const kind of kinds) {
    const style = styles.find((s) => s.kind === kind);
    if (style) {
      return style;
    }
  }
  return undefined;
};

/**
 * A table's tag, chip and button columns, each given its kit style's current
 * look. A style that is gone leaves the column's last look in place.
 */
export const applyColumnStyles = (
  element: ReviewConceptElement,
  styles: ConceptStyle[]
): ReviewConceptElement => {
  if (!element.table || styles.length === 0) {
    return element;
  }
  const columns = element.table.columns.map((column) => {
    const style = columnStyleOf(column, styles);
    const cells =
      column.cells &&
      Object.fromEntries(
        Object.entries(column.cells).map(([row, cell]) => {
          const linked =
            cell.styleId &&
            columnStyleOf({ ...column, styleId: cell.styleId }, styles);
          return [
            row,
            linked ? { ...cell, look: cellLookOf(linked.look) } : cell,
          ];
        })
      );
    return {
      ...column,
      ...(style && { look: cellLookOf(style.look) }),
      ...(cells && { cells }),
    };
  });
  return { ...element, table: { ...element.table, columns } };
};

const slotWithStyle = (
  name: (typeof SLOT_NAMES)[number],
  current: ConceptSlot | undefined,
  template: ConceptSlot,
  props: Set<ConceptStyleProp>,
  overrides: ReviewConceptElement["slotOverrides"]
): ConceptSlot => {
  const merged: Record<string, unknown> = {
    ...current,
    ...template,
    elements: current?.elements ?? template.elements,
  };
  for (const field of SLOT_STYLE_FIELDS) {
    const key = slotStyleProp(name, field);
    const ownKey = SLOT_STYLE_FIELD_KEYS[field];
    const keepOwn = props.has(key) && overrides?.[name]?.includes(field);
    const source = keepOwn ? current : template;
    if (field === "alignment") {
      merged.justify = source?.justify;
    }
    if (source?.[ownKey] === undefined) {
      delete merged[ownKey];
    } else {
      merged[ownKey] = source[ownKey];
    }
  }
  if (current) {
    merged.elements = current.elements.map((child, index) => {
      const templateChild = template.elements[index];
      if (
        child.styleId ||
        !templateChild?.styleId ||
        child.kind !== templateChild.kind
      ) {
        return child;
      }
      return { ...child, styleId: templateChild.styleId };
    });
  }
  return merged as unknown as ConceptSlot;
};

const slotsWithStyle = (
  current: ReviewConceptElement["slots"],
  template: ConceptSlots,
  style: ConceptStyle,
  overrides: ReviewConceptElement["slotOverrides"]
): ReviewConceptElement["slots"] => {
  const props = new Set(componentPropsOf(style));
  return Object.fromEntries(
    SLOT_NAMES.flatMap((name) => {
      const templateSlot = template[name];
      const currentSlot = current?.[name];
      if (!templateSlot) {
        return currentSlot ? [[name, currentSlot]] : [];
      }
      return [
        [
          name,
          slotWithStyle(name, currentSlot, templateSlot, props, overrides),
        ],
      ];
    })
  ) as ReviewConceptElement["slots"];
};

const slotOverridesFromChange = (
  element: ReviewConceptElement,
  patch: Partial<ReviewConceptElement>
): ReviewConceptElement["slotOverrides"] => {
  if (!patch.slots) {
    return undefined;
  }
  const nextOverrides = { ...element.slotOverrides };
  let changed = false;
  for (const name of SLOT_NAMES) {
    const next = patch.slots[name];
    if (!next) {
      continue;
    }
    const previous = element.slots?.[name];
    const fields = SLOT_STYLE_FIELDS.filter((field) => {
      const key = SLOT_STYLE_FIELD_KEYS[field];
      return (
        (key in next && !same(next[key], previous?.[key])) ||
        (field === "alignment" &&
          "justify" in next &&
          next.justify !== previous?.justify)
      );
    });
    if (fields.length === 0) {
      continue;
    }
    nextOverrides[name] = [
      ...new Set([...(nextOverrides[name] ?? []), ...fields]),
    ];
    changed = true;
  }
  return changed ? nextOverrides : undefined;
};

/** Resolve the values authored on this child as defaults of the containing style.
 * An instance can still override only the props exposed by the child's own style. */
function composedStyle(
  style: ConceptStyle,
  template?: ReviewConceptElement
): ConceptStyle {
  if (
    template?.styleId !== style.id ||
    !(template.overrides?.length || template.slotOverrides)
  ) {
    return style;
  }
  const look = lookOf(template);
  const settings = Object.fromEntries(
    (template.overrides ?? []).map((key) => [key, look[key]])
  );
  const contents = { ...style.look.contents };
  for (const name of SLOT_NAMES) {
    const fields = template.slotOverrides?.[name];
    const slot = template.slots?.[name];
    if (slot && fields?.length) {
      const keys = fields.flatMap((field) =>
        field === "alignment"
          ? (["align", "justify"] as const)
          : [SLOT_STYLE_FIELD_KEYS[field]]
      );
      contents[name] = {
        ...contents[name],
        elements: contents[name]?.elements ?? [],
        ...Object.fromEntries(keys.map((key) => [key, slot[key]])),
      };
    }
  }
  return {
    ...style,
    look: {
      ...style.look,
      ...settings,
      ...(Object.keys(contents).length && { contents }),
    },
  };
}

function matchingChild(
  children: ReviewConceptElement[] | undefined,
  child: ReviewConceptElement,
  index: number
) {
  if (!children) {
    return;
  }
  const exact =
    children.find((item) => item.id === child.id) ??
    children.find((item) => item.id === child.templateChildId);
  if (exact || child.templateChildId) {
    return exact;
  }
  // Older placements used fresh ids without a reference to their kit child.
  const candidate = children[index];
  return candidate?.kind === child.kind && candidate.styleId === child.styleId
    ? candidate
    : undefined;
}

function childTemplates(
  child: ReviewConceptElement,
  index: number,
  slot: ConceptSlotName | "group",
  parents: ReviewConceptElement[],
  style?: ConceptStyle
) {
  const matches: ReviewConceptElement[] = [];
  let source = child;
  // Follow the copied child's identity back through each containing kit style.
  for (const parent of parents) {
    const holder = slot === "group" ? parent.group : parent.slots?.[slot];
    const match = matchingChild(holder?.elements, source, index);
    if (match) {
      matches.push(match);
      source = match;
    }
  }
  const base =
    slot === "group" ? style?.look.groupContents : style?.look.contents?.[slot];
  const match = matchingChild(base?.elements, source, index);
  if (match) {
    matches.push(match);
  }
  return matches;
}

/** Apply linked styles from the innermost kit component out to its placement. */
export const styleElement = (
  element: ReviewConceptElement,
  styles: ConceptStyle[],
  templates: ReviewConceptElement[] = []
): ReviewConceptElement => {
  const linked = styles.find(
    (style) => style.id === element.styleId && style.kind === element.kind
  );
  const componentStyle =
    linked &&
    templates.reduceRight(
      (style, template) => composedStyle(style, template),
      linked
    );
  let styled = applyColumnStyles(
    componentStyle ? applyLinkedStyle(element, componentStyle) : element,
    styles
  );
  // A composite style supplies the default child styles as well as its own
  // look. Keep the instance's content, but let matching unlinked children
  // follow the child styles chosen in the kit.
  const templateSlots = componentStyle?.look.contents;
  if (componentStyle && templateSlots) {
    styled = {
      ...styled,
      slots: slotsWithStyle(
        styled.slots,
        templateSlots,
        componentStyle,
        styled.slotOverrides
      ),
    };
  }
  const { tooltip } = styled;
  const tooltipStyle =
    tooltip?.styleId &&
    styles.find(
      (style) => style.id === tooltip.styleId && style.kind === "tooltip"
    );
  if (tooltip && tooltipStyle) {
    styled = {
      ...styled,
      tooltip: cleanTooltip({
        ...tooltip,
        look: { ...tooltip.look, ...tooltipStyle.look },
      }),
    };
  }
  return styled.slots || styled.group
    ? mapChildren(styled, (child, index, slot) =>
        styleElement(
          child,
          styles,
          childTemplates(child, index, slot, templates, linked)
        )
      )
    : styled;
};

/** Every element of every concept, as its style draws it. */
export const applyConceptStyles = (
  concepts: ReviewConcept[],
  styles: ConceptStyle[]
): ReviewConcept[] =>
  styles.length === 0
    ? concepts
    : concepts.map((concept) => ({
        ...concept,
        elements: concept.elements.map((element) =>
          styleElement(element, styles)
        ),
        // A sequence's later steps are drawn from the same kit.
        ...(concept.steps
          ? {
              steps: concept.steps.map((step) => ({
                ...step,
                elements: step.elements.map((element) =>
                  styleElement(element, styles)
                ),
              })),
            }
          : {}),
      }));

const same = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * An edit to a linked element, with the style settings it changes added to
 * the element's overrides, so the style stops setting them.
 */
export const withOverrides = (
  element: ReviewConceptElement,
  patch: Partial<ReviewConceptElement>
): Partial<ReviewConceptElement> => {
  if (!element.styleId) {
    return patch;
  }
  const slotOverrides = slotOverridesFromChange(element, patch);
  const changed: ConceptStyleKey[] = ELEMENT_STYLE_KEYS.filter(
    (key) => key in patch && !same(patch[key], element[key])
  );
  // A typeface (three keys) and an icon (name and drawing) are each one
  // choice: an element keeps all of it as its own, or none.
  for (const group of LINKED_KEYS) {
    if (changed.some((key) => group.has(key))) {
      for (const key of group) {
        if (!changed.includes(key)) {
          changed.push(key);
        }
      }
    }
  }
  if (patch.table) {
    if (!same(patch.table.borders, element.table?.borders)) {
      changed.push("tableBorders");
    }
    if (!same(patch.table.header, element.table?.header)) {
      changed.push("tableHeader");
    }
  }
  if (changed.length === 0) {
    return slotOverrides ? { ...patch, slotOverrides } : patch;
  }
  const overrides = CONCEPT_STYLE_KEYS.filter(
    (key) => element.overrides?.includes(key) || changed.includes(key)
  );
  return {
    ...patch,
    overrides,
    ...(slotOverrides ? { slotOverrides } : {}),
  };
};

/** The element and everything in its slots and group, each with a new id. */
const withNewIds = (element: ReviewConceptElement): ReviewConceptElement =>
  mapChildren(
    {
      ...element,
      id: newItemId(),
      overrides: undefined,
      slotOverrides: undefined,
      templateChildId: element.id,
    },
    withNewIds
  );

/**
 * A new element made from a style: its look, and the starting items the kit
 * set for it, each with its own id so two panels never share one.
 */
export const fromStyle = (
  element: ReviewConceptElement,
  style: ConceptStyle
): ReviewConceptElement => {
  const linked = linkStyle(
    style.kind === "table" && style.look.tableContents
      ? { ...element, table: style.look.tableContents }
      : element,
    style
  );
  const name = style.name.trim();
  const usesPlaceholder =
    style.kind === "input" ||
    style.kind === "select" ||
    style.kind === "textarea";
  const named = name
    ? {
        ...linked,
        ...(usesPlaceholder ? { placeholder: name } : {}),
        text:
          style.kind === "card" || style.kind === "alert"
            ? joinCardText(name, style.look.cardBody ?? "")
            : name,
      }
    : linked;
  if (style.kind === "group" && style.look.groupContents) {
    return mapChildren(
      { ...named, group: style.look.groupContents },
      withNewIds
    );
  }
  const { contents } = style.look;
  return contents && hasSlots(style.kind)
    ? mapChildren({ ...named, slots: contents }, withNewIds)
    : named;
};

/** Follows a style from now on: its look, and no settings of its own. */
export const linkStyle = (
  element: ReviewConceptElement,
  style: ConceptStyle | null
): ReviewConceptElement => {
  const {
    templateChildId: _templateChildId,
    overrides: _overrides,
    slotOverrides: _slotOverrides,
    styleId: _styleId,
    ...rest
  } = element;
  return style
    ? applyConceptStyle({ ...rest, styleId: style.id }, [style])
    : rest;
};

/** A review document with every concept, on every screen, styled. */
export const applyReviewStyles = (
  doc: ReviewDoc,
  styles: ConceptStyle[],
  kitId?: string | null
): ReviewDoc =>
  styles.length === 0
    ? doc
    : {
        ...doc,
        concepts: applyConceptStyles(doc.concepts, styles),
        screens: doc.screens.map((screen) => ({
          ...screen,
          ...(screen.pageDesign &&
          screen.pageDesign.kitId !== null &&
          screen.pageDesign.kitId === kitId
            ? {
                pageDesign: {
                  ...screen.pageDesign,
                  concept:
                    applyConceptStyles(
                      [screen.pageDesign.concept],
                      styles
                    )[0] ?? screen.pageDesign.concept,
                },
              }
            : {}),
          pins: screen.pins.map((pin) =>
            pin.concepts
              ? { ...pin, concepts: applyConceptStyles(pin.concepts, styles) }
              : pin
          ),
        })),
      };
