import type { ComponentMotion } from "../../config/componentMotion.ts";
import type { NodeRole, SlotBehaviour } from "../../config/componentNodes.ts";
import { layoutStacks } from "../../config/stackLayout.ts";
import type { TextStyle } from "../../config/textStyle.ts";
import type { BoardItem } from "../../types.ts";
import { newItemId } from "../io/newItemId.ts";
import { healStacks } from "../stack/stackCommands.ts";
import { FIELDS_OF, fieldValue, withField } from "./fields.ts";

/**
 * Brand components, Figma style: a group of frame-editor layers saved with a
 * brand, placed on a board as ONE item (kind "component") that is drawn from
 * the component. The layers inside can't be touched from an instance; what an
 * instance may change is what the component exposes as properties: a layer's
 * text (an input) or one of its colors (a color picker). Change the
 * component and every instance changes, because each is drawn from it.
 */

export interface ComponentLayer {
  body: string | null;
  config: Record<string, unknown> | null;
  fontSize: number | null;
  height: number;
  imageUrl: string | null;
  kind: BoardItem["kind"];
  /** The layer's id within the component, stable across edits. */
  lid: string;
  rotation?: number;
  textStyle?: TextStyle | null;
  thumbUrl: string | null;
  width: number;
  /** From the component's top-left. */
  x: number;
  y: number;
}

export type PropField =
  | "background"
  | "body"
  | "color"
  | "fill"
  | "image"
  | "stroke"
  | "tint";

/** One layer's text or color that a property sets. */
export interface PropTarget {
  field: PropField;
  lid: string;
}

/**
 * Something an instance may set: a layer's text or one of its colors, and
 * any number of others that share it (`more`): one Color that recolors the
 * mark, the rule and the label together.
 */
export interface ComponentProp {
  field: PropField;
  id: string;
  lid: string;
  /** Other layers' fields set by the same value. */
  more?: PropTarget[];
  name: string;
  /** Whether copies of this component may change this value. */
  overridable?: boolean;
  /** Also an output port, when the property is a slot (componentNodes.ts). */
  port?: boolean;
  /** What it does on the board, making the component a node. */
  slot?: SlotBehaviour;
  type: "color" | "image" | "text";
}

/** Every layer field a property sets. */
export const targetsOf = (prop: ComponentProp): PropTarget[] => [
  { field: prop.field, lid: prop.lid },
  ...(prop.more ?? []),
];

/** Whether a property already sets this field of this layer. */
export const sets = (prop: ComponentProp, lid: string, field: PropField) =>
  targetsOf(prop).some((t) => t.lid === lid && t.field === field);

/** The type of value a field holds. */
export const typeOfField = (field: PropField): ComponentProp["type"] => {
  if (field === "body") {
    return "text";
  }
  return field === "image" ? "image" : "color";
};

export interface BrandComponent {
  height: number;
  id: string;
  kitId: string;
  layers: ComponentLayer[];
  name: string;
  /** Fields explicitly overridden on a page snapshot, keyed by layer ID and property. */
  pageFields?: string[];
  /** Where it sat in the frame it was made in, and that frame's size. */
  placement: {
    /**
     * 1 when its width and height are a canvas set in its editor (the W × H
     * in the title), rather than the box round its layers: it keeps that
     * size, and opens at it, with its layers where they were put inside it.
     */
    canvas?: number;
    frameHeight?: number;
    /** 1 when it is a frame saved to the Studio as a template (templates.ts). */
    template?: number;
    frameWidth?: number;
    /** States and the transition between them (config/componentMotion.ts). */
    motion?: ComponentMotion;
    /** The whiteboard node it is, if any (config/componentNodes.ts). */
    node?: NodeRole;
    x?: number;
    y?: number;
  };
  props: ComponentProp[];
  updatedAt: string;
  width: number;
}

export type Draft = Omit<BrandComponent, "id" | "kitId" | "updatedAt">;

export interface Instance {
  component: string;
  opacity?: number;
  props: Record<string, string>;
}

const bag = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;

