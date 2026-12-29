import { Audio } from "@remotion/media";
import type React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { StudioText } from "../../../../../types/copy";
import type { AudioChoice } from "../../../../../types/tracks";
import {
  StudioCompositionProvider,
  useStudioText,
} from "../../../../../types/copy-context";
import { segments } from "./anchors";
import { Logo } from "./Logo";
import {
  BRACKETS,
  CLOUDS,
  FIT,
  FIT_TRANSFORM,
  LAYOUT,
  SKAI,
  VIA,
} from "./logoData";
import { C, F } from "./theme";
import { Soundtrack } from "./Soundtrack";

/** 90 BPM at 30 fps: a beat is 20 frames, a bar is 80. */
export const BAR = 80;
export const FILM_TOTAL = 23 * BAR;

/** Optional photography/footage stills, dropped into public/imagery/. Empty = code-made textures. */
export const IMAGERY: string[] = [];

export const ease = Easing.bezier(0.22, 1, 0.36, 1);
export const inOut = Easing.bezier(0.65, 0, 0.35, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const io = (
  f: number,
  a: number,
  z: number,
  from = 0,
  to = 1,
  e = ease
) => interpolate(f, [a, z], [from, to], { ...clamp, easing: e });
export const fade = (f: number, a: number, z: number, len = 14) =>
  Math.min(io(f, a, a + len), 1 - io(f, z - len, z));

export const useLayout = () => {
  const { width, height } = useVideoConfig();
  const u = Math.min(width, height) / 1080;
  return { height, u, vertical: height > width, width };
};

export const CREAM = "#ece8de";
export const DIM = "rgba(236,232,222,0.55)";

/* ---------- shared atmosphere ---------- */

/** Slow, blurred light leaks in the brand blues and mint. */
export const Leak: React.FC<{
  tone?: "blue" | "mint" | "warm";
  intensity?: number;
  seed?: number;
}> = ({ tone = "blue", intensity = 1, seed = 0 }) => {
  const f = useCurrentFrame() + seed * 97;
  const { width, height, u } = useLayout();
  const cols =
    tone === "mint"
      ? [C.mint, "#1c3fb8", "#2a7fd0"]
      : tone === "warm"
        ? ["#2a7fd0", C.lightYellow, C.mint]
        : ["#1c3fb8", "#2a7fd0", C.mint];
  const blobs = [
    {
      c: cols[0],
      o: 0.85,
      r: 0.75,
      x: 0.18 + 0.06 * Math.sin(f / 90),
      y: 0.12 + 0.05 * Math.cos(f / 110),
    },
    {
      c: cols[1],
      o: 0.6,
      r: 0.6,
      x: 0.95 + 0.05 * Math.cos(f / 130),
      y: 0.85 + 0.06 * Math.sin(f / 100),
    },
    {
      c: cols[2],
      o: 0.35,
      r: 0.35,
      x: 0.55 + 0.1 * Math.sin(f / 160),
      y: 0.5 + 0.08 * Math.cos(f / 140),
    },
  ];
  return (
    <AbsoluteFill style={{ background: C.ink, overflow: "hidden" }}>
      <AbsoluteFill style={{ filter: `blur(${70 * u}px)`, opacity: intensity }}>
        {blobs.map((b, i) => (
          <div
            key={i}
            style={{
              background: `radial-gradient(circle, ${b.c} 0%, transparent 62%)`,
              borderRadius: "50%",
              height: b.r * 2 * width,
              left: b.x * width - b.r * width,
              opacity: b.o,
              position: "absolute",
              top: b.y * height - b.r * width,
              width: b.r * 2 * width,
            }}
          />
        ))}
      </AbsoluteFill>
      {/* a diagonal light streak */}
      <AbsoluteFill
        style={{
          background: `linear-gradient(${115 + 8 * Math.sin(f / 120)}deg, transparent 35%, rgba(255,255,255,0.7) 48%, transparent 60%)`,
          filter: `blur(${40 * u}px)`,
          mixBlendMode: "screen",
          opacity: 0.18 * intensity,
        }}
      />
    </AbsoluteFill>
  );
};

export const Grain: React.FC<{ amount?: number }> = ({ amount = 0.32 }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        mixBlendMode: "overlay",
        opacity: amount,
        pointerEvents: "none",
      }}
    >
      <svg height="100%" width="100%">
        <filter id="fg">
          <feTurbulence
            baseFrequency="0.9"
            numOctaves="2"
            seed={f % 24}
            stitchTiles="stitch"
            type="fractalNoise"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect filter="url(#fg)" height="100%" width="100%" />
      </svg>
    </AbsoluteFill>
  );
};

export const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      background:
        "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.55) 100%)",
      pointerEvents: "none",
    }}
  />
);

/** Words that sharpen in from a blur, one after another. */
export const BlurIn: React.FC<{
  text: string;
  at: number;
  out?: number;
  gap?: number;
  accent?: string[];
  style?: React.CSSProperties;
}> = ({ text, at, out = 1e9, gap = 5, accent = [], style }) => {
  const f = useCurrentFrame();
  const words = text.split(" ");
  const o = 1 - io(f, out - 14, out);
  return (
    <div style={{ ...style, opacity: o }}>
      {words.map((w, i) => {
        const a = at + i * gap;
        const p = io(f, a, a + 18);
        return (
          <span
            key={i}
            style={{
              color: accent.includes(w) ? C.mint : undefined,
              display: "inline-block",
              filter: `blur(${(1 - p) * 14}px)`,
              marginRight: "0.26em",
              opacity: p,
              transform: `translateY(${(1 - p) * 0.25}em)`,
            }}
          >
            {w}
          </span>
        );
      })}
    </div>
  );
};

