import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame } from "remotion";
import { segments } from "./anchors";
import {
  BlurIn,
  CREAM,
  Cursor,
  clamp,
  DIM,
  fade,
  inOut,
  io,
  Label,
  Plate,
  useLayout,
} from "./Film";
import { PRETEXT, PRETEXT_GROUP, PRETEXT_VB } from "./pretextData";
import { C, F } from "./theme";

/* ---------- Pretex[t] mark ---------- */
const SEGS = PRETEXT.map((p) => segments(p.d));
const color = (kind: string, ink: string) => (kind === "ink" ? ink : C.mint);

/** The Pretex[t] wordmark. `draw` and `fill` run 0..1; `open` slides the brackets in. */
export const PretextMark: React.FC<{
  width: number;
  ink?: string;
  draw?: number;
  fill?: number;
  open?: number;
  anchors?: number;
  stroke?: string;
}> = ({
  width,
  ink = C.ink,
  draw = 1,
  fill = 1,
  open = 1,
  anchors = 0,
  stroke = CREAM,
}) => {
  const [vw, vh] = PRETEXT_VB;
  const k = width / vw;
  return (
    <svg
      height={width * (vh / vw)}
      style={{ overflow: "visible" }}
      viewBox={`0 0 ${vw} ${vh}`}
      width={width}
    >
      {PRETEXT.map((p, i) => {
        const dx = p.kind === "bracket" ? (1 - open) * (i === 0 ? 60 : -60) : 0;
        return (
          <g key={i} transform={`translate(${dx} 0)`}>
            <path d={p.d} fill={color(p.kind, ink)} fillOpacity={fill} />
            {draw < 1 || fill < 1 ? (
              <path
                d={p.d}
                fill="none"
                pathLength={1}
                stroke={stroke}
                strokeDasharray={1}
                strokeDashoffset={1 - draw}
                strokeOpacity={1 - fill}
                strokeWidth={1.6 / k}
              />
            ) : null}
          </g>
        );
      })}
      {anchors > 0 &&
        SEGS.map((segs, i) =>
          segs.map((s, j) => {
            const hs = (7 / k) * anchors;
            return (
              <g key={`${i}-${j}`} opacity={anchors}>
                {s.c1 && (
                  <line
                    stroke={C.mint}
                    strokeWidth={1 / k}
                    x1={s.from[0]}
                    x2={s.c1[0]}
                    y1={s.from[1]}
                    y2={s.c1[1]}
                  />
                )}
                {s.c2 && (
                  <line
                    stroke={C.mint}
                    strokeWidth={1 / k}
                    x1={s.p[0]}
                    x2={s.c2[0]}
                    y1={s.p[1]}
                    y2={s.c2[1]}
                  />
                )}
                {s.c2 && (
                  <circle
                    cx={s.c2[0]}
                    cy={s.c2[1]}
                    fill={C.mint}
                    r={hs * 0.35}
                  />
                )}
                <rect
                  fill="#07090a"
                  height={hs}
                  stroke={CREAM}
                  strokeWidth={1.2 / k}
                  width={hs}
                  x={s.p[0] - hs / 2}
                  y={s.p[1] - hs / 2}
                />
              </g>
            );
          })
        )}
    </svg>
  );
};