export const instanceOf = (item: BoardItem): Instance | null => {
  const o = bag(item.config);
  if (item.kind !== "component" || typeof o?.component !== "string") {
    return null;
  }
  const props: Record<string, string> = {};
  for (const [k, v] of Object.entries(bag(o.props) ?? {})) {
    if (typeof v === "string") {
      props[k] = v;
    }
  }
  return {
    component: o.component,
    props,
    ...(typeof o.opacity === "number" ? { opacity: o.opacity } : {}),
  };
};

/** A property's value on an instance: its own, else the component's. */
export const propValue = (
  component: BrandComponent,
  prop: ComponentProp,
  values: Record<string, string>
): string => {
  const own = prop.overridable === false ? undefined : values[prop.id];
  if (own !== undefined) {
    return own;
  }
  const layer = component.layers.find((l) => l.lid === prop.lid);
  return (layer ? fieldValue(layer, prop.field) : undefined) ?? "";
};

/** The component's layers with an instance's property values applied. */
export const resolvedLayers = (
  component: BrandComponent,
  values: Record<string, string>
): ComponentLayer[] =>
  component.layers.map((layer) =>
    component.props
      .filter((p) => p.overridable !== false && values[p.id] !== undefined)
      .flatMap((p) =>
        targetsOf(p)
          .filter((t) => t.lid === layer.lid)
          .map((t) => ({ field: t.field, value: values[p.id] as string }))
      )
      .reduce((l, t) => withField(l, t.field, t.value), layer)
  );

/**
 * The layers like this one: the same field, set to the same value, not yet
 * set by any property. Exposing a color on one tile of a mark takes in
 * every tile the same color, so the mark changes color as one.
 */
export const alikeOf = (
  component: Pick<BrandComponent, "layers" | "props">,
  lid: string,
  field: PropField
): PropTarget[] => {
  const layer = component.layers.find((l) => l.lid === lid);
  const value = layer ? fieldValue(layer, field) : undefined;
  if (value === undefined || field === "body") {
    return [];
  }
  return component.layers
    .filter(
      (l) =>
        l.lid !== lid &&
        (FIELDS_OF[l.kind] ?? []).some((f) => f.field === field) &&
        fieldValue(l, field)?.toLowerCase() === value.toLowerCase() &&
        !component.props.some((p) => sets(p, l.lid, field))
    )
    .map((l) => ({ field, lid: l.lid }));
};

/** How much an instance's box scales its component: uniformly, to fit. */
/**
 * How an instance's box stretches the component: each axis on its own, so
 * the layers fill the box the way it's been resized (a wider tag is a wider
 * tag, not the same tag with space beside it). Type, outlines and corners
 * grow only as much as both axes do, so stretching one way doesn't blow the
 * text up or squash it.
 */
export const scaleOf = (
  item: Pick<BoardItem, "height" | "width">,
  component: BrandComponent
) => {
  const sx = item.width / component.width || 1;
  const sy = item.height / component.height || 1;
  return { k: Math.min(sx, sy), sx, sy };
};

/**
 * Whether a copy's box has changed shape, not only size. A copy stretched
 * one way, or pulled out of proportion, keeps its type at the component's
 * size: its text boxes widen or narrow and the words wrap. A copy resized in
 * proportion (Shift-drag, or fitted into a frame) is a zoom and scales.
 */
export const reflows = (
  item: Pick<BoardItem, "height" | "width">,
  component: BrandComponent
): boolean => {
  const { sx, sy } = scaleOf(item, component);
  return Math.abs(sx - sy) > SAME_SHAPE * Math.max(sx, sy);
};

/** Out of proportion by less than this share is the same shape. */
const SAME_SHAPE = 0.01;

const scaledConfig = (
  config: Record<string, unknown> | null,
  k: number,
  opacity: number | undefined
): Record<string, unknown> | null => {
  if (!config && opacity === undefined) {
    return null;
  }
  const out: Record<string, unknown> = { ...(config ?? {}) };
  for (const key of ["strokeWidth", "radius"]) {
    if (typeof out[key] === "number") {
      out[key] = (out[key] as number) * k;
    }
  }
  if (opacity !== undefined) {
    out.opacity = (typeof out.opacity === "number" ? out.opacity : 1) * opacity;
  }
  return out;
};

