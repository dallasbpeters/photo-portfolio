import { useEffect, useMemo, useState } from "react";
import type { ShaderLayer } from "./shaderConfig";
import { sdfUrlForSvg } from "./svgSdf";

/**
 * The `shape` a shape effect (Glass, Frost, Chrome, Crystal, Liquid Metal,
 * Emboss…) draws inside: one of the library's own, or an SVG.
 *
 * Saved as the library saves it, a JSON string with a `type`. An SVG shape
 * also carries `svgUrl`, the convention shaders.com's own exports use. That
 * address is all a board keeps: the distance field the library actually needs
 * (`shapeSdfUrl`) is made from it when the stack is drawn (svgSdf.ts), and
 * `shapeType` is filled in then too, because the library only recompiles a
 * shape effect when that prop changes.
 */

export interface ShapeKind {
  /** The config a newly picked shape starts with. */
  config: Record<string, unknown>;
  label: string;
  /** Made from an SVG, so it needs an SVG picked. */
  svg?: boolean;
  type: string;
}

export const SHAPE_KINDS: ShapeKind[] = [
  { config: { radius: 0.35 }, label: "Sphere (3D)", type: "sphere3D" },
  {
    config: { bevel: 0.02, depth: 0.12, rotX: 15, rotY: 30, rotZ: 0 },
    label: "Your SVG, as a solid (3D)",
    svg: true,
    type: "svgExtrude3D",
  },
  { config: {}, label: "Your SVG, flat", svg: true, type: "svg" },
  { config: { radius: 0.35 }, label: "Circle", type: "circleSDF" },
  {
    config: { height: 0.25, rounding: 0.05, width: 0.35 },
    label: "Rounded rectangle",
    type: "roundedRectSDF",
  },
  {
    config: { innerRatio: 0.382, radius: 0.35, sides: 5 },
    label: "Star",
    type: "starSDF",
  },
  { config: { radius: 0.32 }, label: "Heart", type: "heartSDF" },
  {
    config: { radius: 0.3, rounding: 0.05, sides: 6 },
    label: "Polygon",
    type: "polygonSDF",
  },
  { config: { radius: 0.3, thickness: 0.08 }, label: "Ring", type: "ringSDF" },
  {
    config: { rotX: 25, rotY: 35, rounding: 0.02 },
    label: "Cube (3D)",
    type: "cube3D",
  },
  { config: { rotX: 55 }, label: "Torus (3D)", type: "torus3D" },
  { config: { rotX: 15 }, label: "Diamond (3D)", type: "diamond3D" },
  { config: { rotX: 25, rotY: 30 }, label: "Prism (3D)", type: "prism3D" },
  { config: { speed: 0.4 }, label: "Blob (3D)", type: "blob3D" },
];

export type Shape = Record<string, unknown> & { type: string };

/** A saved shape (string or object) read back, or null when unreadable. */
export const parseShape = (value: unknown): Shape | null => {
  let raw = value;
  if (typeof value === "string") {
    try {
      raw = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (typeof raw !== "object" || raw === null) {
    return null;
  }
  const { type } = raw as { type?: unknown };
  return typeof type === "string" ? { ...(raw as object), type } : null;
};

export const kindOf = (type: string): ShapeKind | undefined =>
  SHAPE_KINDS.find((k) => k.type === type);

/** The SVG a shape is made from, if it is made from one. */
export const svgUrlOf = (shape: Shape | null): string | null =>
  shape && kindOf(shape.type)?.svg && typeof shape.svgUrl === "string"
    ? shape.svgUrl
    : null;

const walk = (
  layers: ShaderLayer[],
  fn: (layer: ShaderLayer) => ShaderLayer
): ShaderLayer[] =>
  layers.map((layer) => {
    const next = fn(layer);
    return next.children
      ? { ...next, children: walk(next.children, fn) }
      : next;
  });

/** Every SVG the stack's shapes are made from. */
export const svgsOf = (layers: ShaderLayer[]): string[] => {
  const found = new Set<string>();
  walk(layers, (layer) => {
    const url = svgUrlOf(parseShape(layer.props.shape));
    if (url) {
      found.add(url);
    }
    return layer;
  });
  return [...found];
};

/**
 * The stack with each shape spelt out for the library: its type in
 * `shapeType`, and for an SVG, the field's address in `shapeSdfUrl`.
 * An SVG whose field isn't ready (or failed) leaves its layer untouched,
 * drawing the effect's default shape rather than nothing.
 */
export const withShapes = (
  layers: ShaderLayer[],
  fields: ReadonlyMap<string, string>
): ShaderLayer[] =>
  walk(layers, (layer) => {
    const shape = parseShape(layer.props.shape);
    if (!shape) {
      return layer;
    }
    const svg = svgUrlOf(shape);
    const field = svg ? fields.get(svg) : undefined;
    if (svg && !field) {
      const { shape: _unused, ...rest } = layer.props;
      return { ...layer, props: rest };
    }
    return {
      ...layer,
      props: {
        ...layer.props,
        shape: JSON.stringify(shape),
        shapeType: shape.type,
        ...(field ? { shapeSdfUrl: field } : {}),
      },
    };
  });

/** Makes every SVG shape's field, for a render that has to wait for them. */
export const resolveShapes = async (
  layers: ShaderLayer[]
): Promise<ShaderLayer[]> => {
  const fields = new Map<string, string>();
  await Promise.all(
    svgsOf(layers).map(async (url) => {
      try {
        fields.set(url, await sdfUrlForSvg(url));
      } catch {
        // Drawn with the effect's own shape instead, as on the canvas.
      }
    })
  );
  return withShapes(layers, fields);
};

/**
 * The stack with its shapes spelt out, for live drawing: fields arrive as
 * they are made, and `pending` is true until every one has.
 */
export const useShapes = (
  layers: ShaderLayer[]
): { layers: ShaderLayer[]; pending: boolean } => {
  const wanted = svgsOf(layers).join("\n");
  const [fields, setFields] = useState<ReadonlyMap<string, string>>(
    () => new Map()
  );
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    let alive = true;
    for (const url of wanted ? wanted.split("\n") : []) {
      sdfUrlForSvg(url)
        .then((field) => {
          if (alive) {
            setFields((had) => new Map(had).set(url, field));
          }
        })
        .catch(() => {
          if (alive) {
            setFailed((had) => new Set(had).add(url));
          }
        });
    }
    return () => {
      alive = false;
    };
  }, [wanted]);
  const pending = wanted
    ? wanted.split("\n").some((url) => !(fields.has(url) || failed.has(url)))
    : false;
  return {
    layers: useMemo(() => withShapes(layers, fields), [layers, fields]),
    pending,
  };
};