export const Label: React.FC<{
  children: React.ReactNode;
  color?: string;
  style?: React.CSSProperties;
}> = ({ children, color = DIM, style }) => {
  const { u } = useLayout();
  return (
    <div
      style={{
        color,
        fontFamily: F.mono,
        fontSize: 20 * u,
        letterSpacing: "0.2em",
        textTransform: "uppercase",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const Cursor: React.FC<{
  x: number;
  y: number;
  press?: number;
  size: number;
}> = ({ x, y, press = 0, size }) => (
  <svg
    height={size}
    style={{
      filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.5))",
      left: x,
      position: "absolute",
      top: y,
      transform: `scale(${1 - press * 0.15})`,
      transformOrigin: "0 0",
      zIndex: 10,
    }}
    viewBox="0 0 24 24"
    width={size}
  >
    <path
      d="M3 2l7.5 19 2.6-7.6L21 10.8z"
      fill="#fff"
      stroke="#111"
      strokeLinejoin="round"
      strokeWidth={1.2}
    />
  </svg>
);

/** A photograph if one has been supplied, otherwise a slow macro "glass and light" texture made in code. */
const Plate: React.FC<{
  index: number;
  tone?: string;
  file?: string;
  drift?: number;
}> = ({ index, tone = "#1c3fb8", file, drift = 1 }) => {
  const f = useCurrentFrame();
  const { u } = useLayout();
  const src = file ?? (IMAGERY.length ? IMAGERY[index % IMAGERY.length] : null);
  const push = 1.08 + f * 0.0006;
  if (src) {
    return (
      <AbsoluteFill style={{ background: C.ink, overflow: "hidden" }}>
        <Img
          src={staticFile(`imagery/${src}`)}
          style={{
            filter: "saturate(0.92) contrast(1.06) brightness(0.92)",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${push}) translateX(${-f * 0.18 * drift}px)`,
            width: "100%",
          }}
        />
      </AbsoluteFill>
    );
  }
  const id = `plate${index}`;
  return (
    <AbsoluteFill style={{ background: C.ink, overflow: "hidden" }}>
      <AbsoluteFill
        style={{ transform: `scale(${push}) rotate(${index * 23}deg)` }}
      >
        <svg
          height="100%"
          preserveAspectRatio="none"
          viewBox="0 0 100 100"
          width="100%"
        >
          <defs>
            <filter height="140%" id={id} width="140%" x="-20%" y="-20%">
              <feTurbulence
                baseFrequency={`${0.012 + index * 0.002} ${0.03}`}
                numOctaves="3"
                seed={index * 7 + 3}
                type="fractalNoise"
              />
              <feDisplacementMap
                in="SourceGraphic"
                scale={18 + 4 * Math.sin(f / 40)}
              />
              <feGaussianBlur stdDeviation={1.2} />
            </filter>
            <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor={C.ink} />
              <stop offset={0.42 + 0.05 * Math.sin(f / 50)} stopColor={tone} />
              <stop
                offset={0.52 + 0.05 * Math.sin(f / 50)}
                stopColor="#dfe8ff"
              />
              <stop offset={0.62 + 0.05 * Math.sin(f / 50)} stopColor={tone} />
              <stop offset="1" stopColor={C.ink} />
            </linearGradient>
          </defs>
          <rect
            fill={`url(#${id}g)`}
            filter={`url(#${id})`}
            height="120"
            width="120"
            x="-10"
            y="-10"
          />
        </svg>
      </AbsoluteFill>
      {/* specular beads, like condensation on glass */}
      {Array.from({ length: 9 }).map((_, k) => {
        const s = (k * 37 + index * 11) % 100;
        return (
          <div
            key={k}
            style={{
              background:
                "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.9), rgba(255,255,255,0.08) 45%, rgba(0,0,0,0.35) 70%)",
              borderRadius: "50%",
              filter: `blur(${(s % 3) * 1.2}px)`,
              height: (10 + (s % 5) * 6) * u,
              left: `${(s * 7.3) % 100}%`,
              opacity: 0.55,
              position: "absolute",
              top: `${(s * 3.7 + 20) % 100}%`,
              transform: `translateY(${-f * 0.08 * ((s % 4) + 1)}px)`,
              width: (10 + (s % 5) * 6) * u,
            }}
          />
        );
      })}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(180deg, rgba(2,4,2,0.1), rgba(2,4,2,0.55))",
        }}
      />
    </AbsoluteFill>
  );
};

/** An evidence network: nodes and lines, slowly turning, a hub that lights up. */
const Constellation: React.FC<{
  seed: number;
  size: number;
  style?: React.CSSProperties;
}> = ({ seed, size, style }) => {
  const f = useCurrentFrame();
  const pts = Array.from({ length: 14 }).map((_, i) => {
    const a = ((i * 137.5 + seed * 40) * Math.PI) / 180 + f / 400;
    const r = 0.18 + (((i * 53 + seed * 17) % 100) / 100) * 0.32;
    return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r * 0.62] as const;
  });
  const hub = [0.5, 0.5] as const;
  return (
    <svg height={size} style={style} viewBox="0 0 1 1" width={size}>
      <ellipse
        cx={0.5}
        cy={0.5}
        fill="none"
        rx={0.48}
        ry={0.3}
        stroke="rgba(255,255,255,0.18)"
        strokeWidth={0.0015}
      />
      <ellipse
        cx={0.5}
        cy={0.5}
        fill="none"
        rx={0.3}
        ry={0.18}
        stroke="rgba(255,255,255,0.12)"
        strokeDasharray="0.004 0.006"
        strokeWidth={0.0015}
      />
      {pts.map((p, i) => {
        const on = io(f, i * 2, i * 2 + 20);
        return (
          <g key={i} opacity={on}>
            <line
              stroke="rgba(255,255,255,0.75)"
              strokeWidth={0.002}
              x1={hub[0]}
              x2={hub[0] + (p[0] - hub[0]) * on}
              y1={hub[1]}
              y2={hub[1] + (p[1] - hub[1]) * on}
            />
            <circle cx={p[0]} cy={p[1]} fill="#fff" r={0.006} />
          </g>
        );
      })}
      <circle
        cx={0.5}
        cy={0.5}
        fill="#fff"
        r={0.012 + 0.003 * Math.sin(f / 6)}
      />
      <circle cx={0.5} cy={0.5} fill={C.mint} opacity={0.35} r={0.03} />
    </svg>
  );
};

/* ---------- 1. Open (bars 0–4) ---------- */
const Open: React.FC = () => {
  const text = useStudioText().film;
  const f = useCurrentFrame();
  const { u } = useLayout();
  const size = 64 * u;
  return (
    <AbsoluteFill>
      <Leak intensity={io(f, 0, 140)} />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          padding: `0 ${90 * u}px`,
          transform: `scale(${1 + f * 0.0002})`,
        }}
      >
        {f < 165 ? (
          <BlurIn
            at={30}
            gap={8}
            out={160}
            style={{
              color: CREAM,
              fontFamily: F.head,
              fontSize: size,
              fontWeight: 400,
              letterSpacing: "-0.01em",
              textAlign: "center",
            }}
            text={text.openFast}
          />
        ) : (
          <BlurIn
            accent={["keep", "pace."]}
            at={172}
            gap={5}
            out={318}
            style={{
              color: CREAM,
              fontFamily: F.head,
              fontSize: size,
              fontWeight: 400,
              letterSpacing: "-0.01em",
              lineHeight: 1.25,
              maxWidth: 1300 * u,
              textAlign: "center",
            }}
            text={text.openPace}
          />
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 2. The gap (bars 4–6) ---------- */
const Gap: React.FC = () => {
  const text = useStudioText().film;
  const f = useCurrentFrame();
  const { u, vertical } = useLayout();
  return (
    <AbsoluteFill>
      <Plate file="plate-5.jpg" index={0} />
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(0deg, rgba(2,4,2,0.75), transparent 55%)",
        }}
      />
      <AbsoluteFill
        style={{
          justifyContent: "flex-end",
          padding: `${vertical ? 200 : 110}px ${100 * u}px`,
        }}
      >
        <Label
          color={C.mint}
          style={{ marginBottom: 20 * u, opacity: io(f, 10, 30) }}
        >
          {text.gapLabel}
        </Label>
        <BlurIn
          at={18}
          gap={4}
          out={160}
          style={{
            color: CREAM,
            fontFamily: F.head,
            fontSize: 56 * u,
            fontWeight: 400,
            lineHeight: 1.2,
            maxWidth: 1100 * u,
          }}
          text={text.gapLine}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 3. Logo construction (bars 6–9) ---------- */
const LOGO_PATHS = [
  ...BRACKETS.map((d) => ({ d, kind: "bracket" })),
  ...VIA.map((d) => ({ d, kind: "via" })),
  ...SKAI.map((d) => ({ d, kind: "skai" })),
];
const SEGS = LOGO_PATHS.map((p) => segments(p.d));

const LogoBuild: React.FC = () => {
  const text = useStudioText().film;
  const f = useCurrentFrame();
  const { u, width, height, vertical } = useLayout();
  const w = vertical ? width * 0.86 : width * 0.62;
  const k = w / 642;
  const zoom = interpolate(f, [0, 170], [vertical ? 2.4 : 2.0, 1], {
    ...clamp,
    easing: inOut,
  });
  const draw = io(f, 4, 70, 0, 1, inOut);
  const anchors = fade(f, 30, 200, 20);
  const fill = io(f, 150, 185);
  const cursorT = io(f, 70, 120, 0, 1, inOut);
  const ox = (width - w) / 2;
  const oy = (height - 190 * k) / 2;
  // the cursor travels to the top anchor of the left bracket and nudges it
  const target = [ox + LAYOUT.bracketTop[0] * k, oy + LAYOUT.bracketTop[1] * k];
  const cx = interpolate(cursorT, [0, 1], [width * 0.8, target[0]]);
  const cy = interpolate(cursorT, [0, 1], [height * 0.85, target[1]]);
  const press = fade(f, 122, 150, 4);
  const nudge = io(f, 124, 140) - io(f, 140, 160);
  return (
    <AbsoluteFill style={{ background: "#07090a" }}>
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: `${60 * u}px ${60 * u}px`,
          opacity: 1 - fill * 0.6,
        }}
      />
      <Label style={{ left: 80 * u, position: "absolute", top: 70 * u }}>
        {text.logoChapter}
      </Label>
      <Label
        style={{
          opacity: anchors,
          position: "absolute",
          right: 80 * u,
          top: 70 * u,
        }}
      >{`${SEGS.flat().length} anchors`}</Label>
      <AbsoluteFill
        style={{
          transform: `scale(${zoom})`,
          transformOrigin: `${ox + 150 * k}px ${height / 2}px`,
        }}
      >
        <svg
          height={height}
          style={{ inset: 0, position: "absolute" }}
          width={width}
        >
          <defs>
            <linearGradient
              gradientUnits="userSpaceOnUse"
              id="lb-sky"
              x1="0"
              x2="0"
              y1="10"
              y2="150"
            >
              <stop offset="0" stopColor="#1c3fb8" />
              <stop offset="1" stopColor="#2a7fd0" />
            </linearGradient>
            <clipPath id="lb-skai">
              {SKAI.map((d) => (
                <path d={d} key={d} transform={FIT_TRANSFORM} />
              ))}
            </clipPath>
          </defs>
          <g transform={`translate(${ox} ${oy}) scale(${k})`}>
            <g clipPath="url(#lb-skai)" opacity={fill}>
              <rect
                fill="url(#lb-sky)"
                height={LAYOUT.sky.h}
                width={LAYOUT.sky.w}
                x={LAYOUT.sky.x}
                y={LAYOUT.sky.y}
              />
              <image
                height={156}
                href={CLOUDS["cloud-sprite-8"]}
                opacity={0.75}
                width={300}
                x={300 + f * 0.3 - 40}
                y={40}
              />
              <image
                height={141}
                href={CLOUDS["cloud-sprite"]}
                opacity={0.6}
                width={240}
                x={420 - f * 0.2}
                y={10}
              />
            </g>
            <g transform={FIT_TRANSFORM}>
              {LOGO_PATHS.map((p, i) => (
                <path
                  d={p.d}
                  fill={
                    p.kind === "bracket"
                      ? C.mint
                      : p.kind === "via"
                        ? CREAM
                        : "none"
                  }
                  fillOpacity={p.kind === "skai" ? 0 : fill}
                  key={i}
                  pathLength={1}
                  stroke={CREAM}
                  strokeDasharray={1}
                  strokeDashoffset={1 - draw}
                  strokeOpacity={1 - fill * 0.9}
                  strokeWidth={1.4 / k / FIT.s}
                />
              ))}
              <g opacity={anchors}>
                {SEGS.map((segs, i) =>
                  segs.map((s, j) => {
                    const isNudged = i === 0 && j === 0;
                    const px = s.p[0] + (isNudged ? (nudge * 6) / FIT.s : 0);
                    const py = s.p[1] - (isNudged ? (nudge * 4) / FIT.s : 0);
                    const pop = io(
                      f,
                      30 + ((i * 7 + j) % 30),
                      44 + ((i * 7 + j) % 30)
                    );
                    const hs = (3.2 / k / FIT.s) * 2.2 * pop;
                    return (
                      <g key={`${i}-${j}`}>
                        {s.c1 && (
                          <line
                            opacity={0.8 * pop}
                            stroke={C.mint}
                            strokeWidth={0.8 / k / FIT.s}
                            x1={s.from[0]}
                            x2={s.c1[0]}
                            y1={s.from[1]}
                            y2={s.c1[1]}
                          />
                        )}
                        {s.c2 && (
                          <line
                            opacity={0.8 * pop}
                            stroke={C.mint}
                            strokeWidth={0.8 / k / FIT.s}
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
                            opacity={pop}
                            r={hs * 0.4}
                          />
                        )}
                        <rect
                          fill={isNudged && press > 0 ? C.mint : "#07090a"}
                          height={hs}
                          stroke={CREAM}
                          strokeWidth={0.9 / k / FIT.s}
                          width={hs}
                          x={px - hs / 2}
                          y={py - hs / 2}
                        />
                      </g>
                    );
                  })
                )}
              </g>
            </g>
          </g>
        </svg>
        <div style={{ opacity: anchors }}>
          <Cursor press={press} size={((34 * u) / zoom) * 1.6} x={cx} y={cy} />
        </div>
      </AbsoluteFill>
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "flex-end",
          paddingBottom: (vertical ? 260 : 110) * u,
        }}
      >
        <BlurIn
          at={175}
          gap={6}
          style={{ color: DIM, fontFamily: F.head, fontSize: 46 * u }}
          text={text.logoCaption}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 4. Color (bars 9–11) ---------- */
const SWATCH_ROWS: [string, string, string, string][] = [
  ["#F1EEE7", "#FAF8F1", "", ""],
  ["#8489FF", "#D3F39C", "", ""],
  ["#0D23BD", "#2B90D8", "", ""],
  ["#00AB8C", "#006733", "", ""],
  ["#E3C51F", "#CE693B", "", ""],
  ["#020402", "#2C312B", "", ""],
  ["#D7D4CD", "#A7002A", "", ""],
];
const Color: React.FC = () => {
  const text = useStudioText().film;
  const f = useCurrentFrame();
  const { u, vertical, width, height } = useLayout();
  const sw = (vertical ? 210 : 190) * u;
  const rowH = sw + 26 * u;
  const scroll = interpolate(f, [0, 160], [rowH * 1.2, -rowH * 0.9], {
    ...clamp,
    easing: inOut,
  });
  const colX = vertical ? width / 2 - sw - 12 * u : width * 0.56;
  const hoverRow = 3;
  const rowTop = height / 2 + (hoverRow - 3) * rowH + scroll - sw / 2;
  const cx = interpolate(
    io(f, 40, 85, 0, 1, inOut),
    [0, 1],
    [width * 0.95, colX + sw * 0.55]
  );
  const cy = interpolate(
    io(f, 40, 85, 0, 1, inOut),
    [0, 1],
    [height * 0.9, rowTop + sw * 0.55]
  );
  const hover = io(f, 85, 95);
  return (
    <AbsoluteFill style={{ background: "#0b0d0c" }}>
      <Label style={{ left: 80 * u, position: "absolute", top: 70 * u }}>
        {text.colorChapter}
      </Label>
      <div
        style={{
          alignItems: "center",
          bottom: vertical ? undefined : 0,
          display: "flex",
          justifyContent: vertical ? "center" : "flex-start",
          left: vertical ? 0 : 110 * u,
          position: "absolute",
          right: vertical ? 0 : undefined,
          top: vertical ? 200 * u : 0,
        }}
      >
        <BlurIn
          at={6}
          gap={1}
          style={{
            color: CREAM,
            fontFamily: F.head,
            fontSize: 120 * u,
            fontWeight: 400,
            letterSpacing: "-0.02em",
          }}
          text={text.colorHeadline}
        />
      </div>
      <AbsoluteFill
        style={{
          maskImage:
            "linear-gradient(180deg, transparent 4%, #000 30%, #000 70%, transparent 96%)",
          WebkitMaskImage:
            "linear-gradient(180deg, transparent 4%, #000 30%, #000 70%, transparent 96%)",
        }}
      >
        {SWATCH_ROWS.map((r, i) => {
          const top = height / 2 + (i - 3) * rowH + scroll - sw / 2;
          const dist = Math.abs(top + sw / 2 - height / 2) / height;
          const blur = Math.max(0, dist - 0.12) * 18;
          const isHover = i === hoverRow;
          return (
            <div
              key={i}
              style={{
                display: "flex",
                filter: `blur(${blur}px)`,
                gap: 24 * u,
                left: colX,
                position: "absolute",
                top,
              }}
            >
              {[0, 1].map((k) => (
                <div key={k} style={{ position: "relative" }}>
                  <div
                    style={{
                      background: r[k],
                      borderRadius: 6 * u,
                      boxShadow:
                        isHover && k === 0
                          ? `0 0 0 ${3 * u * hover}px ${CREAM}`
                          : "none",
                      height: sw,
                      transform: `scale(${isHover && k === 0 ? 1 + 0.04 * hover : 1})`,
                      width: sw,
                    }}
                  />
                  {k === 1 && (
                    <Label
                      style={{
                        fontSize: 15 * u,
                        left: sw + 20 * u,
                        position: "absolute",
                        top: sw / 2 - 10 * u,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {text.swatchNames[i * 2 + 1] ?? ""}
                    </Label>
                  )}
                </div>
              ))}
              {isHover && (
                <Label
                  color={CREAM}
                  style={{
                    fontSize: 22 * u,
                    left: -(vertical ? 0 : 150 * u),
                    opacity: hover,
                    position: "absolute",
                    top: vertical ? -36 * u : sw / 2 - 10 * u,
                  }}
                >
                  {text.swatchNames[i * 2] ?? ""}
                </Label>
              )}
            </div>
          );
        })}
      </AbsoluteFill>
      <Cursor size={34 * u} x={cx} y={cy} />
    </AbsoluteFill>
  );
};

/* ---------- 5. Type (bars 11–13) ---------- */
const WEIGHTS = [300, 400, 500, 600, 700, 800, 900];
const Type: React.FC = () => {
  const text = useStudioText().film;
  const f = useCurrentFrame();
  const { u, vertical } = useLayout();
  const second = f >= 92;
  if (second) {
    const local = f - 92;
    const faces: [string, string, string, number][] = text.typeFaceNames.map(
      (name, i) => [
        name,
        [F.head, F.body, F.mono][i],
        text.typeDescriptions[i] ?? "",
        [600, 500, 400][i],
      ]
    );
    return (
      <AbsoluteFill
        style={{
          background: "#0b0d0c",
          gap: 60 * u,
          justifyContent: "center",
          padding: `${120 * u}px ${100 * u}px`,
        }}
      >
        {faces.map(([name, fam, line, wt], i) => {
          const p = io(local, i * 8, i * 8 + 20);
          return (
            <div
              key={name}
              style={{
                alignItems: vertical ? "flex-start" : "baseline",
                borderTop: "1px solid rgba(236,232,222,0.18)",
                display: "flex",
                filter: `blur(${(1 - p) * 10}px)`,
                flexDirection: vertical ? "column" : "row",
                gap: vertical ? 12 * u : 60 * u,
                opacity: p,
                paddingTop: 24 * u,
              }}
            >
              <Label style={{ width: 260 * u }}>{name}</Label>
              <div
                style={{
                  color: CREAM,
                  fontFamily: fam,
                  fontSize: (fam === F.mono ? 40 : 64) * u,
                  fontWeight: wt,
                  letterSpacing: fam === F.head ? "-0.015em" : 0,
                }}
              >
                {line}
              </div>
            </div>
          );
        })}
      </AbsoluteFill>
    );
  }
  return (
    <AbsoluteFill
      style={{ background: "#0b0d0c", padding: `${90 * u}px ${100 * u}px` }}
    >
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <div
          style={{
            color: DIM,
            fontFamily: F.head,
            fontSize: 22 * u,
            lineHeight: 1.4,
            opacity: io(f, 0, 12),
          }}
        >
          <div style={{ color: CREAM, marginBottom: 6 * u }}>
            {text.typeFaceNames[0]}
          </div>
          <div>{text.alphabetUpper}</div>
          <div>{text.alphabetLower}</div>
        </div>
        {!vertical && (
          <Label style={{ opacity: io(f, 0, 12) }}>{text.typeChapter}</Label>
        )}
      </div>
      <div style={{ marginTop: 50 * u }}>
        {WEIGHTS.map((w, i) => {
          const p = io(f, 6 + i * 6, 22 + i * 6);
          const weight = text.typeWeights[i] ?? "";
          return (
            <div
              key={i}
              style={{
                borderTop: `1px solid rgba(236,232,222,${0.18 * p})`,
                overflow: "hidden",
                padding: `${(vertical ? 18 : 6) * u}px 0`,
              }}
            >
              <div
                style={{
                  color: CREAM,
                  fontFamily: F.head,
                  fontSize: (vertical ? 64 : 76) * u,
                  fontWeight: w,
                  lineHeight: 1.12,
                  transform: `translateY(${(1 - p) * 100}%)`,
                  whiteSpace: "nowrap",
                }}
              >
                {text.typeFaceNames[0]} {weight}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- 6. Principles (bars 13–16) ---------- */
const Principles: React.FC = () => {
  const text = useStudioText().film;
  const f = useCurrentFrame();
  const { u, width, height, vertical } = useLayout();
  const i = Math.min(3, Math.floor(f / 60));
  const local = f - i * 60;
  return (
    <AbsoluteFill>
      <Plate
        drift={i % 2 ? -1 : 1}
        file={["plate-6.jpg", "plate-1.jpg", "plate-4.jpg", "plate-3.jpg"][i]}
        index={i + 1}
      />
      <AbsoluteFill
        style={{
          background: vertical
            ? "linear-gradient(0deg, rgba(2,4,2,0.8), transparent 60%)"
            : "linear-gradient(90deg, rgba(2,4,2,0.75), transparent 60%)",
        }}
      />
      <Constellation
        seed={i}
        size={Math.max(width, height) * 0.9}
        style={{
          left: vertical ? -width * 0.3 : width * 0.32,
          mixBlendMode: "screen",
          opacity: 0.55,
          position: "absolute",
          top: vertical ? height * 0.05 : -height * 0.25,
        }}
      />
      <AbsoluteFill
        style={{
          justifyContent: vertical ? "flex-end" : "center",
          padding: `${vertical ? 260 * u : 0}px ${100 * u}px`,
        }}
      >
        <Label
          color={C.mint}
          style={{ marginBottom: 14 * u, opacity: io(local, 2, 12) }}
        >{`${text.principleLabel} 0${i + 1}`}</Label>
        <BlurIn
          at={i * 60 + 4}
          gap={4}
          key={i}
          style={{
            color: CREAM,
            fontFamily: F.head,
            fontSize: 92 * u,
            fontWeight: 400,
            letterSpacing: "-0.02em",
            lineHeight: 1.08,
            maxWidth: 900 * u,
          }}
          text={text.principles[i] ?? ""}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 7. Voice: a glass prompt (bars 16–18) ---------- */
const Glass: React.FC<{
  text: string;
  typed: number;
  chip: string;
  w: number;
  caret?: boolean;
}> = ({ text, typed, chip, w, caret = true }) => {
  const f = useCurrentFrame();
  const { u } = useLayout();
  return (
    <div
      style={{
        backdropFilter: `blur(${30 * u}px)`,
        background: "rgba(236,232,222,0.07)",
        border: "1px solid rgba(236,232,222,0.22)",
        borderRadius: 26 * u,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.15), 0 ${30 * u}px ${80 * u}px rgba(0,0,0,0.35)`,
        padding: `${34 * u}px ${38 * u}px`,
        WebkitBackdropFilter: `blur(${30 * u}px)`,
        width: w,
      }}
    >
      <div
        style={{
          color: CREAM,
          fontFamily: F.body,
          fontSize: 38 * u,
          lineHeight: 1.3,
          minHeight: 96 * u,
        }}
      >
        {text.slice(0, Math.floor(typed))}
        {caret && (
          <span
            style={{
              background: CREAM,
              display: "inline-block",
              height: 40 * u,
              marginLeft: 2 * u,
              opacity: Math.floor(f / 10) % 2 ? 1 : 0.15,
              verticalAlign: "middle",
              width: 3 * u,
            }}
          />
        )}
      </div>
      <div
        style={{
          alignItems: "center",
          background: "rgba(236,232,222,0.12)",
          borderRadius: 99,
          color: CREAM,
          display: "inline-flex",
          fontFamily: F.body,
          fontSize: 24 * u,
          gap: 10 * u,
          marginTop: 26 * u,
          padding: `${10 * u}px ${18 * u}px`,
        }}
      >
        <svg
          fill="none"
          height={22 * u}
          stroke={CREAM}
          strokeWidth={1.8}
          viewBox="0 0 24 24"
          width={22 * u}
        >
          <rect height="18" rx="2" width="16" x="4" y="3" />
          <path d="M8 8h8M8 12h8M8 16h5" />
        </svg>
        {chip}
      </div>
    </div>
  );
};
const Voice: React.FC = () => {
  const text = useStudioText().film;
  const f = useCurrentFrame();
  const { u, width, vertical } = useLayout();
  const typed = interpolate(f, [20, 105], [0, text.prompt.length], clamp);
  const send = io(f, 118, 140);
  return (
    <AbsoluteFill>
      <Leak seed={3} tone="mint" />
      <Label style={{ left: 80 * u, position: "absolute", top: 70 * u }}>
        {text.voiceChapter}
      </Label>
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          transform: `translateY(${-send * 40 * u}px) scale(${1.04 - f * 0.0003})`,
        }}
      >
        <Glass
          chip={text.briefChip}
          text={text.prompt}
          typed={typed}
          w={vertical ? width * 0.86 : 1100 * u}
        />
        <div
          style={{
            alignItems: "center",
            display: "flex",
            gap: 16 * u,
            marginTop: 30 * u,
            opacity: send,
            transform: `translateY(${(1 - send) * 30}px)`,
            width: vertical ? width * 0.86 : 1100 * u,
          }}
        >
          <div
            style={{
              background: C.mint,
              borderRadius: 99,
              boxShadow: `0 0 ${16 * u}px ${C.mint}`,
              height: 10 * u,
              width: 10 * u,
            }}
          />
          <Label color={CREAM}>{text.readingSources}</Label>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 8. Mosaic (bars 18–20) ---------- */
const Tile: React.FC<{ kind: number; w: number; h: number }> = ({
  kind,
  w,
  h,
}) => {
  const text = useStudioText().film;
  const { u } = useLayout();
  const base: React.CSSProperties = {
    background: "#0f1211",
    border: "1px solid rgba(236,232,222,0.1)",
    borderRadius: 10 * u,
    height: h,
    overflow: "hidden",
    position: "relative",
    width: w,
  };
  const inner = (() => {
    switch (kind % 12) {
      case 0:
        return (
          <AbsoluteFill
            style={{
              alignItems: "center",
              background: C.cream,
              justifyContent: "center",
            }}
          >
            <Logo delay={-600} width={w * 0.7} />
          </AbsoluteFill>
        );
      case 1:
        return <Plate file="plate-2.jpg" index={5} />;
      case 2:
        return (
          <AbsoluteFill
            style={{
              color: CREAM,
              fontFamily: F.head,
              fontSize: h * 0.42,
              lineHeight: 1,
              padding: 24 * u,
            }}
          >
            {text.alphabetSample}
            <br />
            <span style={{ color: DIM, fontFamily: F.mono, fontSize: 14 * u }}>
              {text.weightRange}
            </span>
          </AbsoluteFill>
        );
      case 3:
        return (
          <AbsoluteFill style={{ flexDirection: "row" }}>
            {["#0D23BD", "#00AB8C", "#8489FF", "#E3C51F"].map((c) => (
              <div key={c} style={{ background: c, flex: 1 }} />
            ))}
          </AbsoluteFill>
        );
      case 4:
        return (
          <AbsoluteFill
            style={{ alignItems: "center", justifyContent: "center" }}
          >
            <Constellation seed={5} size={h * 1.4} />
          </AbsoluteFill>
        );
      case 5:
        return (
          <AbsoluteFill
            style={{
              background: C.primary,
              color: C.cream,
              fontFamily: F.head,
              fontSize: 34 * u,
              justifyContent: "flex-end",
              lineHeight: 1.15,
              padding: 28 * u,
            }}
          >
            {text.mosaicSlogan}
          </AbsoluteFill>
        );
      case 6:
        return (
          <>
            <Leak seed={9} tone="mint" />
            <AbsoluteFill
              style={{
                alignItems: "center",
                justifyContent: "center",
                transform: "scale(0.42)",
              }}
            >
              <Glass
                caret={false}
                chip={text.briefChip}
                text={text.prompt}
                typed={text.prompt.length}
                w={1100 * u}
              />
            </AbsoluteFill>
          </>
        );
      case 7:
        return (
          <AbsoluteFill
            style={{
              background: C.lightYellow,
              justifyContent: "space-between",
              padding: 28 * u,
            }}
          >
            <span
              style={{
                color: C.ink,
                fontFamily: F.mono,
                fontSize: 14 * u,
                letterSpacing: "0.18em",
              }}
            >
              {text.mosaicPrinciple}
            </span>
            <span
              style={{ color: C.ink, fontFamily: F.head, fontSize: 40 * u }}
            >
              {text.mosaicConfidence}
            </span>
          </AbsoluteFill>
        );
      case 8:
        return <Plate file="plate-3.jpg" index={2} />;
      case 9:
        return (
          <AbsoluteFill
            style={{
              alignItems: "center",
              background: C.mint,
              color: C.ink,
              fontFamily: F.mono,
              fontSize: 30 * u,
              justifyContent: "center",
            }}
          >
            {text.mosaicColorValue}
          </AbsoluteFill>
        );
      case 10:
        return (
          <AbsoluteFill
            style={{
              background: C.cream,
              color: C.ink,
              fontFamily: F.body,
              fontSize: 30 * u,
              fontWeight: 500,
              justifyContent: "center",
              lineHeight: 1.3,
              padding: 28 * u,
            }}
          >
            {text.mosaicTeam}
          </AbsoluteFill>
        );
      default:
        return <Plate file="plate-1.jpg" index={3} />;
    }
  })();
  return <div style={base}>{inner}</div>;
};
const Mosaic: React.FC = () => {
  const f = useCurrentFrame();
  const { u, width, height, vertical } = useLayout();
  const cols = vertical ? 3 : 4;
  const rows = vertical ? 5 : 3;
  const gap = 16 * u;
  const tw = (width * 1.06 - gap * (cols + 1)) / cols;
  const th = (height * 1.06 - gap * (rows + 1)) / rows;
  const pull = interpolate(f, [0, 150], [2.3, 1], { ...clamp, easing: inOut });
  const order = vertical
    ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 3, 5]
    : [1, 2, 3, 4, 8, 0, 6, 11, 9, 5, 10, 7];
  return (
    <AbsoluteFill style={{ background: "#050606" }}>
      <AbsoluteFill
        style={{
          left: -width * 0.03,
          top: -height * 0.03,
          transform: `scale(${pull})`,
        }}
      >
        <div
          style={{
            display: "grid",
            gap,
            gridAutoRows: `${th}px`,
            gridTemplateColumns: `repeat(${cols}, ${tw}px)`,
            padding: gap,
          }}
        >
          {order.map((k, i) => {
            const p = io(f, 4 + ((i * 5) % 30), 24 + ((i * 5) % 30));
            return (
              <div key={i} style={{ opacity: p }}>
                <Tile h={th} kind={k} w={tw} />
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 9. End (bars 20–23) ---------- */
const End: React.FC = () => {
  const text = useStudioText().film;
  const f = useCurrentFrame();
  const { u, width, vertical } = useLayout();
  return (
    <AbsoluteFill>
      <Leak intensity={0.45} seed={5} />
      <AbsoluteFill
        style={{
          alignItems: "center",
          flexDirection: "column",
          gap: 56 * u,
          justifyContent: "center",
        }}
      >
        <Logo
          delay={10}
          ink={CREAM}
          width={vertical ? width * 0.78 : width * 0.42}
        />
        <div style={{ maxWidth: "84%", textAlign: "center" }}>
          <BlurIn
            at={160}
            gap={3}
            style={{
              color: CREAM,
              fontFamily: F.head,
              fontSize: 44 * u,
              letterSpacing: "-0.01em",
              lineHeight: 1.25,
            }}
            text={text.closeLine}
          />
          <Label
            color={C.mint}
            style={{ marginTop: 24 * u, opacity: io(f, 190, 205) }}
          >
            {text.domain}
          </Label>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const SCENES: [number, number, React.FC][] = [
  [0, 4, Open],
  [4, 6, Gap],
  [6, 9, LogoBuild],
  [9, 11, Color],
  [11, 13, Type],
  [13, 16, Principles],
  [16, 18, Voice],
  [18, 20, Mosaic],
  [20, 23, End],
];

/** A short dip through black between chapters, with a soft flash. */
export const Cut: React.FC<{ at: number }> = ({ at }) => {
  const f = useCurrentFrame();
  const d = Math.abs(f - at);
  return (
    <AbsoluteFill
      style={{
        background: "#000",
        opacity: d < 6 ? (1 - d / 6) * 0.85 : 0,
        pointerEvents: "none",
      }}
    />
  );
};

const FilmContent: React.FC<{ audio?: AudioChoice }> = ({ audio }) => {
  const f = useCurrentFrame();
  const fadeIn = 1 - io(f, 0, 20);
  const fadeOut = io(f, FILM_TOTAL - 30, FILM_TOTAL);
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {SCENES.map(([a, z, S]) => (
        <Sequence durationInFrames={(z - a) * BAR} from={a * BAR} key={a}>
          <S />
        </Sequence>
      ))}
      {SCENES.slice(1).map(([a]) => (
        <Cut at={a * BAR} key={a} />
      ))}
      <Vignette />
      <Grain />
      <AbsoluteFill
        style={{ background: "#000", opacity: Math.max(fadeIn, fadeOut) }}
      />
      <Soundtrack audio={audio}>
        <Audio src={staticFile("film-score.wav")} />
      </Soundtrack>
    </AbsoluteFill>
  );
};

export const Film: React.FC<{
  audio?: AudioChoice;
  logo?: { id: string; svg: string };
  text: StudioText;
}> = ({
  audio,
  logo,
  text,
}) => (
  <StudioCompositionProvider logoSvg={logo?.svg} text={text}>
    <FilmContent audio={audio} />
  </StudioCompositionProvider>
);