/** The id an instance's inner layer is drawn and measured under. */
export const innerId = (instanceId: string, lid: string) =>
  `${instanceId}~${lid}`;

/**
 * An instance as the board items it draws: the component's layers, its
 * property values applied, stretched to fill its box (scaleOf). Used by every renderer and
 * export, so an instance looks the same everywhere.
 */
export const expandInstance = (
  item: BoardItem,
  component: BrandComponent,
  /** Text sizes measured on the page, by inner id (InstanceView). */
  measured?: Readonly<Record<string, TextSize>>
): BoardItem[] => {
  const instance = instanceOf(item);
  if (component.layers.some((l) => bag(l.config)?.stack)) {
    return laidOutInstance(item, component, measured);
  }
  const { k, sx, sy } = scaleOf(item, component);
  const flow = reflows(item, component);
  return resolvedLayers(component, instance?.props ?? {}).map((layer) => {
    const text = flow && layer.kind === "text";
    const t = text ? 1 : k;
    const id = innerId(item.id, layer.lid);
    return {
      body: layer.body,
      config: scaledConfig(layer.config, t, instance?.opacity),
      creditName: null,
      creditUrl: null,
      fontSize: layer.fontSize === null ? null : layer.fontSize * t,
      // Wrapped onto more lines, a text box grows to show them all.
      height: text
        ? Math.max(layer.height * sy, measured?.[id]?.height ?? 0)
        : layer.height * sy,
      id,
      imageUrl: layer.imageUrl,
      kind: layer.kind,
      nodeType: null,
      photoId: null,
      result: null,
      rotation: layer.rotation ?? 0,
      runError: null,
      runState: null,
      textStyle: layer.textStyle ?? null,
      thumbUrl: layer.thumbUrl,
      width: layer.width * sx,
      x: item.x + layer.x * sx,
      y: item.y + layer.y * sy,
      z: item.z,
    };
  });
};

/**
 * A copy of a component with an auto layout in it: drawn at the component's
 * own size, never scaled, with its outer stack as wide as the copy and laid
 * out again (config/stackLayout.ts). Making a copy wider or narrower changes
 * where its text wraps and how its items sit, as resizing the stack does in
 * the frame editor; the type and the padding keep their size.
 */
/** A text's box as measured from its words; width only where it hugs them. */
export interface TextSize {
  height: number;
  width?: number;
}

/**
 * The outer stack fills the copy, whatever its content: its fill, border and
 * shadow are the copy's edges, as the component's own wrapper.
 */
const fillsCopy = (
  config: Record<string, unknown> | null,
  isOuter: boolean
): Record<string, unknown> | null => {
  const stack = bag(config?.stack);
  return isOuter && config && stack
    ? { ...config, stack: { ...stack, sizeH: "fixed", sizeW: "fixed" } }
    : config;
};

/** A text's measured size, where the page has measured it. */
const measuredSize = (size: TextSize | undefined): Partial<TextSize> =>
  size
    ? {
        height: size.height,
        ...(size.width === undefined ? {} : { width: size.width }),
      }
    : {};

const laidOutInstance = (
  item: BoardItem,
  component: BrandComponent,
  measured?: Readonly<Record<string, TextSize>>
): BoardItem[] => {
  const instance = instanceOf(item);
  const idOf = (lid: string) => innerId(item.id, lid);
  const layers = resolvedLayers(component, instance?.props ?? {});
  const area = (l: ComponentLayer) => l.width * l.height;
  const [outer] = layers
    .filter((l) => bag(l.config)?.stack)
    .sort((a, b) => area(b) - area(a));
  const drawn: BoardItem[] = layers.map((layer) => {
    const isOuter = layer.lid === outer?.lid;
    const config = fillsCopy(
      scaledConfig(layer.config, 1, instance?.opacity),
      isOuter
    );
    return {
      body: layer.body,
      config: config
        ? stackChildrenAs(config, (lid) =>
            layers.some((l) => l.lid === lid) ? idOf(lid) : undefined
          )
        : null,
      creditName: null,
      creditUrl: null,
      fontSize: layer.fontSize,
      height: layer.height,
      id: idOf(layer.lid),
      imageUrl: layer.imageUrl,
      kind: layer.kind,
      nodeType: null,
      photoId: null,
      result: null,
      rotation: layer.rotation ?? 0,
      runError: null,
      runState: null,
      textStyle: layer.textStyle ?? null,
      thumbUrl: layer.thumbUrl,
      width: isOuter ? item.width : layer.width,
      x: item.x + layer.x,
      y: item.y + layer.y,
      z: item.z,
      ...(isOuter ? { height: item.height } : {}),
      ...measuredSize(measured?.[idOf(layer.lid)]),
    };
  });
  return layoutStacks(healStacks(drawn));
};

