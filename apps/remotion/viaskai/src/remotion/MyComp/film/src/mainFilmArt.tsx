import type { FC } from "react";
import { Easing, interpolate } from "remotion";
import { type ArtName, said } from "./mainFilmTiming";

/**
 * The main film's three drawings, each on a 100 by 100 square. A drawing
 * carries on from one scene to the next, so it reads the film's own time.
 *
 *  copying   numbers carried by hand from the tables to a paper, then checked
 *  fixing    one number out of place, put right, and the people it is for
 *  drafting  the paper written from the tables, linked back and signed off
 */
export interface ArtProps {
  ink: string;
  /** The scene's color, so that what lies in front covers what is behind. */
  paper: string;
  /** The film's time in seconds. */
  t: number;
  /** Line width, in the drawing's own units. */
  weight: number;
}

const settle = Easing.bezier(0.22, 0.8, 0.24, 1);
const glide = Easing.bezier(0.5, 0, 0.2, 1);
const grow = (t: number, from: number, length: number, easing = settle) =>
  interpolate(t, [from, from + length], [0, 1], {
    easing,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
const between = (a: number, b: number, part: number) => a + (b - a) * part;
const range = (count: number) => Array.from({ length: count }, (_, i) => i);

type Point = [number, number];

const Pill: FC<{ at: Point; ink: string; shown?: number; width?: number }> = ({
  at: [x, y],
  ink,
  shown = 1,
  width = 5,
}) => (
  <rect
    fill={ink}
    height={2.2 * shown}
    rx={1.1 * shown}
    width={width * shown}
    x={x - (width * shown) / 2}
    y={y - 1.1 * shown}
  />
);

interface Frame {
  height: number;
  width: number;
  x: number;
  y: number;
}

/** A ruled table that draws itself: the frame, then its rows and columns. */
const Table: FC<
  Omit<ArtProps, "t"> &
    Frame & { columns: number; figures?: number; drawn: number; rows: number }
> = ({
  columns,
  drawn,
  figures = 0,
  height,
  ink,
  paper,
  rows,
  weight,
  width,
  x,
  y,
}) => {
  if (drawn <= 0) {
    return null;
  }
  const ruled = Math.max(0, drawn * 1.6 - 0.6);
  const stroke = { stroke: ink, strokeWidth: weight };
  const around = 2 * (width + height);
  return (
    <g>
      <rect
        fill={paper}
        fillOpacity={drawn}
        height={height}
        strokeDasharray={around}
        strokeDashoffset={around * (1 - Math.min(1, drawn * 1.5))}
        width={width}
        x={x}
        y={y}
        {...stroke}
      />
      <rect fill={ink} height={height / rows} width={width * ruled} x={x} y={y} />
      {range(rows - 1).map((row) => {
        const at = y + ((row + 1) * height) / rows;
        return (
          <line key={at} x1={x} x2={x + width * ruled} y1={at} y2={at} {...stroke} />
        );
      })}
      {range(columns - 1).map((column) => {
        const at = x + ((column + 1) * width) / columns;
        return (
          <line key={at} x1={at} x2={at} y1={y} y2={y + height * ruled} {...stroke} />
        );
      })}
      {figures > 0
        ? range((rows - 1) * columns).map((i) => (
            <Pill
              at={cellOf({ height, width, x, y }, columns, rows, i)}
              ink={ink}
              key={i}
              shown={grow(figures, i / ((rows - 1) * columns) / 1.4, 0.28)}
              width={(width / columns) * 0.46}
            />
          ))
        : null}
    </g>
  );
};

/** The middle of a cell, counted along the rows under the heading. */
const cellOf = (
  { height, width, x, y }: Frame,
  columns: number,
  rows: number,
  i: number
): Point => [
  x + ((i % columns) + 0.5) * (width / columns),
  y + (Math.floor(i / columns) + 1.5) * (height / rows),
];

const Sheet: FC<Omit<ArtProps, "t"> & Frame & { drawn: number }> = ({
  drawn,
  height,
  ink,
  paper,
  weight,
  width,
  x,
  y,
}) => {
  const around = 2 * (width + height);
  return drawn > 0 ? (
    <rect
      fill={paper}
      height={height}
      stroke={ink}
      strokeDasharray={around}
      strokeDashoffset={around * (1 - drawn)}
      strokeWidth={weight}
      width={width}
      x={x}
      y={y}
    />
  ) : null;
};

/* ---------------------------------------------------------------- copying */

const FRONT: Frame = { height: 48, width: 42, x: 0, y: 34 };
const PAPER: Frame = { height: 70, width: 40, x: 60, y: 12 };
const COLUMNS = 3;
const ROWS = 6;
/** The cells whose numbers are carried over, and the line each one lands on. */
const CARRIED = [1, 3, 5, 7, 8, 10, 12, 14];
const landing = (i: number): Point => [
  i % 2 ? PAPER.x + 10 : PAPER.x + 30,
  PAPER.y + 17 + i * 6.4,
];

const Copying: FC<ArtProps> = ({ t, ...look }) => {
  const { ink, weight } = look;
  const start = said(5.75);
  const every = 0.33;
  const check = said(8.35);
  const stepOf = Math.min(CARRIED.length - 1, Math.max(0, (t - check) / 0.26));
  const step = Math.floor(stepOf);
  const slide = grow(stepOf - step, 0, 0.6, glide);
  const paired = (place: (i: number) => Point): Point => {
    const from = place(step);
    const to = place(Math.min(CARRIED.length - 1, step + 1));
    return [between(from[0], to[0], slide), between(from[1], to[1], slide)];
  };
  const cell = (i: number) => cellOf(FRONT, COLUMNS, ROWS, CARRIED[i]);
  const looking = grow(t, check - 0.2, 0.3);
  const sheet = grow(t, said(3.3), 1, glide);
  return (
    <g>
      {[2, 1].map((back) => (
        <Table
          columns={COLUMNS}
          drawn={grow(t, said(2.2) + (2 - back) * 0.2, 1)}
          height={FRONT.height}
          key={back}
          rows={ROWS}
          width={FRONT.width}
          x={FRONT.x + back * 5}
          y={FRONT.y - back * 11}
          {...look}
        />
      ))}
      <Table
        columns={COLUMNS}
        drawn={grow(t, 0.1, 1.3)}
        figures={grow(t, 0.9, 1.8, (part) => part)}
        rows={ROWS}
        {...FRONT}
        {...look}
      />
      <Sheet drawn={sheet} {...PAPER} {...look} />
      {sheet > 0 ? (
        <rect
          fill={ink}
          height={3.4}
          width={24 * grow(t, said(3.9), 0.6)}
          x={PAPER.x + 5}
          y={PAPER.y + 6}
        />
      ) : null}
      {CARRIED.map((id, i) => {
        const leaves = start + i * every;
        const [x, y] = landing(i);
        const ruled = grow(t, leaves - 0.15, 0.4);
        const long = i % 2 ? [PAPER.x + 16, 19] : [PAPER.x + 5, 19];
        const part = grow(t, leaves, 0.62, glide);
        const [fromX, fromY] = cell(i);
        return (
          <g key={id}>
            {ruled > 0 ? (
              <line
                stroke={ink}
                strokeWidth={weight}
                x1={long[0]}
                x2={long[0] + long[1] * ruled}
                y1={y}
                y2={y}
              />
            ) : null}
            {part > 0 ? (
              <Pill
                at={[
                  between(fromX, x, part),
                  between(fromY, y, part) - Math.sin(part * Math.PI) * 9,
                ]}
                ink={ink}
                width={6.4}
              />
            ) : null}
          </g>
        );
      })}
      {looking > 0 ? (
        <g opacity={looking}>
          {[paired(cell), paired(landing)].map(([x, y], i) => (
            <circle
              cx={x}
              cy={y}
              fill="none"
              key={i ? "copy" : "source"}
              r={between(9, 5.6, looking)}
              stroke={ink}
              strokeWidth={weight * 1.5}
            />
          ))}
        </g>
      ) : null}
    </g>
  );
};

/* ----------------------------------------------------------------- fixing */

const SIDE = 7;
const PITCH = 11.4;
const WRONG = { column: 4, row: 2 };
const SLIP: Point = [5.4, -4.6];

const Bracket: FC<{
  bottom: number;
  ink: string;
  /** 1 opens to the right, -1 to the left. */
  opens: 1 | -1;
  shown: number;
  top: number;
  x: number;
}> = ({ bottom, ink, opens, shown, top, x }) => {
  const bar = 3.6;
  const arm = 9;
  return (
    <g opacity={Math.min(1, shown * 3)}>
      <rect
        fill={ink}
        height={bottom - top}
        width={bar}
        x={opens === 1 ? x : x - bar}
        y={top}
      />
      {[top, bottom - bar].map((y) => (
        <rect
          fill={ink}
          height={bar}
          key={y}
          width={arm}
          x={opens === 1 ? x : x - arm}
          y={y}
        />
      ))}
    </g>
  );
};

/** Someone standing between the brackets, filled in once they are named. */
const Person: FC<{
  ink: string;
  named: number;
  paper: string;
  shown: number;
  weight: number;
  x: number;
}> = ({ ink, named, paper, shown, weight, x }) => {
  const body = `M${x - 6.8},63 v-4 a6.8,7.6 0 0 1 13.6,0 v4 z`;
  return (
    <g opacity={shown} stroke={ink} strokeWidth={weight * 1.4}>
      <circle cx={x} cy={41.5} fill={paper} r={4.7} />
      <path d={body} fill={paper} />
      <g fill={ink} opacity={named}>
        <circle cx={x} cy={41.5} r={4.7} />
        <path d={body} />
      </g>
    </g>
  );
};

const Fixing: FC<ArtProps> = ({ ink, paper, t, weight }) => {
  const from = said(10.5);
  const caught = grow(t, said(12.05), 0.8);
  const fixed = grow(t, said(15.35), 0.6, glide);
  // The others step back while the wrong one is looked at.
  const dimmed = caught * (1 - fixed);
  const held = grow(t, said(15.75), 0.7);
  const parted = grow(t, said(16.95), 1.1, glide);
  const top = between(4, 17, parted);
  const flowing = grow(t, said(23.7), 0.4);
  const arrow = grow(t, said(19.75), 0.6);
  return (
    <g>
      {range(SIDE * SIDE).map((i) => {
        const column = i % SIDE;
        const row = Math.floor(i / SIDE);
        const wrong = column === WRONG.column && row === WRONG.row;
        const out = wrong ? 1 - fixed : 0;
        const slip = wrong ? grow(t, said(11.75), 0.35) * out : 0;
        const x = 50 + (column - 3) * PITCH + SLIP[0] * slip;
        const y = 50 + (row - 3) * PITCH + SLIP[1] * slip;
        // Then the numbers draw together at the left: the evidence.
        const lane = i % 4;
        const place = Math.floor(i / 4);
        const size = grow(t, from + i * 0.028, 0.3);
        return (
          <circle
            cx={between(x, 1.8 + lane * 4.2, parted)}
            cy={between(y, 24 + place * 4.35, parted)}
            fill={wrong && slip > 0.5 ? paper : ink}
            key={i}
            r={
              between(between(3.3, wrong ? 3.8 : 2.2, dimmed), 1.35, parted) *
              size *
              (i < 48 ? 1 : 1 - parted)
            }
            stroke={ink}
            strokeWidth={weight * 1.4 * slip}
          />
        );
      })}
      {[9, 15, 21].map((radius, i) => {
        const shown =
          grow(t, said(12.05) + (2 - i) * 0.16, 0.7) *
          (1 - grow(t, said(14.9) + i * 0.08, 0.5));
        return shown > 0 ? (
          <circle
            cx={50 + (WRONG.column - 3) * PITCH + SLIP[0]}
            cy={50 + (WRONG.row - 3) * PITCH + SLIP[1]}
            fill="none"
            key={radius}
            opacity={shown}
            r={radius + (1 - shown) * 14 + Math.sin(t * 5 - i) * 0.5 * caught}
            stroke={ink}
            strokeWidth={weight * 1.4}
          />
        ) : null;
      })}
      {held > 0 ? (
        <>
          <Bracket
            bottom={100 - top}
            ink={ink}
            opens={1}
            shown={held}
            top={top}
            x={between(2 - 10 * (1 - held), 20, parted)}
          />
          <Bracket
            bottom={100 - top}
            ink={ink}
            opens={-1}
            shown={held}
            top={top}
            x={between(98 + 10 * (1 - held), 80, parted)}
          />
        </>
      ) : null}
      {arrow > 0 ? (
        <g stroke={ink} strokeWidth={weight * 2.4}>
          <line x1={85} x2={85 + 14 * arrow} y1={52} y2={52} />
          <polyline
            fill="none"
            points={`${78 + 14 * arrow},44.5 ${85.5 + 14 * arrow},52 ${78 + 14 * arrow},59.5`}
          />
        </g>
      ) : null}
      {flowing > 0
        ? range(7).map((i) => {
            const along = ((t - said(23.7)) * 0.42 + i / 7) % 1;
            return (
              <circle
                cx={between(20, 84, along)}
                cy={71}
                fill={ink}
                key={i}
                r={1.5 * flowing}
              />
            );
          })
        : null}
      {[20.7, 21.7, 22.65].map((second, i) => (
        <Person
          ink={ink}
          key={second}
          named={grow(t, said(second), 0.35)}
          paper={paper}
          shown={grow(t, said(18.1) + i * 0.16, 0.4)}
          weight={weight}
          x={33.5 + i * 16.5}
        />
      ))}
    </g>
  );
};

/* --------------------------------------------------------------- drafting */

const TABLES: Frame[] = [6, 37, 68].map((y) => ({
  height: 25,
  width: 32,
  x: 0,
  y,
}));
const DRAFT: Frame = { height: 94, width: 48, x: 52, y: 3 };
const SECTION = { height: 19, top: 16, step: 24.5 };
const LINES = [1, 0.92, 1, 0.6];
/** The section that is looked up, then left out. */
const PICKED = 1;

/** The points of a link, as far as it has been drawn. */
const linkTo = ([x, y]: Point, [toX, toY]: Point, drawn: number): string =>
  range(25)
    .map((i) => {
      const part = (i / 24) * drawn;
      const rest = 1 - part;
      const near = 3 * rest * rest * part;
      const far = 3 * rest * part * part;
      const start = rest ** 3 + near;
      const end = part ** 3 + far;
      return `${start * x + end * toX + (far - near) * 11},${start * y + end * toY}`;
    })
    .join(" ");

const Drafting: FC<ArtProps> = ({ t, ...look }) => {
  const { ink, paper, weight } = look;
  const written = said(27.75);
  const linked = said(30.3);
  const looked = grow(t, said(33.2), 0.5);
  const back = 1 - grow(t, said(35.2), 0.45);
  const dropped = grow(t, said(35.55), 0.6, glide);
  const signed = grow(t, said(38), 0.75, glide);
  const left = DRAFT.x + 5;
  const wide = DRAFT.width - 10;
  const signY = DRAFT.y + 82;
  return (
    <g>
      <Sheet drawn={grow(t, said(25.7), 1.1, glide)} {...DRAFT} {...look} />
      {TABLES.map((frame, i) => (
        <Table
          columns={3}
          drawn={grow(t, said(25.45) + i * 0.18, 0.9)}
          figures={grow(t, said(26) + i * 0.18, 0.9, (part) => part)}
          key={frame.y}
          rows={4}
          {...frame}
          {...look}
          paper={paper}
        />
      ))}
      <rect
        fill={ink}
        height={3.6}
        width={26 * grow(t, written - 0.1, 0.4)}
        x={left}
        y={DRAFT.y + 5.5}
      />
      {TABLES.map((frame, i) => {
        const gone = i === PICKED ? dropped : 0;
        const up = i > PICKED ? dropped * SECTION.step : 0;
        const top = DRAFT.y + SECTION.top + i * SECTION.step - up;
        const begins = written + 0.1 + i * 0.55;
        const link = grow(t, linked + i * 0.62, 0.7, glide) * back;
        const picked = i === PICKED ? looked * back : 0;
        const middle = DRAFT.y + SECTION.top + i * SECTION.step + 8;
        const from: Point = [left - 2.5, middle];
        const to: Point = [frame.x + frame.width, frame.y + frame.height / 2];
        const boxed = grow(t, linked - 0.1 + i * 0.62, 0.35) * back;
        return (
          <g key={frame.y}>
            {/* The numbers on their way into the draft. */}
            {range(4).map((n) => {
              const part = grow(t, begins - 0.35 + n * 0.12, 0.6, glide);
              return part > 0 && part < 1 ? (
                <Pill
                  at={[
                    between(to[0], left + 4, part),
                    between(to[1], top + 1.5 + n * 4.6, part),
                  ]}
                  ink={ink}
                  key={n}
                />
              ) : null;
            })}
            <g
              opacity={1 - gone}
              transform={`translate(${gone * 26} 0)`}
            >
              {boxed > 0 ? (
                <rect
                  fill={ink}
                  fillOpacity={picked}
                  height={SECTION.height + 1}
                  opacity={boxed}
                  stroke={ink}
                  strokeWidth={weight}
                  width={wide + 5}
                  x={left - 2.5}
                  y={top - 2}
                />
              ) : null}
              {LINES.map((share, n) => {
                const length = grow(t, begins + n * 0.13, 0.4) * share * wide;
                return length > 0 ? (
                  <line
                    key={n}
                    stroke={picked > 0.5 ? paper : ink}
                    strokeWidth={weight * 2.2}
                    x1={left}
                    x2={left + length}
                    y1={top + 1.4 + n * 4.6}
                    y2={top + 1.4 + n * 4.6}
                  />
                ) : null;
              })}
            </g>
            {link > 0 ? (
              <>
                <polyline
                  fill="none"
                  points={linkTo(from, to, link)}
                  stroke={ink}
                  strokeWidth={weight * (1 + picked)}
                />
                <circle
                  cx={to[0]}
                  cy={to[1]}
                  fill={ink}
                  r={1.9 * grow(link, 0.8, 0.2)}
                />
              </>
            ) : null}
            {picked > 0 ? (
              <rect
                fill="none"
                height={frame.height + 5}
                opacity={picked}
                stroke={ink}
                strokeWidth={weight * 2.2}
                width={frame.width + 5}
                x={frame.x - 2.5}
                y={frame.y - 2.5}
              />
            ) : null}
          </g>
        );
      })}
      <clipPath id="signing">
        <rect height={20} width={wide * signed} x={left} y={signY - 18} />
      </clipPath>
      <line
        stroke={ink}
        strokeWidth={weight}
        x1={left}
        x2={left + wide * grow(t, said(36.75), 0.6)}
        y1={signY}
        y2={signY}
      />
      {signed > 0 ? (
        <path
          clipPath="url(#signing)"
          d={`M${left + 3},${signY - 3} c4,-13 9,-12 7,-3 c-1,5 -4,5 -3,0 c2,-7 7,-7 7,-1 c0,4 3,3 5,-1 c2,-4 4,-3 4,0 c0,3 3,3 8,-2`}
          fill="none"
          stroke={ink}
          strokeLinecap="round"
          strokeWidth={weight * 2}
        />
      ) : null}
    </g>
  );
};

const DRAWINGS: Record<ArtName, FC<ArtProps>> = {
  copying: Copying,
  drafting: Drafting,
  fixing: Fixing,
};

export const MainFilmArt: FC<ArtProps & { name: ArtName }> = ({
  name,
  ...props
}) => {
  const Drawing = DRAWINGS[name];
  return <Drawing {...props} />;
};