/* ---------- paper fragments ---------- */
const Squiggle: React.FC<{
  w: number;
  rows: number;
  color?: string;
  u: number;
}> = ({ w, rows, color: c = "#2b3a8f", u }) => (
  <svg
    height={rows * 22 * u}
    preserveAspectRatio="none"
    viewBox={`0 0 100 ${rows * 10}`}
    width={w}
  >
    {Array.from({ length: rows }).map((_, r) => (
      <path
        d={`M2 ${r * 10 + 5} ${Array.from({ length: 12 })
          .map(
            (__, k) =>
              `Q ${k * 8 + 4} ${r * 10 + (k % 2 ? 2 : 8)} ${k * 8 + 8} ${r * 10 + 5}`
          )
          .join(" ")}`}
        fill="none"
        key={r}
        stroke={c}
        strokeWidth={0.9}
        vectorEffect="non-scaling-stroke"
      />
    ))}
  </svg>
);
const Lines: React.FC<{
  n: number;
  u: number;
  c?: string;
  widths?: number[];
}> = ({ n, u, c = "#c9c5bb", widths }) => (
  <>
    {Array.from({ length: n }).map((_, i) => (
      <div
        key={i}
        style={{
          background: c,
          borderRadius: 3 * u,
          height: 7 * u,
          marginTop: 10 * u,
          width: `${(widths?.[i % widths.length] ?? 0.6 + ((i * 37) % 40) / 100) * 100}%`,
        }}
      />
    ))}
  </>
);
export const Fragment: React.FC<{ kind: number; u: number; w: number }> = ({
  kind,
  u,
  w,
}) => {
  const paper: React.CSSProperties = {
    background: "#f6f3ec",
    borderRadius: 4 * u,
    boxShadow: `0 ${20 * u}px ${50 * u}px rgba(0,0,0,0.45)`,
    padding: 22 * u,
    width: w,
  };
  switch (kind % 6) {
    case 0: // lab note
      return (
        <div
          style={{
            ...paper,
            background: "#fbfaf6",
            backgroundImage: `repeating-linear-gradient(180deg, transparent 0 ${21 * u}px, #c7d3ee ${21 * u}px ${22 * u}px)`,
            borderLeft: `${3 * u}px solid #e8a3a3`,
          }}
        >
          <Squiggle rows={5} u={u} w={w - 44 * u} />
        </div>
      );
    case 1: // figure
      return (
        <div style={paper}>
          <div
            style={{
              background: "#2c312b",
              borderRadius: 3 * u,
              height: 8 * u,
              width: "55%",
            }}
          />
          <div
            style={{
              alignItems: "flex-end",
              background: "#e7ecf8",
              display: "flex",
              gap: 10 * u,
              height: w * 0.42,
              marginTop: 16 * u,
              padding: 10 * u,
            }}
          >
            {[0.4, 0.65, 0.5, 0.9, 0.7, 0.55].map((h, i) => (
              <div
                key={i}
                style={{
                  background: i === 3 ? C.mint : "#8489ff",
                  flex: 1,
                  height: `${h * 100}%`,
                }}
              />
            ))}
          </div>
          <Lines n={2} u={u} />
        </div>
      );
    case 2: // table
      return (
        <div style={paper}>
          <div
            style={{
              background: "#2c312b",
              borderRadius: 3 * u,
              height: 8 * u,
              marginBottom: 12 * u,
              width: "45%",
            }}
          />
          {Array.from({ length: 6 }).map((_, r) => (
            <div
              key={r}
              style={{
                borderTop: "1px solid #d7d4cd",
                display: "flex",
                gap: 10 * u,
                padding: `${6 * u}px 0`,
              }}
            >
              {[0.35, 0.2, 0.2, 0.25].map((c, k) => (
                <div
                  key={k}
                  style={{
                    background: r === 0 ? "#2c312b" : "#bdb9ae",
                    borderRadius: 2 * u,
                    flex: c,
                    height: 6 * u,
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      );
    case 3: // sticky note
      return (
        <div
          style={{
            ...paper,
            background: "#c9f0e2",
            transform: "rotate(-3deg)",
            width: w * 0.62,
          }}
        >
          <Squiggle color="#16584a" rows={3} u={u} w={w * 0.62 - 44 * u} />
        </div>
      );
    case 4: // draft page with highlight
      return (
        <div style={paper}>
          <div
            style={{
              background: "#2c312b",
              borderRadius: 3 * u,
              height: 10 * u,
              width: "70%",
            }}
          />
          <Lines n={3} u={u} />
          <div
            style={{
              background: C.mint,
              borderRadius: 3 * u,
              height: 9 * u,
              marginTop: 10 * u,
              opacity: 0.7,
              width: "80%",
            }}
          />
          <Lines n={5} u={u} />
        </div>
      );
    default: // citation slip
      return (
        <div style={{ ...paper, padding: `${16 * u}px ${20 * u}px` }}>
          <div
            style={{
              color: "#636861",
              fontFamily: F.mono,
              fontSize: 13 * u,
              letterSpacing: "0.12em",
            }}
          >
            REF. 12
          </div>
          <Lines c="#9a978e" n={3} u={u} widths={[0.95, 0.8, 0.5]} />
        </div>
      );
  }
};

/* ---------- 01 Mess ---------- */
const MESS = [
  [-0.32, -0.22, -12, 1.0, 0],
  [0.3, -0.25, 8, 0.8, 1],
  [-0.05, 0.18, -4, 1.15, 2],
  [0.36, 0.2, 14, 0.9, 3],
  [-0.38, 0.22, 6, 0.75, 4],
  [0.08, -0.32, -9, 0.7, 5],
  [-0.18, -0.02, 18, 0.6, 0],
  [0.18, 0.02, -16, 0.65, 4],
] as const;
export const Mess: React.FC = () => {
  const f = useCurrentFrame();
  const { u, width, height, vertical } = useLayout();
  return (
    <AbsoluteFill>
      <Plate file="plate-5.jpg" index={0} />
      <AbsoluteFill style={{ background: "rgba(2,4,2,0.55)" }} />
      {MESS.map(([x, y, r, depth, kind], i) => {
        const sx = vertical ? x * 1.25 : x;
        const sy = vertical ? y * 1.5 : y;
        const t = f / 160;
        const px =
          width / 2 + sx * width + Math.sin(t * 3 + i) * 30 * u * depth;
        const py = height / 2 + sy * height - t * 60 * u * depth;
        const blur = Math.abs(depth - 0.95) * 10;
        const enter = io(f, i * 4, i * 4 + 24);
        return (
          <div
            key={i}
            style={{
              filter: `blur(${blur}px)`,
              left: px,
              opacity: enter,
              position: "absolute",
              top: py,
              transform: `translate(-50%,-50%) rotate(${r + t * 8 * (i % 2 ? 1 : -1)}deg) scale(${depth * (0.85 + 0.15 * enter)})`,
              zIndex: Math.round(depth * 10),
            }}
          >
            <Fragment kind={kind} u={u} w={360 * u} />
          </div>
        );
      })}
      <Label
        style={{ left: 80 * u, position: "absolute", top: 70 * u, zIndex: 20 }}
      >
        01 — Mess
      </Label>
      <AbsoluteFill
        style={{
          background: "linear-gradient(0deg, rgba(2,4,2,0.7), transparent 40%)",
          justifyContent: "flex-end",
          padding: `${(vertical ? 200 : 100) * u}px ${100 * u}px`,
          zIndex: 20,
        }}
      >
        <BlurIn
          at={20}
          gap={6}
          style={{
            color: CREAM,
            fontFamily: F.head,
            fontSize: 60 * u,
            letterSpacing: "-0.01em",
          }}
          text="Notes. Figures. Sources. Drafts."
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- shared board geometry for Gather / Write / Trace ---------- */
export const SOURCES = [
  "Lab notebook · p. 14",
  "Assay protocol v3",
  "Plate reader export",
  "Methods paper · ref. 12",
];
const MS: { t: string; kind: "h1" | "h2" | "p"; src?: number }[] = [
  { kind: "h1", t: "2. Methods" },
  { kind: "h2", t: "2.1 Study design" },
  {
    kind: "p",
    src: 0,
    t: "Samples were processed in two independent batches,",
  },
  { kind: "p", src: 1, t: "and each assay was repeated in triplicate." },
  { kind: "p", src: 2, t: "Readouts were normalized to the control wells" },
  { kind: "p", src: 3, t: "before comparison with the published protocol." },
];
const useBoard = () => {
  const { u, width, height, vertical } = useLayout();
  const card = { h: 92 * u, w: (vertical ? 440 : 400) * u };
  const paper = vertical
    ? { h: 860 * u, w: width * 0.86, x: width * 0.07, y: height * 0.36 }
    : { h: 690 * u, w: 980 * u, x: width * 0.42, y: height / 2 - 345 * u };
  const src = (k: number) =>
    vertical
      ? {
          x: width * 0.07 + (k % 2) * (card.w + 24 * u),
          y: height * 0.12 + Math.floor(k / 2) * (card.h + 24 * u),
        }
      : {
          x: 130 * u,
          y: height / 2 + (k - 1.5) * (card.h + 40 * u) - card.h / 2,
        };
  const lineY = (i: number) => paper.y + 110 * u + i * 92 * u;
  return { card, height, lineY, paper, src, u, vertical, width };
};

/* ---------- 02 Gather ---------- */
export const Gather: React.FC = () => {
  const f = useCurrentFrame();
  const { u, width, height, card, src } = useBoard();
  const N = 72;
  const gather = io(f, 20, 115, 0, 1, inOut);
  const cardsIn = io(f, 110, 140);
  return (
    <AbsoluteFill style={{ background: "#07090a" }}>
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(236,232,222,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(236,232,222,0.05) 1px, transparent 1px)",
          backgroundSize: `${40 * u}px ${40 * u}px`,
        }}
      />
      <Label style={{ left: 80 * u, position: "absolute", top: 70 * u }}>
        02 — Gather
      </Label>
      {Array.from({ length: N }).map((_, i) => {
        const r1 = ((i * 9301 + 49_297) % 233_280) / 233_280;
        const r2 = ((i * 4096 + 150_889) % 714_025) / 714_025;
        const keep = i % 3 !== 0; // only the bits that matter are kept
        const k = i % 4;
        const s = src(k);
        const tx = s.x + 30 * u + ((i * 13) % 7) * 12 * u;
        const ty = s.y + 30 * u + ((i * 7) % 3) * 12 * u;
        const x0 = r1 * width;
        const y0 = r2 * height;
        const x = keep ? x0 + (tx - x0) * gather : x0;
        const y = keep ? y0 + (ty - y0) * gather : y0;
        const o = keep ? 1 - cardsIn : 0.35 * (1 - gather);
        const sz = (keep ? 9 : 6) * u;
        return (
          <div
            key={i}
            style={{
              background: keep && gather > 0.95 ? C.mint : CREAM,
              height: sz,
              left: x,
              opacity:
                o * (0.5 + 0.5 * io(f, (i % 20) * 1.5, (i % 20) * 1.5 + 10)),
              position: "absolute",
              top: y,
              width: sz,
            }}
          />
        );
      })}
      {SOURCES.map((t, k) => {
        const s = src(k);
        const p = io(f, 110 + k * 5, 135 + k * 5);
        return (
          <div
            key={t}
            style={{
              alignItems: "center",
              background: "rgba(0,171,140,0.08)",
              border: "1px solid rgba(0,171,140,0.6)",
              borderRadius: 10 * u,
              display: "flex",
              gap: 16 * u,
              height: card.h,
              left: s.x,
              opacity: p,
              padding: `0 ${22 * u}px`,
              position: "absolute",
              top: s.y,
              transform: `scale(${0.92 + 0.08 * p})`,
              transformOrigin: "left center",
              width: card.w,
            }}
          >
            <div
              style={{ background: C.mint, height: 10 * u, width: 10 * u }}
            />
            <div style={{ color: CREAM, fontFamily: F.body, fontSize: 24 * u }}>
              {t}
            </div>
          </div>
        );
      })}
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "flex-end",
          paddingBottom: 100 * u,
        }}
      >
        <BlurIn
          at={30}
          gap={4}
          out={150}
          style={{
            color: CREAM,
            fontFamily: F.head,
            fontSize: 52 * u,
            maxWidth: "86%",
            textAlign: "center",
          }}
          text="The bits that matter are found and gathered."
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 03 Write / 04 Trace board ---------- */
const Board: React.FC<{
  t: number;
  trace: number;
  focus: number;
  label: string;
}> = ({ t, trace, focus, label }) => {
  const { u, card, paper, src, lineY, width, height, vertical } = useBoard();
  const lineStart = (i: number) => 10 + i * 30;
  return (
    <AbsoluteFill style={{ background: "#07090a" }}>
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(236,232,222,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(236,232,222,0.05) 1px, transparent 1px)",
          backgroundSize: `${40 * u}px ${40 * u}px`,
        }}
      />
      <Label style={{ left: 80 * u, position: "absolute", top: 70 * u }}>
        {label}
      </Label>
      {/* connectors */}
      <svg
        height={height}
        style={{ inset: 0, position: "absolute" }}
        width={width}
      >
        {MS.map((m, i) => {
          if (m.src === undefined) {
            return null;
          }
          const s = src(m.src);
          const done = io(t, lineStart(i) + 24, lineStart(i) + 44);
          const ax = vertical ? s.x + card.w / 2 : s.x + card.w;
          const ay = vertical ? s.y + card.h : s.y + card.h / 2;
          const bx = paper.x;
          const by = lineY(i) + 14 * u;
          const d = vertical
            ? `M${ax} ${ay} C ${ax} ${ay + 200 * u}, ${bx - 80 * u} ${by}, ${bx} ${by}`
            : `M${ax} ${ay} C ${ax + 180 * u} ${ay}, ${bx - 180 * u} ${by}, ${bx} ${by}`;
          const isFocus = i === focus;
          const op = trace > 0 ? (isFocus ? 1 : 1 - 0.75 * trace) : 1;
          return (
            <path
              d={d}
              fill="none"
              key={i}
              opacity={0.85 * op}
              pathLength={1}
              stroke={C.mint}
              strokeDasharray={1}
              strokeDashoffset={1 - done}
              strokeWidth={(isFocus ? 1.5 + 2 * trace : 1.5) * u}
            />
          );
        })}
      </svg>
      {SOURCES.map((s, k) => {
        const p = src(k);
        const isFocus = MS[focus]?.src === k;
        const lift = isFocus ? trace : 0;
        const dim = trace > 0 && !isFocus ? 1 - 0.6 * trace : 1;
        return (
          <div
            key={s}
            style={{
              background: lift > 0 ? "#0d2620" : "#0a1412",
              border: `1px solid rgba(0,171,140,${0.6 + 0.4 * lift})`,
              borderRadius: 10 * u,
              boxSizing: "border-box",
              left: p.x,
              minHeight: card.h,
              opacity: dim,
              padding: `${26 * u}px ${22 * u}px`,
              position: "absolute",
              top: p.y,
              transform: `scale(${1 + 0.08 * lift})`,
              transformOrigin: "left center",
              width: card.w,
              zIndex: isFocus ? 3 : 1,
            }}
          >
            <div style={{ alignItems: "center", display: "flex", gap: 16 * u }}>
              <div
                style={{ background: C.mint, height: 10 * u, width: 10 * u }}
              />
              <div
                style={{ color: CREAM, fontFamily: F.body, fontSize: 24 * u }}
              >
                {s}
              </div>
            </div>
            {isFocus && lift > 0.01 && (
              <div style={{ maxHeight: 140 * u * lift, overflow: "hidden" }}>
                <Lines
                  c="rgba(236,232,222,0.35)"
                  n={3}
                  u={u}
                  widths={[0.95, 0.85, 0.6]}
                />
                <div
                  style={{
                    color: C.mint,
                    fontFamily: F.mono,
                    fontSize: 15 * u,
                    letterSpacing: "0.12em",
                    marginTop: 14 * u,
                  }}
                >
                  LINKED TO SECTION 2.1, LINE 2
                </div>
              </div>
            )}
          </div>
        );
      })}
      {/* the manuscript */}
      <div
        style={{
          background: "#f6f3ec",
          borderRadius: 6 * u,
          boxShadow: `0 ${30 * u}px ${90 * u}px rgba(0,0,0,0.5)`,
          height: paper.h,
          left: paper.x,
          position: "absolute",
          top: paper.y,
          width: paper.w,
        }}
      >
        <div
          style={{
            color: "#8d8a82",
            display: "flex",
            fontFamily: F.mono,
            fontSize: 14 * u,
            justifyContent: "space-between",
            left: 60 * u,
            letterSpacing: "0.14em",
            position: "absolute",
            right: 60 * u,
            top: 34 * u,
          }}
        >
          <span>MANUSCRIPT · DRAFT 3</span>
          <span>PRETEX[T]</span>
        </div>
      </div>
      {MS.map((m, i) => {
        const n = Math.floor(
          interpolate(
            t,
            [lineStart(i), lineStart(i) + 24],
            [0, m.t.length],
            clamp
          )
        );
        const marker = io(t, lineStart(i) + 24, lineStart(i) + 32);
        const isFocus = i === focus;
        const dim =
          trace > 0 && !isFocus && m.src !== undefined ? 1 - 0.55 * trace : 1;
        const size = m.kind === "h1" ? 46 : m.kind === "h2" ? 32 : 30;
        const typing = n > 0 && n < m.t.length;
        return (
          <div
            key={i}
            style={{
              alignItems: "baseline",
              display: "flex",
              justifyContent: "space-between",
              left: paper.x + 60 * u,
              opacity: dim,
              position: "absolute",
              top: lineY(i) - (m.kind === "h1" ? 14 : 0) * u,
              width: paper.w - 120 * u,
            }}
          >
            <div
              style={{
                background: isFocus
                  ? `rgba(211,243,156,${0.9 * trace})`
                  : "transparent",
                boxShadow: isFocus
                  ? `0 0 0 ${6 * u}px rgba(211,243,156,${0.9 * trace})`
                  : "none",
                color: "#020402",
                fontFamily: F.head,
                fontSize: size * u,
                fontWeight: m.kind === "p" ? 400 : 600,
                whiteSpace: "nowrap",
              }}
            >
              {m.t.slice(0, n)}
              {typing && (
                <span
                  style={{
                    background: C.mint,
                    display: "inline-block",
                    height: size * u,
                    marginLeft: 2 * u,
                    verticalAlign: "middle",
                    width: 2.5 * u,
                  }}
                />
              )}
            </div>
            {m.src !== undefined && (
              <span
                style={{
                  color: "#00876f",
                  fontFamily: F.mono,
                  fontSize: 18 * u,
                  opacity: marker,
                  transform: `scale(${0.6 + 0.4 * marker})`,
                }}
              >
                [{m.src + 1}]
              </span>
            )}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const Write: React.FC = () => {
  const f = useCurrentFrame();
  const { u } = useLayout();
  return (
    <AbsoluteFill>
      <Board focus={-1} label="03 — Write" t={f} trace={0} />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "flex-end",
          paddingBottom: 70 * u,
        }}
      >
        <BlurIn
          at={175}
          gap={4}
          style={{
            color: CREAM,
            fontFamily: F.head,
            fontSize: 46 * u,
            maxWidth: "86%",
            textAlign: "center",
          }}
          text="Each one is linked to the line it becomes."
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const Trace: React.FC = () => {
  const f = useCurrentFrame();
  const { u, paper, lineY, width, height } = useBoard();
  const focus = 3;
  const tx = paper.x + 420 * u;
  const ty = lineY(focus) + 18 * u;
  const move = io(f, 4, 40, 0, 1, inOut);
  const cx = interpolate(move, [0, 1], [width * 0.92, tx]);
  const cy = interpolate(move, [0, 1], [height * 0.95, ty]);
  const press = fade(f, 40, 52, 4);
  const trace = io(f, 44, 74);
  const zoom = interpolate(f, [0, 160], [1, 1.06], clamp);
  return (
    <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
      <Board focus={focus} label="04 — Trace" t={999} trace={trace} />
      <Cursor press={press} size={34 * u} x={cx} y={cy} />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "flex-end",
          paddingBottom: 70 * u,
        }}
      >
        <BlurIn
          at={80}
          gap={6}
          style={{ color: CREAM, fontFamily: F.head, fontSize: 64 * u }}
          text="Fully traceable."
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- Pretex[t] logo construction: draw, adjust, fine-tune ---------- */
const BOX = PRETEXT.map((p) => {
  const pts = segments(p.d).flatMap((s) => [
    s.p,
    ...(s.c1 ? [s.c1, s.c2!] : []),
  ]);
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  return {
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    y0: Math.min(...ys),
    y1: Math.max(...ys),
  };
});
const ORDER = PRETEXT.map((_, i) => i)
  .filter((i) => ![0, 1, 5].includes(i))
  .sort((a, b) => BOX[a].x0 - BOX[b].x0)
  .concat([1, 5, 0]);
const GROUP = [0, 1, 5]; // the [t]
// The [t] group's box, from the logo itself (pretextData.ts).
const G = PRETEXT_GROUP;

const usePathLengths = () =>
  React.useMemo(() => {
    if (typeof document === "undefined") {
      return PRETEXT.map(() => null);
    }
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute(
      "style",
      "position:absolute;width:0;height:0;visibility:hidden"
    );
    document.body.appendChild(svg);
    return PRETEXT.map((p) => {
      const e = document.createElementNS("http://www.w3.org/2000/svg", "path");
      e.setAttribute("d", p.d);
      svg.appendChild(e);
      return { e, L: e.getTotalLength() };
    });
  }, []);

const Pen: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path
      d="M0 0 L-6 -20 L-2 -24 L14 -40 L24 -30 L8 -14 L4 -10 Z"
      fill="#fff"
      stroke="#111"
      strokeLinejoin="round"
      strokeWidth={1.4}
    />
    <circle cx={0} cy={0} fill={C.mint} r={2.2} />
  </g>
);

export const PretextBuild: React.FC = () => {
  const f = useCurrentFrame();
  const { u, width, height, vertical } = useLayout();
  const lens = usePathLengths();
  const [vw, vh] = PRETEXT_VB;
  const w = vertical ? width * 0.86 : width * 0.6;
  const k = w / vw;
  const ox = (width - w) / 2;
  const oy = (height - vh * k) / 2;

  // drawing: each glyph traced by the pen in turn
  const start = (j: number) => 4 + j * 8;
  const DUR = 13;
  const prog = PRETEXT.map((_, i) =>
    io(f, start(ORDER.indexOf(i)), start(ORDER.indexOf(i)) + DUR, 0, 1, inOut)
  );
  const drawEnd = start(ORDER.length - 1) + DUR;
  let tip: [number, number] = [0, 0];
  const cur =
    ORDER.find((i) => prog[i] > 0 && prog[i] < 1) ?? ORDER.at(-1) ?? 0;
  const L = lens[cur];
  if (L) {
    const pt = L.e.getPointAtLength(L.L * prog[cur]);
    tip = [pt.x, pt.y];
  }

  // adjusting: grab the [t] corner and pull it out, then it springs back
  const grab = io(f, drawEnd + 2, drawEnd + 14, 0, 1, inOut);
  const pull = io(f, drawEnd + 16, drawEnd + 30, 0, 1, inOut);
  const back = spring({
    config: { damping: 9, stiffness: 140 },
    fps: 40,
    frame: f - (drawEnd + 34),
  });
  const scale = 1 + 0.28 * pull - 0.28 * back;
  const select = fade(f, drawEnd + 6, drawEnd + 100, 6);

  // fine-tuning: nudge the kerning in steps, then fill the colors
  const kStart = drawEnd + 58;
  const steps = [70, 52, 38, 26, 16, 8, 0];
  const kIdx = Math.max(
    0,
    Math.min(steps.length - 1, Math.floor((f - kStart) / 5))
  );
  const kern = f < kStart ? steps[0] : steps[kIdx];
  const fill = io(f, kStart + 38, kStart + 62);
  const guides = 1 - io(f, kStart + 60, kStart + 80);

  // camera: follow the pen, then frame the [t], then pull out
  const centers = ORDER.map((i) => (BOX[i].x0 + BOX[i].x1) / 2);
  const times = ORDER.map((_, j) => start(j) + DUR / 2);
  const fxDraw = interpolate(f, times, centers, clamp);
  const fx = interpolate(
    f,
    [drawEnd - 4, drawEnd + 12, kStart + 50, kStart + 80],
    [fxDraw, (G.x0 + G.x1) / 2 - 120, (G.x0 + G.x1) / 2 - 120, vw / 2],
    { ...clamp, easing: inOut }
  );
  const fy = interpolate(
    f,
    [drawEnd - 4, drawEnd + 12, kStart + 50, kStart + 80],
    [vh * 0.55, vh * 0.4, vh * 0.4, vh / 2],
    { ...clamp, easing: inOut }
  );
  const zDraw = vertical ? 1.9 : 1.75;
  const z = interpolate(
    f,
    [0, drawEnd - 4, drawEnd + 12, kStart + 50, kStart + 80],
    [zDraw + 0.2, zDraw, vertical ? 1.6 : 1.45, vertical ? 1.6 : 1.45, 1],
    { ...clamp, easing: inOut }
  );
  const P = [ox + fx * k, oy + fy * k];
  const cam = `translate(${width / 2} ${height / 2}) scale(${z}) translate(${-P[0]} ${-P[1]})`;

  // the arrow cursor in logo units
  const corner: [number, number] = [
    G.x0 + (G.x1 - G.x0) * scale + kern,
    G.y1 * scale,
  ];
  const arrowFrom: [number, number] = [vw * 1.05, vh * 1.1];
  const ax = grab < 1 ? arrowFrom[0] + (G.x1 - arrowFrom[0]) * grab : corner[0];
  const ay = grab < 1 ? arrowFrom[1] + (G.y1 - arrowFrom[1]) * grab : corner[1];
  const pressed = f > drawEnd + 14 && f < drawEnd + 34;
  const ink = CREAM;
  const s1 = 1 / (k * z);

  return (
    <AbsoluteFill style={{ background: "#07090a" }}>
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: `${60 * u}px ${60 * u}px`,
        }}
      />
      <Label style={{ left: 80 * u, position: "absolute", top: 70 * u }}>
        05 — Mark
      </Label>
      <Label
        color={C.mint}
        style={{ position: "absolute", right: 80 * u, top: 70 * u }}
      >
        {f < drawEnd
          ? "Pen tool"
          : f < kStart
            ? "Adjust"
            : f < kStart + 40
              ? "Kerning"
              : "Fill"}
      </Label>
      <svg
        height={height}
        style={{ inset: 0, position: "absolute" }}
        width={width}
      >
        <g transform={cam}>
          <g transform={`translate(${ox} ${oy}) scale(${k})`}>
            {/* type guides: baseline, x-height, ascender */}
            <g opacity={0.6 * guides * io(f, 0, 10)}>
              {[
                [310, "BASELINE"],
                [78, "X-HEIGHT"],
                [0, "ASCENDER"],
              ].map(([y, t]) => (
                <g key={t as string}>
                  <line
                    stroke={C.mint}
                    strokeDasharray={`${6 * s1} ${6 * s1}`}
                    strokeWidth={s1}
                    x1={-200}
                    x2={vw + 200}
                    y1={y as number}
                    y2={y as number}
                  />
                  <text
                    fill={C.mint}
                    fontFamily="Space Mono"
                    fontSize={12 * s1}
                    letterSpacing={2 * s1}
                    x={-190}
                    y={(y as number) - 8 * s1}
                  >
                    {t as string}
                  </text>
                </g>
              ))}
            </g>
            {PRETEXT.map((p, i) => {
              const inGroup = GROUP.includes(i);
              const tr = inGroup
                ? `translate(${kern} 0) translate(${G.x0} ${G.y0}) scale(${scale}) translate(${-G.x0} ${-G.y0})`
                : "";
              const segs = SEGS[i];
              return (
                <g key={i} transform={tr}>
                  <path
                    d={p.d}
                    fill={p.kind === "ink" ? ink : C.mint}
                    fillOpacity={fill}
                  />
                  <path
                    d={p.d}
                    fill="none"
                    pathLength={1}
                    stroke={CREAM}
                    strokeDasharray={1}
                    strokeDashoffset={1 - prog[i]}
                    strokeOpacity={1 - fill}
                    strokeWidth={1.6 * s1}
                  />
                  <g opacity={guides}>
                    {segs.map((sg, j) => {
                      const on = prog[i] >= j / segs.length;
                      if (!on) {
                        return null;
                      }
                      const hs = 7 * s1;
                      const handle = Math.min(
                        1,
                        (prog[i] - j / segs.length) * segs.length * 2
                      );
                      const lx = (a: [number, number], b: [number, number]) => [
                        a[0] + (b[0] - a[0]) * handle,
                        a[1] + (b[1] - a[1]) * handle,
                      ];
                      const c1 = sg.c1 ? lx(sg.from, sg.c1) : null;
                      const c2 = sg.c2 ? lx(sg.p, sg.c2) : null;
                      return (
                        <g key={j}>
                          {c1 && (
                            <line
                              stroke={C.mint}
                              strokeWidth={s1}
                              x1={sg.from[0]}
                              x2={c1[0]}
                              y1={sg.from[1]}
                              y2={c1[1]}
                            />
                          )}
                          {c2 && (
                            <line
                              stroke={C.mint}
                              strokeWidth={s1}
                              x1={sg.p[0]}
                              x2={c2[0]}
                              y1={sg.p[1]}
                              y2={c2[1]}
                            />
                          )}
                          {c2 && (
                            <circle
                              cx={c2[0]}
                              cy={c2[1]}
                              fill={C.mint}
                              r={2.6 * s1}
                            />
                          )}
                          <rect
                            fill="#07090a"
                            height={hs}
                            stroke={CREAM}
                            strokeWidth={1.2 * s1}
                            width={hs}
                            x={sg.p[0] - hs / 2}
                            y={sg.p[1] - hs / 2}
                          />
                        </g>
                      );
                    })}
                  </g>
                </g>
              );
            })}
            {/* selection box around [t] */}
            <g opacity={select}>
              <rect
                fill="none"
                height={(G.y1 - G.y0) * scale + 16}
                stroke="#2b90d8"
                strokeWidth={1.5 * s1}
                width={(G.x1 - G.x0) * scale + 16}
                x={G.x0 + kern - 8}
                y={G.y0 - 8}
              />
              {[0, 0.5, 1]
                .flatMap((a) => [0, 0.5, 1].map((b2) => [a, b2]))
                .filter(([a, b2]) => !(a === 0.5 && b2 === 0.5))
                .map(([a, b2], q) => (
                  <rect
                    fill="#fff"
                    height={10 * s1}
                    key={q}
                    stroke="#2b90d8"
                    strokeWidth={1.2 * s1}
                    width={10 * s1}
                    x={
                      G.x0 +
                      kern -
                      8 +
                      a * ((G.x1 - G.x0) * scale + 16) -
                      5 * s1
                    }
                    y={G.y0 - 8 + b2 * ((G.y1 - G.y0) * scale + 16) - 5 * s1}
                  />
                ))}
              <g
                transform={`translate(${G.x0 + kern} ${G.y1 * scale + 30 * s1 + 10})`}
              >
                <rect
                  fill="#2b90d8"
                  height={30 * s1}
                  rx={4 * s1}
                  width={190 * s1}
                  x={0}
                  y={0}
                />
                <text
                  fill="#fff"
                  fontFamily="Space Mono"
                  fontSize={14 * s1}
                  x={10 * s1}
                  y={20 * s1}
                >{`W ${Math.round((G.x1 - G.x0) * scale)}  H ${Math.round((G.y1 - G.y0) * scale)}`}</text>
              </g>
            </g>
            {/* kerning readout between x and [ */}
            <g opacity={fade(f, kStart - 4, kStart + 44, 6)}>
              <line
                stroke={C.mint}
                strokeWidth={1.2 * s1}
                x1={1213}
                x2={1213}
                y1={-40}
                y2={340}
              />
              <line
                stroke={C.mint}
                strokeWidth={1.2 * s1}
                x1={G.x0 + kern}
                x2={G.x0 + kern}
                y1={-40}
                y2={340}
              />
              <rect
                fill={C.mint}
                height={26 * s1}
                opacity={0.25}
                width={G.x0 + kern - 1213}
                x={1213}
                y={330}
              />
              <text
                fill={C.mint}
                fontFamily="Space Mono"
                fontSize={15 * s1}
                x={1213 + 6 * s1}
                y={330 + 19 * s1}
              >{`${G.x0 + kern - 1213 - 70 >= 0 ? "+" : ""}${G.x0 + kern - 1213 - 70}`}</text>
            </g>
            {/* tools */}
            {f < drawEnd + 2 && <Pen s={1.6 * s1} x={tip[0]} y={tip[1]} />}
            {f >= drawEnd && f < kStart + 50 && (
              <g
                transform={`translate(${ax} ${ay}) scale(${(pressed ? 1.25 : 1.4) * s1})`}
              >
                <path
                  d="M3 2l7.5 19 2.6-7.6L21 10.8z"
                  fill="#fff"
                  stroke="#111"
                  strokeLinejoin="round"
                  strokeWidth={1.2}
                />
              </g>
            )}
          </g>
        </g>
      </svg>
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "flex-end",
          paddingBottom: (vertical ? 220 : 90) * u,
        }}
      >
        <BlurIn
          at={kStart + 66}
          gap={3}
          style={{
            color: DIM,
            fontFamily: F.head,
            fontSize: 44 * u,
            maxWidth: "86%",
            textAlign: "center",
          }}
          text="The text, and the source behind it."
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- mosaic tile: a tiny manuscript ---------- */
export const MiniManuscript: React.FC<{ u: number }> = ({ u }) => (
  <AbsoluteFill style={{ background: "#f6f3ec", padding: 24 * u }}>
    <div
      style={{
        color: C.ink,
        fontFamily: F.head,
        fontSize: 24 * u,
        fontWeight: 600,
      }}
    >
      2.1 Study design
    </div>
    {[0.92, 0.8, 0.88, 0.6].map((w, i) => (
      <div
        key={i}
        style={{
          alignItems: "center",
          display: "flex",
          gap: 8 * u,
          marginTop: 12 * u,
        }}
      >
        <div
          style={{
            background: i === 1 ? "#d3f39c" : "#c9c5bb",
            borderRadius: 3 * u,
            height: 7 * u,
            width: `${w * 85}%`,
          }}
        />
        <span
          style={{ color: "#00876f", fontFamily: F.mono, fontSize: 12 * u }}
        >
          [{i + 1}]
        </span>
      </div>
    ))}
  </AbsoluteFill>
);

/* ---------- 06 Color: cut on the beat, then a living grid ---------- */
const HITS: [string, string, string][] = [
  ["Primary", "#0D23BD", "#ece8de"],
  ["Mint", "#00AB8C", "#020402"],
  ["Purple", "#8489FF", "#020402"],
  ["Light Yellow", "#D3F39C", "#020402"],
];
const GRID: [string, string][] = [
  ["Primary", "#0D23BD"],
  ["Info", "#2B90D8"],
  ["Purple", "#8489FF"],
  ["Mint", "#00AB8C"],
  ["Green", "#006733"],
  ["Light Yellow", "#D3F39C"],
  ["Yellow", "#E3C51F"],
  ["Warning", "#CE693B"],
  ["Error", "#A7002A"],
  ["Ink", "#020402"],
  ["Muted Ink", "#2C312B"],
  ["Background", "#FAF8F1"],
];
export const ColorBeat: React.FC = () => {
  const f = useCurrentFrame();
  const { u, width, height, vertical } = useLayout();
  const BEAT = 20;
  if (f < BEAT * 4) {
    const i = Math.floor(f / BEAT);
    const local = f - i * BEAT;
    const [name, hex, fg] = HITS[i];
    const prev = i > 0 ? HITS[i - 1][1] : "#07090a";
    const wipe = io(local, 0, 7, 0, 1, inOut);
    const dirs = [
      "inset(0 100% 0 0)",
      "inset(100% 0 0 0)",
      "inset(0 0 0 100%)",
      "inset(0 0 100% 0)",
    ];
    const clip =
      wipe < 1 ? dirs[i].replace(/100%/, `${(1 - wipe) * 100}%`) : "none";
    const digits = hex.slice(1).split("");
    return (
      <AbsoluteFill style={{ background: prev }}>
        <AbsoluteFill style={{ background: hex, clipPath: clip }}>
          <div
            style={{
              bottom: (vertical ? 220 : 90) * u,
              color: fg,
              left: 90 * u,
              position: "absolute",
            }}
          >
            <div
              style={{
                fontFamily: F.mono,
                fontSize: 20 * u,
                letterSpacing: "0.2em",
                opacity: 0.75,
                textTransform: "uppercase",
              }}
            >{`06 — Color · 0${i + 1}`}</div>
            <div
              style={{
                fontFamily: F.head,
                fontSize: 120 * u,
                letterSpacing: "-0.02em",
                lineHeight: 1.05,
                marginTop: 10 * u,
              }}
            >
              {name}
            </div>
          </div>
          <div
            style={{
              color: fg,
              display: "flex",
              fontFamily: F.mono,
              fontSize: (vertical ? 90 : 120) * u,
              position: "absolute",
              right: 90 * u,
              top: (vertical ? 220 : 90) * u,
            }}
          >
            <span style={{ opacity: 0.5 }}>#</span>
            {digits.map((d, q) => {
              const settle = local > 4 + q * 1.5;
              const roll = "0123456789ABCDEF"[
                (Math.floor(local * 3) + q * 5) % 16
              ];
              return (
                <span
                  key={q}
                  style={{
                    display: "inline-block",
                    textAlign: "center",
                    width: "0.62em",
                  }}
                >
                  {settle ? d : roll}
                </span>
              );
            })}
          </div>
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  const g = f - BEAT * 4;
  const cols = vertical ? 3 : 4;
  const rows = vertical ? 4 : 3;
  const gap = 18 * u;
  const tw =
    ((vertical ? width * 0.86 : width * 0.62) - gap * (cols - 1)) / cols;
  const th = vertical ? tw : tw * 0.62;
  const gx = (width - (tw * cols + gap * (cols - 1))) / 2;
  const gy = (height - (th * rows + gap * (rows - 1))) / 2;
  const pick = 3; // Mint
  const pr = Math.floor(pick / cols);
  const pc = pick % cols;
  const tx = gx + pc * (tw + gap) + tw * 0.55;
  const ty = gy + pr * (th + gap) + th * 0.6;
  const move = io(g, 26, 42, 0, 1, inOut);
  const cx = interpolate(move, [0, 1], [width * 0.95, tx]);
  const cy = interpolate(move, [0, 1], [height * 0.92, ty]);
  const click = spring({
    config: { damping: 10, stiffness: 160 },
    fps: 40,
    frame: g - 44,
  });
  const out = io(g, 66, 80, 0, 1, inOut);
  return (
    <AbsoluteFill style={{ background: "#07090a" }}>
      <Label style={{ left: 80 * u, position: "absolute", top: 70 * u }}>
        06 — Color
      </Label>
      {GRID.slice(0, cols * rows).map(([name, hex], i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const delay = (r + c) * 2;
        const sp = spring({
          config: { damping: 11, mass: 0.6, stiffness: 170 },
          fps: 40,
          frame: g - delay,
        });
        const wave =
          Math.sin((g - 12 - (r + c) * 3) / 3) *
          Math.exp(-Math.max(0, g - 12 - (r + c) * 3) / 10) *
          (g > 12 + (r + c) * 3 ? 1 : 0);
        const isPick = i === pick;
        const grow = isPick ? click : 0;
        const x = gx + c * (tw + gap);
        const y = gy + r * (th + gap);
        const collapseX =
          width / 2 -
          tw / 2 +
          (i - (cols * rows) / 2) * (width / (cols * rows)) * 0.9;
        return (
          <div
            key={name}
            style={{
              background: hex,
              borderRadius: 8 * u,
              boxShadow: isPick
                ? `0 0 0 ${4 * u * grow}px ${CREAM}, 0 ${20 * u}px ${60 * u}px rgba(0,0,0,${0.5 * grow})`
                : "none",
              height: th * (1 - out * 0.6),
              left: x + (collapseX - x) * out,
              opacity: Math.min(1, sp * 1.2),
              overflow: "hidden",
              position: "absolute",
              top: y + (height / 2 - th / 2 - y) * out,
              transform: `scale(${sp * (1 + 0.06 * wave) * (1 + 0.12 * grow)})`,
              width: tw,
              zIndex: isPick ? 2 : 1,
            }}
          >
            <div
              style={{
                bottom: 12 * u,
                color: [
                  "#020402",
                  "#2C312B",
                  "#0D23BD",
                  "#006733",
                  "#A7002A",
                ].includes(hex)
                  ? CREAM
                  : "#020402",
                fontFamily: F.mono,
                fontSize: 15 * u,
                left: 14 * u,
                letterSpacing: "0.12em",
                opacity: 0.8 * (1 - out),
                position: "absolute",
              }}
            >
              {name.toUpperCase()}
              {isPick && grow > 0.05 ? (
                <span style={{ marginLeft: 10 * u, opacity: grow }}>{hex}</span>
              ) : null}
            </div>
          </div>
        );
      })}
      {g < 64 && (
        <Cursor press={g > 42 && g < 50 ? 1 : 0} size={34 * u} x={cx} y={cy} />
      )}
    </AbsoluteFill>
  );
};
