import type { ReactElement } from "react";
import { Easing, interpolate } from "remotion";

/**
 * The site's Data Card drawings, moving. Each is drawn on the card's own 100
 * by 100 square, and each move says something:
 *
 *  flow      the copying: loose strokes that turn and settle into one current
 *  sunburst  every ray runs back to one place, the table a section came from
 *  target    rings close in on the one number being checked
 *  layers    drafts laid on a pile one at a time, waiting for a decision
 *  dots      the study's data, filled in dot by dot until it takes its shape
 *  grid      a table, ruled line by line and left as it is
 *  network   sources that find their links to each other
 *  bubbles   the people on a study coming together
 */
export type ArtName =
  | "bubbles"
  | "dots"
  | "flow"
  | "grid"
  | "layers"
  | "network"
  | "sunburst"
  | "target";

export interface ArtProps {
  /** Seconds since the card came in. */
  at: number;
  /** The paint for lines and filled shapes. */
  ink: string;
  /** The open space a drawing may set itself out in, for one that can. */
  room?: { height: number; width: number };
  /** Line width, in the drawing's own units. */
  weight: number;
}

const settle = Easing.bezier(0.22, 0.8, 0.24, 1);
/** 0 to 1 from `start`, over `length` seconds. */
const grow = (at: number, start: number, length: number) =>
  interpolate(at, [start, start + length], [0, 1], {
    easing: settle,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

/** The card's own repeatable random numbers. */
const randomOf = (seed: number) => {
  let state = seed * 9301 + 49_297;
  return () => {
    state = (state * 9301 + 49_297) % 233_280;
    return state / 233_280;
  };
};

const line = (ink: string, weight: number) => ({
  fill: "none",
  stroke: ink,
  strokeWidth: weight,
});

const FLOW_SIDE = 15;
const Flow = ({ at, ink, weight }: ArtProps) => {
  const random = randomOf(4);
  const step = 100 / FLOW_SIDE;
  const strokes: ReactElement[] = [];
  for (let row = 0; row < FLOW_SIDE; row += 1) {
    for (let column = 0; column < FLOW_SIDE; column += 1) {
      const x = step / 2 + column * step;
      const y = step / 2 + row * step;
      const loose = (random() - 0.5) * Math.PI * 2.4 + Math.sin(at * 2 + x) * 0.2;
      const current =
        Math.sin(x * 0.045 + at * 0.35) * 0.5 +
        Math.cos(y * 0.05 - at * 0.25) * 0.35;
      const calm = grow(at, 0.5 + (x / 100) * 0.9 + random() * 0.25, 1.1);
      const angle = loose + (current - loose) * calm;
      const reach = step / 2.4;
      strokes.push(
        <line
          key={`${row}-${column}`}
          x1={x - Math.cos(angle) * reach}
          x2={x + Math.cos(angle) * reach}
          y1={y - Math.sin(angle) * reach}
          y2={y + Math.sin(angle) * reach}
          {...line(ink, weight)}
        />
      );
    }
  }
  return <g>{strokes}</g>;
};

const RAYS = 40;
const Sunburst = ({ at, ink, weight }: ArtProps) => (
  <g transform={`rotate(${at * 4} 50 50)`}>
    {Array.from({ length: RAYS }, (_, i) => {
      const angle = (i / RAYS) * Math.PI * 2;
      const far = i % 2 ? 36 : 48;
      const near = far - (far - 12) * grow(at, 0.1 + (i / RAYS) * 1.5, 0.7);
      return near < far - 0.05 ? (
        <line
          key={angle}
          x1={50 + Math.cos(angle) * near}
          x2={50 + Math.cos(angle) * far}
          y1={50 + Math.sin(angle) * near}
          y2={50 + Math.sin(angle) * far}
          {...line(ink, weight)}
        />
      ) : null;
    })}
    <circle cx={50} cy={50} fill={ink} r={5 * grow(at, 1.3, 0.6)} />
  </g>
);

const RINGS = 7;
const Target = ({ at, ink, weight }: ArtProps) => (
  <g>
    {Array.from({ length: RINGS }, (_, i) => {
      const from = 0.1 + (RINGS - 1 - i) * 0.17;
      const shown = grow(at, from, 0.75);
      const rest = ((i + 1) / RINGS) * 47;
      const pulse = Math.sin(at * 2.2 + i * 0.7) * 0.5 * grow(at, 1.8, 1);
      return shown > 0 ? (
        <circle
          cx={50}
          cy={50}
          key={rest}
          opacity={Math.min(1, shown * 2)}
          r={rest + (1 - shown) * 16 + pulse}
          {...line(ink, weight)}
        />
      ) : null;
    })}
    <circle cx={50} cy={50} fill={ink} r={3 * grow(at, 1.35, 0.4)} />
  </g>
);

const SHEETS = 6;
const Layers = ({ at, ink, weight }: ArtProps) => {
  const gap = 7.4 + Math.sin(at * 1.6) * 0.5;
  const top = 84 - (SHEETS - 1) * gap;
  const arrow = grow(at, 1.9, 0.6);
  return (
    <g>
      {Array.from({ length: SHEETS }, (_, i) => {
        const laid = grow(at, 0.1 + i * 0.28, 0.6);
        const y = 84 - i * gap - (1 - laid) * 34;
        return laid > 0 ? (
          <polygon
            key={`sheet-${i.toString()}`}
            opacity={Math.min(1, laid * 2.5)}
            points={`16,${y} 50,${y - 13.5} 84,${y} 50,${y + 13.5}`}
            {...line(ink, weight)}
          />
        ) : null;
      })}
      {arrow > 0 ? (
        <g opacity={arrow}>
          <line
            strokeDasharray={`${weight * 2.4} ${weight * 2.4}`}
            x1={50}
            x2={50}
            y1={top - 13.5}
            y2={top - 13.5 - 16 * arrow}
            {...line(ink, weight)}
          />
          <polyline
            points={`44,${top - 22.5 - 7 * arrow} 50,${top - 29.5 - 7 * arrow} 56,${top - 22.5 - 7 * arrow}`}
            {...line(ink, weight)}
          />
        </g>
      ) : null}
    </g>
  );
};

/** How high the dots are filled: one hill and its shoulder. */
const hill = (along: number, at: number) => {
  const top = 0.4 + Math.sin(at * 0.7) * 0.025;
  const main = Math.exp(-(((along - top) / 0.2) ** 2) / 2);
  const shoulder = Math.exp(-(((along - 0.84) / 0.1) ** 2) / 2);
  return 0.1 + main * 0.86 + shoulder * (0.24 + Math.sin(at * 0.9) * 0.03);
};

const Dots = ({
  at,
  ink,
  room = { height: 100, width: 100 },
  weight,
}: ArtProps) => {
  const random = randomOf(7);
  const full = weight * 4;
  const columns = Math.round(room.width / (weight * 11)) + 1;
  const step = (room.width - full * 2) / (columns - 1);
  const rows = Math.floor((room.height - full * 2) / step) + 1;
  const dots: ReactElement[] = [];
  for (let column = 0; column < columns; column += 1) {
    const along = column / (columns - 1);
    for (let row = 0; row < rows; row += 1) {
      const up = (row + 0.5) / rows;
      // The dots along the hill's edge are smaller the higher they are.
      const over = (hill(along, at) - up) / 0.24 + 0.5;
      const size = Math.min(1, Math.max(0, over));
      const start = 0.15 + along * 1.1 + up * 0.7 + random() * 0.3;
      const filled = size * grow(at, start, 0.45);
      dots.push(
        <circle
          cx={full + column * step}
          cy={room.height - full - row * step}
          fill={ink}
          key={`${column}-${row}`}
          r={full * (0.22 + 0.78 * filled)}
        />
      );
    }
  }
  return <g>{dots}</g>;
};

const RULES = 9;
const Grid = ({ at, ink, weight }: ArtProps) => (
  <g>
    {Array.from({ length: RULES + 1 }, (_, i) => {
      const place = (i / RULES) * 100;
      const across = grow(at, 0.05 + i * 0.11, 0.9) * 100;
      const down = grow(at, 0.35 + i * 0.11, 0.9) * 100;
      return (
        <g key={place}>
          {across > 0 ? (
            <line x1={0} x2={across} y1={place} y2={place} {...line(ink, weight)} />
          ) : null}
          {down > 0 ? (
            <line x1={place} x2={place} y1={0} y2={down} {...line(ink, weight)} />
          ) : null}
        </g>
      );
    })}
  </g>
);

const NODES = (() => {
  const random = randomOf(6);
  return Array.from({ length: 22 }, () => [
    6 + random() * 88,
    6 + random() * 88,
  ]);
})();
const LINKS = NODES.flatMap(([x, y], i) =>
  NODES.map(([nx, ny], k) => ({ far: (nx - x) ** 2 + (ny - y) ** 2, k }))
    .filter(({ k }) => k !== i)
    .sort((a, b) => a.far - b.far)
    .slice(0, 3)
    .map(({ k }) => [i, k])
);
const Network = ({ at, ink, weight }: ArtProps) => {
  const nodes = NODES.map(([x, y], i) => [
    x + Math.sin(at * 0.9 + i * 1.7) * 0.9,
    y + Math.cos(at * 0.8 + i * 2.3) * 0.9,
  ]);
  return (
    <g>
      {LINKS.map(([from, to], i) => {
        const made = grow(at, 0.5 + (i / LINKS.length) * 1.6, 0.5);
        const [x, y] = nodes[from];
        const [tx, ty] = nodes[to];
        return made > 0 ? (
          <line
            key={`${from}-${to}`}
            x1={x}
            x2={x + (tx - x) * made}
            y1={y}
            y2={y + (ty - y) * made}
            {...line(ink, weight)}
          />
        ) : null;
      })}
      {nodes.map(([x, y], i) => (
        <circle
          cx={x}
          cy={y}
          fill={ink}
          key={`node-${i.toString()}`}
          r={(i % 6 === 0 ? 2.6 : 1.4) * grow(at, 0.05 + i * 0.04, 0.4)}
        />
      ))}
    </g>
  );
};

/** Where each bubble goes and how big it is, biggest first. */
const BUBBLES = [
  [64, 34, 26],
  [32, 62, 20],
  [84, 76, 15],
  [36, 20, 13],
  [15, 87, 11],
  [58, 84, 9],
];
const Bubbles = ({ at, ink, weight }: ArtProps) => (
  <g>
    {BUBBLES.map(([x, y, r], i) => {
      const come = grow(at, 0.05 + i * 0.22, 1);
      const drift = Math.sin(at * 1.1 + i * 1.9) * 1.1;
      return come > 0 ? (
        <circle
          cx={x + (x - 50) * (1 - come) * 0.9}
          cy={y + (y - 50) * (1 - come) * 0.9 + drift}
          fill={ink}
          fillOpacity={0.12}
          key={r}
          opacity={Math.min(1, come * 2)}
          r={r * (0.5 + come * 0.5)}
          stroke={ink}
          strokeWidth={weight}
        />
      ) : null;
    })}
  </g>
);

const DRAWINGS: Record<ArtName, (props: ArtProps) => ReactElement> = {
  bubbles: Bubbles,
  dots: Dots,
  flow: Flow,
  grid: Grid,
  layers: Layers,
  network: Network,
  sunburst: Sunburst,
  target: Target,
};

/** Drawings that fill the block under the words; the rest stand alone. */
export const FILLS: ReadonlySet<ArtName> = new Set(["dots", "flow", "grid"]);

/** Where a drawing that stands alone goes, by its middle. */
export const standAt = (x: number, y: number, scale: number) => ({
  room: undefined,
  scale,
  transform: `translate(${x} ${y}) scale(${scale}) translate(-50 -50)`,
});

/** Where a drawing that fills its block goes. */
export const layIn = (
  name: ArtName,
  block: { from: number; pad: number; to: number; width: number }
) => {
  const { from, pad, to, width } = block;
  // The dots stand in straight rows and keep the margins of the words.
  if (name === "dots") {
    return {
      room: { height: to - from - pad, width: width - pad * 2 },
      scale: 1,
      transform: `translate(${pad} ${from})`,
    };
  }
  // The others are as wide as the card, tilted as on the site.
  const scale = (width * 1.24) / 100;
  return {
    room: undefined,
    scale,
    transform: `translate(${width / 2} ${(from + to) / 2}) scale(${scale}) rotate(-28) translate(-50 -50)`,
  };
};

export const Art = ({ name, ...props }: ArtProps & { name: ArtName }) => {
  const Drawing = DRAWINGS[name];
  return <Drawing {...props} />;
};