/** Layers with every instance replaced by what it draws. */
export const expandAll = (
  layers: BoardItem[],
  lookup: (id: string) => BrandComponent | null
): BoardItem[] =>
  layers.flatMap((item) => {
    const instance = instanceOf(item);
    const component = instance ? lookup(instance.component) : null;
    return component ? expandInstance(item, component) : [item];
  });

/**
 * A component whose layers each have their own id. A layer duplicated while
 * the component was open kept the original's id, so two layers answered to
 * one name: their copies on the board collided, drawing a stray box over
 * every instance. Each repeat gets an id of its own, and every property that
 * set the original sets the copy too (copies of the same thing share it).
 */
export const withUniqueLids = <
  C extends { layers: ComponentLayer[]; props: ComponentProp[] },
>(
  component: C
): C => {
  const seen = new Map<string, number>();
  const added: { from: string; lid: string }[] = [];
  const layers = component.layers.map((layer) => {
    const n = seen.get(layer.lid) ?? 0;
    seen.set(layer.lid, n + 1);
    if (n === 0) {
      return layer;
    }
    const lid = `${layer.lid.slice(0, 58)}-${n + 1}`;
    added.push({ from: layer.lid, lid });
    return { ...layer, lid };
  });
  if (added.length === 0) {
    return component;
  }
  const props = component.props.map((p) => {
    const more = [...(p.more ?? [])];
    for (const t of targetsOf(p)) {
      for (const a of added.filter((x) => x.from === t.lid)) {
        more.push({ field: t.field, lid: a.lid });
      }
    }
    return more.length > 0 ? { ...p, more } : p;
  });
  return { ...component, layers, props };
};

/** A component from layers in a frame, back to front. */
/**
 * A config whose auto layout (config/stackLayout.ts) lists its items under
 * other ids: board ids to layer ids when a component is saved, and back when
 * it is opened to edit. Items with no new id are dropped from the list.
 */
export const stackChildrenAs = (
  config: Record<string, unknown>,
  idOf: (id: string) => string | undefined
): Record<string, unknown> => {
  const stack = bag(config.stack);
  if (!(stack && Array.isArray(stack.children))) {
    return config;
  }
  const children = stack.children
    .map((id) => (typeof id === "string" ? idOf(id) : undefined))
    .filter((id): id is string => id !== undefined);
  // Each item's sizing is kept by the same id, so it moves with it.
  const sized = bag(stack.items);
  const items = sized
    ? Object.fromEntries(
        Object.entries(sized).flatMap(([id, v]) => {
          const next = idOf(id);
          return next ? [[next, v]] : [];
        })
      )
    : undefined;
  return {
    ...config,
    stack: { ...stack, children, ...(items ? { items } : {}) },
  };
};

