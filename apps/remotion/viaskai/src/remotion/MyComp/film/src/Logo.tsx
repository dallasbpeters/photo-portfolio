import type React from "react";
import { useMemo } from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import { useStudioLogo } from "../../../../../types/copy-context";
import { fitLogo } from "../scripts/fitLogo.mjs";
import {
  BRACKETS,
  CLOUDS,
  FIT,
  FIT_TRANSFORM,
  LAYOUT,
  MINT,
  SKAI,
  VIA,
} from "./logoData";
import * as baked from "./logoBaked";

const INK = "#2c312b";
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const draw = Easing.bezier(0.45, 0, 0.25, 1);
const out = Easing.bezier(0.22, 1, 0.36, 1);
const lin = (
  t: number,
  a: number,
  z: number,
  from = 0,
  to = 1,
  easing?: (n: number) => number
) => interpolate(t, [a, z], [from, to], { ...clamp, easing });

/** Far to near: sprite, x, y, scale, opacity, travel, seconds, delay — as in the kit's reveal. */
const DRIFT: [
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
][] = [
  ["cloud-sprite-2", 144, 18, 0.45, 0.45, 1102, 150, -15],
  ["cloud-sprite-8", 155, 40, 0.42, 0.45, 1155, 150, -90],
  ["cloud-sprite", 83, 24, 0.62, 0.6, 899, 100, -35],
  ["cloud-sprite-2", 72, 70, 0.65, 0.6, 874, 100, -85],
  ["cloud-sprite-8", -18, 62, 0.9, 0.78, 731, 64, -35.2],
];
const SPRITE_H: Record<string, number> = {
  "cloud-sprite": 212,
  "cloud-sprite-2": 132,
  "cloud-sprite-8": 187,
};

/** The kit's animated [via]skai reveal, driven by the frame instead of CSS time. */
export const Logo: React.FC<{
  width: number;
  ink?: string;
  delay?: number;
}> = ({ width, ink = INK, delay = 0 }) => {
  const logoSvg = useStudioLogo();
  const selected = useMemo(() => {
    if (!logoSvg) return null;
    try {
      return fitLogo(logoSvg) as Omit<typeof baked, "CLOUDS">;
    } catch {
      return null;
    }
  }, [logoSvg]);
  const brackets = selected?.BRACKETS ?? BRACKETS;
  const fit = selected?.FIT ?? FIT;
  const fitTransform = selected?.FIT_TRANSFORM ?? FIT_TRANSFORM;
  const layout = selected?.LAYOUT ?? LAYOUT;
  const mint = selected?.MINT ?? MINT;
  const skai = selected?.SKAI ?? SKAI;
  const via = selected?.VIA ?? VIA;
  const t = (useCurrentFrame() - delay) / 30;
  const C = layout.caretX;
  const caretX = t < 0.35 ? C[0] : t < 0.6 ? C[1] : t < 0.82 ? C[2] : C[3];
  const line = 2.4 / fit.s;
  const p = t / 1.6;
  const caretOn =
    t < 1.6 &&
    (p < 0.11 ||
      (p >= 0.219 && p < 0.62) ||
      (p >= 0.74 && p < 0.86) ||
      p >= 0.94);
  const slide = lin(t, 3.3, 4.1, 18, 0, out);
  const strokeOp = 1 - lin(t, 3.0, 3.5);
  const delays = [1.5, 1.72, 1.94, 2.16];
  return (
    <svg
      height={(width * 190) / 642}
      style={{ overflow: "visible" }}
      viewBox="0 0 642 190"
      width={width}
    >
      <defs>
        <linearGradient
          gradientUnits="userSpaceOnUse"
          id="sky"
          x1="0"
          x2="0"
          y1="10"
          y2="150"
        >
          <stop offset="0" stopColor="#1c3fb8" />
          <stop offset="1" stopColor="#2a7fd0" />
        </linearGradient>
        <clipPath id="skai-clip">
          {skai.map((d) => (
            <path d={d} key={d} transform={fitTransform} />
          ))}
        </clipPath>
      </defs>
      {brackets.map((d, i) => (
        <g key={d}>
          <path
            d={d}
            fill={mint}
            opacity={lin(t, 4.05, 4.5)}
            transform={fitTransform}
          />
          <path
            d={d}
            fill="none"
            pathLength={1}
            stroke={mint}
            strokeDasharray={1}
            strokeDashoffset={
              1 - lin(t, 3.35 + i * 0.1, 4.2 + i * 0.1, 0, 1, draw)
            }
            strokeLinejoin="round"
            strokeOpacity={t < 3.35 ? 0 : 1 - lin(t, 4.4, 4.7)}
            strokeWidth={line}
            transform={fitTransform}
          />
        </g>
      ))}
      <g fill={ink} transform={`translate(${slide} 0)`}>
        {via.map((d, i) => (
          <path
            d={d}
            key={d}
            opacity={t >= [0.35, 0.6, 0.82][i] ? 1 : 0}
            transform={fitTransform}
          />
        ))}
        <rect
          fill={mint}
          height={layout.caretH}
          opacity={caretOn ? 1 : 0}
          width={6}
          x={caretX}
          y={layout.caretY}
        />
      </g>
      <g transform={`translate(${-slide} 0)`}>
        <g clipPath="url(#skai-clip)" opacity={lin(t, 2.7, 3.4)}>
          <rect
            fill="url(#sky)"
            height={layout.sky.h}
            width={layout.sky.w}
            x={layout.sky.x}
            y={layout.sky.y}
          />
          {DRIFT.map(([id, x, y, s, op, travel, dur, delay], k) => {
            const prog = ((((t - delay) / dur) % 1) + 1) % 1;
            return (
              <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
                <image
                  height={SPRITE_H[id]}
                  href={CLOUDS[id]}
                  opacity={op}
                  transform={`translate(${prog * travel} 0)`}
                  width={360}
                />
              </g>
            );
          })}
        </g>
        {skai.map((d, i) => (
          <path
            d={d}
            fill="none"
            key={d}
            pathLength={1}
            stroke={ink}
            strokeDasharray={1}
            strokeDashoffset={
              1 - lin(t, delays[i], delays[i] + 0.8, 0, 1, draw)
            }
            strokeLinejoin="round"
            strokeOpacity={t < delays[i] ? 0 : strokeOp}
            strokeWidth={line}
            transform={fitTransform}
          />
        ))}
      </g>
    </svg>
  );
};
