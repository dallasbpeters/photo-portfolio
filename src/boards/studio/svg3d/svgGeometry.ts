import {
  type BufferAttribute,
  type BufferGeometry,
  ExtrudeGeometry,
  type Shape,
} from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * An SVG's filled shapes pushed out into a solid.
 *
 * Each filled path becomes its shapes (holes kept, by the path's own fill
 * rule), each shape is extruded, and the lot is merged into one geometry,
 * centred on the origin and scaled so its larger side is 2 units. Depth and
 * bevel are parts of that size, so the same settings look the same on a
 * 24px icon and a 2000px logo.
 */

/** The size the shape is scaled to: its larger side, in scene units. */
export const SHAPE_SIZE = 2;

const CURVE_SEGMENTS = 24;
const BEVEL_SEGMENTS = 4;

export class SvgShapeError extends Error {}

/** The filled shapes in an SVG, in SVG units (y down). */
export const shapesOf = (svgText: string): Shape[] => {
  let data: ReturnType<SVGLoader["parse"]>;
  try {
    data = new SVGLoader().parse(svgText);
  } catch (error) {
    throw new SvgShapeError("That file is not an SVG that can be read.", {
      cause: error,
    });
  }
  const shapes: Shape[] = [];
  for (const path of data.paths) {
    const fill = path.userData?.style?.fill;
    if (fill === "none" || fill === "transparent") {
      continue;
    }
    shapes.push(...SVGLoader.createShapes(path));
  }
  if (shapes.length === 0) {
    throw new SvgShapeError(
      "This SVG has no filled shapes. Outline its strokes and try again."
    );
  }
  return shapes;
};

interface Bounds {
  maxX: number;
  maxY: number;
  minX: number;
  minY: number;
}

const boundsOf = (shapes: Shape[]): Bounds => {
  const b = {
    maxX: Number.NEGATIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
  };
  for (const shape of shapes) {
    for (const p of shape.getPoints(8)) {
      b.minX = Math.min(b.minX, p.x);
      b.maxX = Math.max(b.maxX, p.x);
      b.minY = Math.min(b.minY, p.y);
      b.maxY = Math.max(b.maxY, p.y);
    }
  }
  return b;
};

/**
 * Turns each triangle the other way round.
 *
 * Flipping y (SVG is y down, the scene y up) mirrors the solid, which turns
 * every face inside out; swapping two corners of each triangle turns them
 * back, so the faces point out and the glass refracts as it should.
 */
const flipWinding = (geometry: BufferGeometry) => {
  for (const name of Object.keys(geometry.attributes)) {
    const attr = geometry.attributes[name] as BufferAttribute;
    const size = attr.itemSize;
    const { array } = attr;
    for (let i = 0; i < attr.count; i += 3) {
      const b = (i + 1) * size;
      const c = (i + 2) * size;
      for (let k = 0; k < size; k += 1) {
        const t = array[b + k] as number;
        array[b + k] = array[c + k] as number;
        array[c + k] = t;
      }
    }
    attr.needsUpdate = true;
  }
};

/** The SVG as one centred solid, its larger side SHAPE_SIZE across. */
export const svgSolid = (
  svgText: string,
  {
    bevel,
    curveSegments = CURVE_SEGMENTS,
    depth,
    steps = 1,
  }: { bevel: number; curveSegments?: number; depth: number; steps?: number }
): BufferGeometry => {
  const shapes = shapesOf(svgText);
  const b = boundsOf(shapes);
  const size = Math.max(b.maxX - b.minX, b.maxY - b.minY);
  if (!(size > 0)) {
    throw new SvgShapeError("This SVG's shapes have no size.");
  }
  const bevelSize = Math.max(0, bevel) * size;
  const parts = shapes.map(
    (shape) =>
      new ExtrudeGeometry(shape, {
        bevelEnabled: bevelSize > 0,
        bevelSegments: BEVEL_SEGMENTS,
        bevelSize,
        bevelThickness: bevelSize,
        curveSegments,
        depth: Math.max(0.001, depth) * size,
        steps,
      })
  );
  const merged = mergeGeometries(parts, false);
  for (const part of parts) {
    part.dispose();
  }
  if (!merged) {
    throw new SvgShapeError("The shapes could not be joined.");
  }
  const scale = SHAPE_SIZE / size;
  merged.scale(scale, -scale, scale);
  flipWinding(merged);
  merged.center();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
};

/** Curve points and depth rings in the wireframe's simpler copy of the solid. */
const WIRE_CURVE_SEGMENTS = 6;
const WIRE_STEPS = 4;

/**
 * The solid for its wireframe: no bevel and fewer curve points, so the lines
 * read as a mesh rather than a scribble where a bevel packs them tight, and
 * rings round the sides, so its depth reads too.
 */
export const svgWireSolid = (svgText: string, depth: number): BufferGeometry =>
  svgSolid(svgText, {
    bevel: 0,
    curveSegments: WIRE_CURVE_SEGMENTS,
    depth,
    steps: WIRE_STEPS,
  });
