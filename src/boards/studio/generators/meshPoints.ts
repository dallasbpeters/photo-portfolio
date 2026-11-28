import { rng } from "../rng";
import type { StudioValues } from "../types";
import { numberOr } from "./liquidColor";

/**
 * The points of Background Studio's mesh gradient: each a color pulled from
 * a place of its own, with a reach that says how far its color spreads.
 *
 * Until one is moved or added, the points are placed by the seed, one per
 * color. Once touched they are kept in the `meshPoints` setting, as
 * `x,y,reach,#color` per point, `;` between them. x and y run 0 to 1 over
 * the picture, from its top left corner.
 */

export interface MeshPoint {
  color: string;
  reach: number;
  x: number;
  y: number;
}

export const MESH_KEY = "meshPoints";
/** As many as the shader takes. */
export const MAX_MESH_POINTS = 12;
export const MIN_REACH = 0.2;
export const MAX_REACH = 4;
/** The reach a new point starts at. */
export const REACH = 1;

const HEX = /^#[0-9a-f]{6}$/i;
const SHORT_HEX = /^#([0-9a-f])([0-9a-f])([0-9a-f])/i;
const HEX_ALPHA = /^#[0-9a-f]{8}$/i;
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));
const round = (n: number) => Math.round(n * 1000) / 1000;

/** The points the setting holds, or null when it holds none. */
export const parseMeshPoints = (value: unknown): MeshPoint[] | null => {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }
  const points = value
    .split(";")
    .map((part) => part.split(","))
    .flatMap(([x, y, reach, color]) => {
      const nx = Number(x);
      const ny = Number(y);
      const nr = Number(reach);
      if (!([nx, ny, nr].every(Number.isFinite) && HEX.test(color ?? ""))) {
        return [];
      }
      return [
        {
          color: (color ?? "").toLowerCase(),
          reach: clamp(nr, MIN_REACH, MAX_REACH),
          x: clamp(nx, 0, 1),
          y: clamp(ny, 0, 1),
        },
      ];
    })
    .slice(0, MAX_MESH_POINTS);
  return points.length > 0 ? points : null;
};

export const meshPointsText = (points: MeshPoint[]): string =>
  points
    .slice(0, MAX_MESH_POINTS)
    .map(
      (p) =>
        `${round(clamp(p.x, 0, 1))},${round(clamp(p.y, 0, 1))},${round(clamp(p.reach, MIN_REACH, MAX_REACH))},${p.color}`
    )
    .join(";");

/** Six-digit hex, for a color the points keep. */
const hex6 = (color: string): string => {
  const c = color.trim().toLowerCase();
  if (HEX.test(c)) {
    return c;
  }
  const short = SHORT_HEX.exec(c);
  if (short) {
    return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`;
  }
  return HEX_ALPHA.test(c) ? c.slice(0, 7) : "#000000";
};

/**
 * The points the seed places, one per color. `random` is the backdrop's own
 * generator, already past the four numbers it takes for its seed, so the
 * points fall where they always have.
 */
export const seededMeshPoints = (
  colors: string[],
  random: () => number
): MeshPoint[] =>
  colors.slice(0, MAX_MESH_POINTS).map((color) => ({
    color: hex6(color),
    reach: REACH,
    x: 0.15 + random() * 0.7,
    y: 0.15 + random() * 0.7,
  }));

/** The generator the backdrop draws its seed and points from. */
export const backdropRandom = (v: StudioValues): (() => number) =>
  rng(numberOr(v.seed, 1) || 1);

/** The mesh's points: those kept in the setting, else the seed's. */
export const meshPointsOf = (
  v: StudioValues,
  colors: string[]
): MeshPoint[] => {
  const kept = parseMeshPoints(v[MESH_KEY]);
  if (kept) {
    return kept;
  }
  const random = backdropRandom(v);
  // The seed's four numbers come first (backdropFrame).
  for (let i = 0; i < 4; i += 1) {
    random();
  }
  return seededMeshPoints(colors, random);
};

/** A new point in the middle, or at a spot, in the next color round. */
export const addedPoint = (
  points: MeshPoint[],
  colors: string[],
  at: { x: number; y: number } = { x: 0.5, y: 0.5 }
): MeshPoint[] =>
  points.length >= MAX_MESH_POINTS
    ? points
    : [
        ...points,
        {
          color: hex6(
            colors[points.length % Math.max(colors.length, 1)] ?? "#808080"
          ),
          reach: REACH,
          x: clamp(at.x, 0, 1),
          y: clamp(at.y, 0, 1),
        },
      ];
