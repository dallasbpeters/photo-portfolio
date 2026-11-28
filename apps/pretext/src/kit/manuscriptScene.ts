/**
 * The folder story as plain numbers: where each loose piece of paper is at
 * any point from 0 (the mess) to 1 (the manuscript). The component only
 * draws what this returns, so a held step, a drag and the play-through all
 * show the same picture for the same progress.
 */

/** The scene's own units: the SVG viewBox. */
export const SCENE = { height: 420, width: 640 } as const;

/** The four beats, and the progress each one is shown at. */
export const FOLDER_STEPS = [
  { at: 0, label: "Mess" },
  { at: 0.38, label: "Sort" },
  { at: 0.66, label: "File" },
  { at: 1, label: "Manuscript" },
] as const;

/** Where one beat hands over to the next. */
const STEP_ENDS = [0.14, 0.44, 0.8];

export const stepAt = (p: number): number => {
  const i = STEP_ENDS.findIndex((end) => p < end);
  return i === -1 ? FOLDER_STEPS.length - 1 : i;
};

export const clamp = (n: number, lo = 0, hi = 1) =>
  Math.min(hi, Math.max(lo, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Eased progress through the part of the story from a to b. */
export const span = (p: number, a: number, b: number) => {
  const t = clamp((p - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

export type PieceKind =
  | "draft"
  | "figure"
  | "table"
  | "note"
  | "card"
  | "scrap";

export interface Piece {
  /** A cut word or a highlighted one, drawn on the paper. */
  accent?: "cut" | "mark";
  /** A page's number, or a note's handwriting seed. */
  folio?: number;
  h: number;
  id: string;
  kind: PieceKind;
  /** Where it lies in the mess: centre, and degrees. */
  mess: { r: number; x: number; y: number };
  /** Its place in the sorted stack, from the stack's centre. */
  stack: { dx: number; dy: number; r: number };
  w: number;
}

/**
 * The folder is the kit's folder icon (Hugeicons FolderOpenDotIcon, 24
 * units) drawn large: an icon unit is 13 scene units, and the icon's (2, 4)
 * corner sits at (190, 130).
 */
const UNIT = 13;
const sx = (x: number) => 190 + (x - 2) * UNIT;
const sy = (y: number) => 130 + (y - 4) * UNIT;
const pt = ([x, y]: readonly [number, number]) =>
  `${sx(x).toFixed(1)} ${sy(y).toFixed(1)}`;

/** The back: filled, then the icon's own line round its tab. */
export const FOLDER_BACK = {
  // The bottom follows the front's rounded corner, so no fill shows past it.
  fill: `M${pt([2, 4])} L${pt([8, 4])} L${pt([10.5, 6.5])} L${pt([20, 6.5])} L${pt([20, 20])} L${pt([19.5, 22])} L${pt([3.94, 22])} C${pt([2.87, 22])} ${pt([2, 21.13])} ${pt([2, 20.06])} Z`,
  line: `M${pt([2, 20.06])} V${sy(4)} H${sx(8)} L${pt([10.5, 6.5])} H${sx(20)} V${sy(10)}`,
};

/** The stack's centre before it drops into the folder, and how far it drops. */
const STACK = { drop: 156, x: 312, y: 110 } as const;

export const PIECES: Piece[] = [
  {
    folio: 3,
    h: 192,
    id: "table",
    kind: "table",
    mess: { r: -19, x: 116, y: 120 },
    stack: { dx: -3, dy: 2, r: -1.5 },
    w: 156,
  },
  {
    accent: "mark",
    folio: 1,
    h: 192,
    id: "draft",
    kind: "draft",
    mess: { r: 13, x: 522, y: 140 },
    stack: { dx: 2, dy: 0, r: 1 },
    w: 156,
  },
  {
    accent: "cut",
    h: 104,
    id: "card",
    kind: "card",
    mess: { r: 9, x: 146, y: 336 },
    stack: { dx: 6, dy: 40, r: 0.5 },
    w: 156,
  },
  {
    folio: 2,
    h: 192,
    id: "figure",
    kind: "figure",
    mess: { r: -7, x: 468, y: 318 },
    stack: { dx: 0, dy: -2, r: -0.5 },
    w: 156,
  },
  {
    h: 82,
    id: "scrap",
    kind: "scrap",
    mess: { r: 28, x: 312, y: 66 },
    stack: { dx: -28, dy: -46, r: -2 },
    w: 112,
  },
  {
    accent: "mark",
    folio: 2,
    h: 70,
    id: "note-1",
    kind: "note",
    mess: { r: -14, x: 300, y: 236 },
    stack: { dx: 56, dy: -60, r: 3 },
    w: 70,
  },
  {
    folio: 6,
    h: 70,
    id: "note-2",
    kind: "note",
    mess: { r: 22, x: 590, y: 356 },
    stack: { dx: -58, dy: -62, r: -3 },
    w: 70,
  },
];

export interface Pose {
  r: number;
  x: number;
  y: number;
}

/**
 * Where a piece is at progress p. t is the clock, in seconds: the mess
 * keeps drifting while it is a mess, and goes still as it is sorted.
 */
export const poseOf = (piece: Piece, i: number, p: number, t: number): Pose => {
  const sorted = span(p, 0.1 + i * 0.03, 0.32 + i * 0.03);
  const filed = span(p, 0.46, 0.62);
  const drift = 1 - span(p, 0.02, 0.2);
  const stackX = STACK.x + piece.stack.dx;
  const stackY = STACK.y + piece.stack.dy + filed * STACK.drop;
  return {
    r:
      lerp(piece.mess.r, piece.stack.r, sorted) +
      drift * 2.4 * Math.sin(t * 0.5 + i * 2.1),
    x:
      lerp(piece.mess.x, stackX, sorted) +
      drift * 7 * Math.sin(t * 0.6 + i * 1.7),
    y:
      lerp(piece.mess.y, stackY, sorted) +
      drift * 6 * Math.cos(t * 0.45 + i * 1.3),
  };
};

/** Once the stack starts down, the papers go behind the folder's front. */
export const isFiled = (p: number) => p >= 0.46;

type IconPoint = readonly [number, number];

/** The front's points in icon units, open (the icon) and shut (flat). */
const FRONT: { open: IconPoint; shut: IconPoint }[] = [
  { open: [3.94, 22], shut: [2, 22] },
  { open: [19.5, 22], shut: [20, 22] },
  { open: [22, 10.5], shut: [20, 7.5] },
  { open: [8, 10.5], shut: [2, 7.5] },
  { open: [5.83, 20.47], shut: [2, 20.47] },
  { open: [5.64, 21.36], shut: [2, 21.36] },
  { open: [4.85, 22], shut: [2, 22] },
  { open: [2.87, 22], shut: [2, 21.4] },
  { open: [2, 21.13], shut: [2, 20.7] },
];

/** The front, as an SVG path: tipped open like the icon, then shut. */
export const frontOf = (
  p: number
): { dot: { x: number; y: number }; path: string } => {
  const shut = span(p, 0.56, 0.7);
  const q = FRONT.map(
    ({ open, shut: closed }): IconPoint => [
      lerp(open[0], closed[0], shut),
      lerp(open[1], closed[1], shut),
    ]
  );
  const at = (i: number) => pt(q[i] ?? [0, 0]);
  return {
    dot: { x: sx(lerp(14, 11, shut)), y: sy(lerp(15.75, 14.75, shut)) },
    path: `M${at(0)} L${at(1)} L${at(2)} L${at(3)} L${at(4)} C${at(5)} ${at(6)} ${at(0)} Z M${at(0)} C${at(7)} ${at(8)} ${pt([2, 20.06])}`,
  };
};

/** The shut folder's middle, its mouth (the front's top edge) and its floor. */
export const FOLDER_AT = { floor: sy(22), mouth: sy(7.5), x: sx(11) } as const;

/** The loose papers giving way, and the manuscript rising out of the folder. */
export const endingOf = (p: number) => ({
  check: span(p, 0.92, 1),
  lines: span(p, 0.8, 0.95),
  papersOut: span(p, 0.72, 0.78),
  rise: span(p, 0.74, 0.92),
});