export const draftFrom = (
  layers: BoardItem[],
  frame: Pick<BoardItem, "height" | "width" | "x" | "y">,
  name: string,
  props: ComponentProp[] = [],
  lidOf: (item: BoardItem) => string | null = () => null,
  /** A canvas set in the editor: the component is this box, not its layers'. */
  canvas?: Pick<BoardItem, "height" | "width" | "x" | "y">
): Draft => {
  const x = canvas ? canvas.x : Math.min(...layers.map((l) => l.x));
  const y = canvas ? canvas.y : Math.min(...layers.map((l) => l.y));
  const width = canvas
    ? canvas.width
    : Math.max(...layers.map((l) => l.x + l.width)) - x;
  const height = canvas
    ? canvas.height
    : Math.max(...layers.map((l) => l.y + l.height)) - y;
  const ordered = [...layers].sort((a, b) => a.z - b.z);
  const lids = new Map(
    ordered.map((item) => [
      item.id,
      lidOf(item) ?? newItemId().replaceAll("-", "").slice(0, 12),
    ])
  );
  return withUniqueLids({
    height,
    layers: ordered.map((item) => {
      const { component: _link, ...config } = item.config ?? {};
      // An auto layout lists its items by board id; a component keeps them
      // by layer id, which is what survives the next edit.
      const kept = stackChildrenAs(config, (id) => lids.get(id));
      return {
        body: item.body,
        config: Object.keys(kept).length > 0 ? kept : null,
        fontSize: item.fontSize,
        height: item.height,
        imageUrl: item.imageUrl,
        kind: item.kind,
        lid: lids.get(item.id) ?? "",
        rotation: item.rotation ?? 0,
        textStyle: item.textStyle ?? null,
        thumbUrl: item.thumbUrl,
        width: item.width,
        x: item.x - x,
        y: item.y - y,
      };
    }),
    name,
    placement: {
      ...(canvas ? { canvas: 1 } : {}),
      frameHeight: frame.height,
      frameWidth: frame.width,
      x: x - frame.x,
      y: y - frame.y,
    },
    props,
    width,
  });
};

/** A new instance at a place, on top of everything in `items`. */
export const newInstance = (
  component: BrandComponent,
  at: { x: number; y: number },
  items: BoardItem[]
): BoardItem => ({
  body: null,
  config: { component: component.id, props: {} },
  creditName: null,
  creditUrl: null,
  fontSize: null,
  height: component.height,
  id: newItemId(),
  imageUrl: null,
  kind: "component",
  nodeType: null,
  photoId: null,
  recipeUseId: null,
  result: null,
  rotation: 0,
  runError: null,
  runState: null,
  textStyle: null,
  thumbUrl: null,
  width: component.width,
  x: at.x,
  y: at.y,
  z: Math.max(0, ...items.map((i) => i.z)) + 1,
});

/** Where a component goes in a frame: where it sat in the one it came from. */
export const placeIn = (
  component: BrandComponent,
  frame: Pick<BoardItem, "height" | "width" | "x" | "y">
) => {
  const p = component.placement;
  const fx = p.frameWidth ? (p.x ?? 0) / p.frameWidth : 0.5;
  const fy = p.frameHeight ? (p.y ?? 0) / p.frameHeight : 0.5;
  return {
    x: Math.min(
      frame.x + fx * frame.width,
      frame.x + frame.width - component.width / 2
    ),
    y: Math.min(
      frame.y + fy * frame.height,
      frame.y + frame.height - component.height / 2
    ),
  };
};

/**
 * The board with one instance made into ordinary layers, no longer linked:
 * where it was, in its frame, stacked where it stood. Null with nothing to
 * put down.
 *
 * Each layer takes the instance's frame. The component's layers still
 * named the frame the component was made in, so detached layers left the
 * frame they were dropped in for that one, and vanished from it. Their
 * order is whole numbers, as the board stores it: everything above the
 * instance moves up to make room.
 */
export const detachInstance = (
  items: BoardItem[],
  item: BoardItem,
  component: BrandComponent,
  newId: () => string = newItemId
): { items: BoardItem[]; layers: BoardItem[] } | null => {
  const expanded = expandInstance(item, component);
  if (expanded.length === 0) {
    return null;
  }
  const ids = new Map(expanded.map((layer) => [layer.id, newId()]));
  const frame = (item.config as { frame?: unknown } | null)?.frame;
  const layers = expanded.map((layer, k) => {
    const { frame: _made, ...rest } = layer.config
      ? stackChildrenAs(layer.config, (id) => ids.get(id))
      : {};
    const config: Record<string, unknown> =
      typeof frame === "string" ? { ...rest, frame } : rest;
    return {
      ...layer,
      config: Object.keys(config).length > 0 ? config : null,
      id: ids.get(layer.id) ?? newId(),
      z: item.z + k,
    };
  });
  const room = layers.length - 1;
  return {
    items: [
      ...items
        .filter((i) => i.id !== item.id)
        .map((i) => (i.z > item.z ? { ...i, z: i.z + room } : i)),
      ...layers,
    ],
    layers,
  };
};
