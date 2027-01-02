/**
 * The shapes the models can draw, and how one becomes a picture of another
 * shape. A network's banner or a poster is rarely a shape a model knows, so
 * the nearest one is drawn, with the model told what will be cut off, and the
 * middle of it is kept.
 */

export interface Shape {
  h: number;
  w: number;
}

/**
 * What GPT Image draws at: both sides multiples of 16, no longer than 3840,
 * no more than 3 to 1. The cents are fal's list price for the first five; it
 * lists none for the other three, which are smaller than the square, so they
 * are said to cost up to what a square does.
 */
export const GPT_SHAPES: readonly (Shape & {
  cents: readonly [number, number];
})[] = [
  { cents: [6, 9], h: 1440, w: 2560 },
  { cents: [4, 8], h: 1008, w: 1920 },
  { cents: [11, 14], h: 2048, w: 2048 },
  { cents: [5, 9], h: 1360, w: 1088 },
  { cents: [6, 9], h: 2560, w: 1440 },
  { cents: [6, 14], h: 2048, w: 1536 },
  { cents: [6, 14], h: 1536, w: 2048 },
  { cents: [6, 14], h: 1024, w: 3072 },
];

/** The one nearest in proportion to what is wanted. */
export const nearestShape = <S extends Shape>(
  shapes: readonly S[],
  { h, w }: Shape
): S => {
  const off = (s: Shape) => Math.abs(Math.log((s.w * h) / (s.h * w)));
  return shapes.reduce((best, s) => (off(s) < off(best) ? s : best));
};

/** How much of each side is left once a drawing is cut to a size. */
export const keptOf = (drawn: Shape, size: Shape): Shape => {
  const change = (size.w * drawn.h) / (size.h * drawn.w);
  return { h: Math.min(1, 1 / change), w: Math.min(1, change) };
};

/** The pixels left of a drawing cut to a size. */
export const cutTo = (drawn: Shape, size: Shape): Shape => {
  const kept = keptOf(drawn, size);
  return {
    h: Math.round(drawn.h * kept.h),
    w: Math.round(drawn.w * kept.w),
  };
};

/** Under this the cut is too thin to be worth telling the model about. */
const THIN_CUT = 0.97;

/** The side a cut takes from, and how much of it is left, in fives. */
const cutSide = (drawn: Shape, size: Shape) => {
  const { h, w } = keptOf(drawn, size);
  const kept = Math.min(h, w);
  return {
    edges: h < w ? "top and the bottom" : "left and the right",
    kept,
    most: Math.floor(kept * 20) * 5,
    side: h < w ? "height" : "width",
  };
};

/**
 * What the model is told about the cut, so nothing that matters is in it.
 * Empty where the shape it draws is the shape that is kept.
 */
export const cutWords = (drawn: Shape, size: Shape): string => {
  const { edges, kept, most, side } = cutSide(drawn, size);
  return kept > THIN_CUT
    ? ""
    : `The ${edges} will be cut off: only the middle ${most}% of the ${side} is kept. Compose for that middle band alone: every object sits whole inside it, with room around it. Outside it only what is behind the subject carries on to the edges.`;
};

/** A cut that leaves this much can take nothing that matters. */
const DEEP_CUT = 0.8;

/**
 * The same for a picture in a theme, which has a way of its own of framing
 * its subject: only where what matters goes, and only for a deep cut.
 */
export const bandWords = (drawn: Shape, size: Shape): string => {
  const { edges, kept, most, side } = cutSide(drawn, size);
  return kept > DEEP_CUT
    ? ""
    : `The ${edges} will be cut off: heads and anything else that matters sit in the middle ${most}% of the ${side}.`;
};

/** Dots an inch a picture prints at, this size. */
export const dotsPerInch = (
  picture: Shape,
  inches: { h: number; w: number }
): number => Math.round(Math.min(picture.w / inches.w, picture.h / inches.h));

/** The longest side held in the hand, and on a wall, in inches. */
const IN_HAND = 12;
const ON_A_WALL = 50;

/**
 * The dots an inch a print needs to look sharp from where it is looked at: a
 * card in the hand, a poster across a room, a banner across a hall.
 */
export const dotsNeeded = ({ h, w }: { h: number; w: number }): number => {
  const longest = Math.max(h, w);
  if (longest <= IN_HAND) {
    return 250;
  }
  return longest <= ON_A_WALL ? 150 : 100;
};
