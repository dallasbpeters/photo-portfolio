import { Audio } from "@remotion/media";
import React from "react";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  Sequence,
  spring,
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
import { Logo } from "./Logo";
import { CLOUDS } from "./logoData";
import { BEAT, b, C, F } from "./theme";
import { Soundtrack } from "./Soundtrack";

export const TOTAL = b(72);

const ease = Easing.bezier(0.22, 1, 0.36, 1);
const useLayout = () => {
  const { width, height } = useVideoConfig();
  const u = Math.min(width, height) / 1080;
  return { height, u, vertical: height > width, width };
};
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const io = (f: number, a: number, z: number, from = 0, to = 1) =>
  interpolate(f, [a, z], [from, to], { ...clamp, easing: ease });

/** A word that rises out of a mask on its frame. */
const Word: React.FC<{
  at: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ at, children, style }) => {
  const f = useCurrentFrame();
  const y = io(f, at, at + 7, 105, 0);
  return (
    <span
      style={{
        display: "inline-block",
        marginBottom: "-0.08em",
        overflow: "hidden",
        paddingBottom: "0.08em",
        verticalAlign: "bottom",
      }}
    >
      <span
        style={{
          display: "inline-block",
          transform: `translateY(${y}%)`,
          ...style,
        }}
      >
        {children}
      </span>
    </span>
  );
};

const Caret: React.FC<{ color?: string; h: number; solidUntil?: number }> = ({
  color = C.mint,
  h,
  solidUntil = -1,
}) => {
  const f = useCurrentFrame();
  const on = f < solidUntil || Math.floor(f / 8) % 2 === 0;
  return (
    <span
      style={{
        background: color,
        display: "inline-block",
        height: h,
        marginLeft: h * 0.12,
        opacity: on ? 1 : 0,
        verticalAlign: "middle",
        width: h * 0.06,
      }}
    />
  );
};

const Label: React.FC<{
  children: React.ReactNode;
  color?: string;
  style?: React.CSSProperties;
}> = ({ children, color = C.muted, style }) => {
  const { u } = useLayout();
  return (
    <div
      style={{
        color,
        fontFamily: F.mono,
        fontSize: 22 * u,
        letterSpacing: "0.18em",
        textTransform: "uppercase",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Film grain, re-seeded every frame. */
const Grain: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{ mixBlendMode: "overlay", opacity: 0.22, pointerEvents: "none" }}
    >
      <svg height="100%" width="100%">
        <filter id="g">
          <feTurbulence
            baseFrequency="0.85"
            numOctaves="2"
            seed={f % 12}
            stitchTiles="stitch"
            type="fractalNoise"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect filter="url(#g)" height="100%" width="100%" />
      </svg>
    </AbsoluteFill>
  );
};

/* ---------- 1. Hook (beats 0–8) ---------- */
const Hook: React.FC = () => {
  const text = useStudioText().reel;
  const f = useCurrentFrame();
  const { u } = useLayout();
  const second = f >= b(4);
  const words = (second ? text.hookDecisions : text.hookResearch).split(" ");
  const start = second ? b(4) : 0;
  const push = interpolate(f, [0, b(8)], [1, 1.06]);
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        background: C.cream,
        justifyContent: "center",
      }}
    >
      <div
        style={{
          color: second ? C.primary : C.ink,
          fontFamily: F.head,
          fontSize: 150 * u,
          fontWeight: 600,
          letterSpacing: "-0.025em",
          lineHeight: 1.1,
          maxWidth: "84%",
          textAlign: "center",
          transform: `scale(${push})`,
        }}
      >
        {words.map((w, i) => {
          const last = i === words.length - 1;
          return (
            <React.Fragment key={w + i}>
              <span style={{ whiteSpace: "nowrap" }}>
                <Word at={start + b(i) + 1}>{w}</Word>
                {last && (
                  <Caret h={120 * u} solidUntil={start + b(words.length)} />
                )}
              </span>
              {last ? "" : " "}
            </React.Fragment>
          );
        })}
      </div>
      <Label style={{ bottom: 70 * u, position: "absolute" }}>
        {text.brandName}
      </Label>
    </AbsoluteFill>
  );
};

/* ---------- 2. The gap (beats 8–12) ---------- */
const Gap: React.FC = () => {
  const text = useStudioText().reel;
  const f = useCurrentFrame();
  const { u, vertical } = useLayout();
  const spread = io(f, 0, b(3.5), 0.15, 1);
  const word = (t: string, at: number) => (
    <div
      style={{
        color: C.cream,
        fontFamily: F.head,
        fontSize: 120 * u,
        fontWeight: 700,
        letterSpacing: "-0.02em",
      }}
    >
      <Word at={at}>{t}</Word>
    </div>
  );
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        background: C.ink,
        flexDirection: vertical ? "column" : "row",
        gap: 40 * u,
        justifyContent: "center",
      }}
    >
      {word(text.lab, 1)}
      <div
        style={{
          backgroundImage: `repeating-linear-gradient(${vertical ? "180deg" : "90deg"}, ${C.muted} 0 ${14 * u}px, transparent ${14 * u}px ${26 * u}px)`,
          height: vertical ? 520 * u * spread : 4 * u,
          position: "relative",
          width: vertical ? 4 * u : 640 * u * spread,
        }}
      >
        <Label
          color={C.mint}
          style={{
            background: C.ink,
            left: "50%",
            opacity: io(f, b(1.5), b(2)),
            padding: `${6 * u}px ${14 * u}px`,
            position: "absolute",
            top: "50%",
            transform: `translate(-50%, ${vertical ? "-50%" : "-260%"})`,
            whiteSpace: "nowrap",
          }}
        >
          {text.translationLayer}
        </Label>
      </div>
      {word(text.boardroom, b(1))}
    </AbsoluteFill>
  );
};

/* ---------- 3. Three hits (beats 12–16) ---------- */
const Hits: React.FC = () => {
  const text = useStudioText().reel;
  const f = useCurrentFrame();
  const { u } = useLayout();
  const i = f < b(1) ? 0 : f < b(2) ? 1 : 2;
  const looks = [
    { bg: C.primary, fg: C.cream, t: text.hits[0] ?? "" },
    { bg: C.cream, fg: C.ink, t: text.hits[1] ?? "" },
    { bg: C.mutedInk, fg: C.yellow, t: text.hits[2] ?? "" },
  ][i];
  const local = f - b(i);
  const s = interpolate(local, [0, b(i === 2 ? 2 : 1)], [1.08, 1], {
    ...clamp,
    easing: ease,
  });
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        background: looks.bg,
        justifyContent: "center",
      }}
    >
      <div
        style={{
          color: looks.fg,
          fontFamily: F.head,
          fontSize: 170 * u,
          fontWeight: 700,
          letterSpacing: "-0.03em",
          lineHeight: 1.05,
          maxWidth: "84%",
          textAlign: "center",
          transform: `scale(${s})`,
        }}
      >
        {looks.t}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- 4. Scattered evidence (beats 16–24), reused in 6 ---------- */
const SCATTER = [
  [-0.3, -0.26, -6],
  [0.27, -0.2, 5],
  [-0.05, 0.22, -3],
  [0.33, 0.24, 7],
  [-0.34, 0.12, 4],
  [0.05, -0.3, -5],
  [-0.16, -0.02, 8],
  [0.18, 0.04, -7],
];
const Card: React.FC<{
  title: string;
  i: number;
  style?: React.CSSProperties;
}> = ({ title, i, style }) => {
  const text = useStudioText().reel;
  const { u } = useLayout();
  const lines = [0.92, 0.78, 0.85, 0.6];
  return (
    <div
      style={{
        background: C.field,
        border: `${2 * u}px solid ${C.border}`,
        borderRadius: 14 * u,
        boxShadow: `0 ${18 * u}px ${50 * u}px rgba(2,4,2,0.12)`,
        padding: 28 * u,
        width: 420 * u,
        ...style,
      }}
    >
      <Label
        style={{
          color: [C.primary, C.mint, C.purple, C.muted][i % 4],
          fontSize: 16 * u,
        }}
      >{`0${i + 1} · ${text.sourceMarker}`}</Label>
      <div
        style={{
          color: C.ink,
          fontFamily: F.head,
          fontSize: 38 * u,
          fontWeight: 600,
          margin: `${10 * u}px 0 ${18 * u}px`,
        }}
      >
        {title}
      </div>
      {lines.map((w, k) => (
        <div
          key={k}
          style={{
            background: C.surface,
            borderRadius: 5 * u,
            height: 10 * u,
            marginTop: 10 * u,
            width: `${w * 100}%`,
          }}
        />
      ))}
    </div>
  );
};

const Scatter: React.FC = () => {
  const sources = useStudioText().reel.sources;
  const f = useCurrentFrame();
  const { u, width, height, vertical } = useLayout();
  const zoom = interpolate(f, [0, b(7)], [1, 1.18]);
  const rot = interpolate(f, [0, b(7)], [0, -2]);
  const dark = f >= b(7);
  return (
    <AbsoluteFill
      style={{ background: dark ? C.ink : C.surface, overflow: "hidden" }}
    >
      {!dark && (
        <AbsoluteFill style={{ transform: `scale(${zoom}) rotate(${rot}deg)` }}>
          {sources.map((t, i) => {
            const at = b(i) * (7 / 8);
            const sp = spring({
              config: { damping: 14, mass: 0.6 },
              fps: 30,
              frame: f - at,
            });
            const [x, y, r] = SCATTER[i];
            const sx = vertical ? x * 1.3 : x;
            const sy = vertical ? y * 1.4 : y;
            return (
              <div
                key={t}
                style={{
                  left: width / 2 + sx * width - 210 * u,
                  opacity: f < at ? 0 : 1,
                  position: "absolute",
                  top: height / 2 + sy * height - 120 * u,
                  transform: `scale(${sp}) rotate(${r * sp}deg)`,
                }}
              >
                <Card i={i} title={t} />
              </div>
            );
          })}
        </AbsoluteFill>
      )}
      {dark && (
        <AbsoluteFill
          style={{ alignItems: "center", justifyContent: "center" }}
        >
          <Caret h={110 * u} solidUntil={b(8)} />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

/* ---------- 5. Drop: brackets close the gap (beats 24–28) ---------- */
const Bracket: React.FC<{ side: "l" | "r"; h: number; color: string }> = ({
  side,
  h,
  color,
}) => {
  const t = h * 0.13;
  const arm = h * 0.3;
  const edge = side === "l" ? "Left" : "Right";
  return (
    <div
      style={
        {
          boxSizing: "border-box",
          height: h,
          width: arm,
          [`border${edge}`]: `${t}px solid ${color}`,
          borderBottom: `${t}px solid ${color}`,
          borderTop: `${t}px solid ${color}`,
        } as React.CSSProperties
      }
    />
  );
};

const Drop: React.FC = () => {
  const text = useStudioText().reel;
  const f = useCurrentFrame();
  const { u, width, vertical } = useLayout();
  const close = spring({
    config: { damping: 11, mass: 0.7, stiffness: 160 },
    fps: 30,
    frame: f - 1,
  });
  const second = f >= b(2);
  const shake = f < 8 ? Math.sin(f * 2.3) * (8 - f) * 1.2 * u : 0;
  const h = (second ? 220 : 300) * u;
  const off = interpolate(close, [0, 1], [width * 0.6, 0]);
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        background: C.primary,
        justifyContent: "center",
        transform: `translateX(${shake}px)`,
      }}
    >
      <div
        style={{
          alignItems: "center",
          display: "flex",
          gap: 36 * u,
          maxWidth: "94%",
        }}
      >
        <div style={{ flexShrink: 0, transform: `translateX(${-off}px)` }}>
          <Bracket color={C.mint} h={h} side="l" />
        </div>
        <div
          style={{
            color: C.cream,
            fontFamily: F.head,
            fontSize: (second ? 84 : vertical ? 120 : 150) * u,
            fontWeight: 700,
            letterSpacing: "-0.025em",
            lineHeight: 1.1,
            maxWidth: second ? 1100 * u : undefined,
            textAlign: "center",
          }}
        >
          {second ? (
            text.dropBetween.split(" ").map((part, index) => (
              <React.Fragment key={`${part}-${index}`}>
                {index > 0 ? " " : ""}
                <Word at={b(2) + index * 3 + 1}>{part}</Word>
              </React.Fragment>
            ))
          ) : (
            <span style={{ opacity: io(f, 4, 9) }}>{text.dropClose}</span>
          )}
        </div>
        <div style={{ flexShrink: 0, transform: `translateX(${off}px)` }}>
          <Bracket color={C.mint} h={h} side="r" />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- 6. Sources collapse into one brief (beats 28–32) ---------- */
const Brief: React.FC<{ appear: number; style?: React.CSSProperties }> = ({
  appear,
  style,
}) => {
  const text = useStudioText().reel;
  const f = useCurrentFrame();
  const { u } = useLayout();
  const sp = spring({ config: { damping: 15 }, fps: 30, frame: f - appear });
  return (
    <div
      style={{
        background: C.field,
        border: `${2 * u}px solid ${C.border}`,
        borderRadius: 20 * u,
        boxShadow: `0 ${30 * u}px ${80 * u}px rgba(13,35,189,0.18)`,
        opacity: sp,
        padding: 48 * u,
        transform: `scale(${0.85 + 0.15 * sp})`,
        width: 760 * u,
        ...style,
      }}
    >
      <div
        style={{
          alignItems: "center",
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        <Label color={C.primary}>{text.briefTitle}</Label>
        <Label style={{ fontSize: 18 * u }}>{text.sourceCount}</Label>
      </div>
      <div
        style={{
          color: C.ink,
          fontFamily: F.head,
          fontSize: 56 * u,
          fontWeight: 700,
          lineHeight: 1.15,
          margin: `${22 * u}px 0`,
        }}
      >
        {text.briefBody}
      </div>
      {[1, 0.9, 0.95, 0.7].map((w, k) => (
        <div
          key={k}
          style={{
            background: C.surface,
            borderRadius: 6 * u,
            height: 12 * u,
            marginTop: 14 * u,
            width: `${w * 100}%`,
          }}
        />
      ))}
      <div style={{ display: "flex", gap: 16 * u, marginTop: 40 * u }}>
        <div
          style={{
            background: C.primary,
            borderRadius: 10 * u,
            color: C.field,
            fontFamily: F.body,
            fontSize: 26 * u,
            fontWeight: 600,
            padding: `${18 * u}px ${28 * u}px`,
          }}
        >
          {text.shareAction}
        </div>
        <div
          style={{
            background: "transparent",
            border: `${2 * u}px solid ${C.border}`,
            borderRadius: 10 * u,
            color: C.ink,
            fontFamily: F.body,
            fontSize: 26 * u,
            fontWeight: 600,
            padding: `${16 * u}px ${26 * u}px`,
          }}
        >
          {text.viewSources}
        </div>
      </div>
    </div>
  );
};

const Collapse: React.FC = () => {
  const sources = useStudioText().reel.sources;
  const f = useCurrentFrame();
  const { u, width, height, vertical } = useLayout();
  const t = io(f, 0, b(1.6));
  return (
    <AbsoluteFill style={{ background: C.surface, overflow: "hidden" }}>
      {sources.map((s, i) => {
        const [x, y, r] = SCATTER[i];
        const sx = (vertical ? x * 1.3 : x) * (1 - t);
        const sy = (vertical ? y * 1.4 : y) * (1 - t);
        return (
          <div
            key={s}
            style={{
              left: width / 2 + sx * width - 210 * u,
              opacity: 1 - io(f, b(1.1), b(1.6)),
              position: "absolute",
              top: height / 2 + sy * height - 120 * u,
              transform: `rotate(${r * (1 - t)}deg) scale(${1 - 0.3 * t})`,
            }}
          >
            <Card i={i} title={s} />
          </div>
        );
      })}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <Brief appear={b(1.6)} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 7. Values (beats 32–40) ---------- */
const Values: React.FC = () => {
  const values = useStudioText().reel.values;
  const f = useCurrentFrame();
  const { u } = useLayout();
  const i = Math.min(3, Math.floor(f / b(2)));
  const v = [
    { bg: C.ink, fg: C.mint, t: values[0] ?? "" },
    { bg: C.cream, fg: C.ink, t: values[1] ?? "" },
    { bg: C.primary, fg: C.cream, t: values[2] ?? "" },
    { bg: C.lightYellow, fg: C.ink, t: values[3] ?? "" },
  ][i];
  const local = f - i * b(2);
  const words = v.t.split(" ");
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        background: v.bg,
        justifyContent: "center",
      }}
    >
      <Label
        color={v.fg}
        style={{
          left: 80 * u,
          opacity: 0.7,
          position: "absolute",
          top: 70 * u,
        }}
      >{`0${i + 1} / 04`}</Label>
      <div
        style={{
          color: v.fg,
          fontFamily: F.head,
          fontSize: 140 * u,
          fontWeight: 700,
          letterSpacing: "-0.03em",
          lineHeight: 1.08,
          maxWidth: "84%",
          textAlign: "center",
          transform: `scale(${interpolate(local, [0, b(2)], [1, 1.04])})`,
        }}
      >
        {words.map((w, k) => (
          <React.Fragment key={k}>
            <Word at={i * b(2) + k * 3}>{w}</Word>{" "}
          </React.Fragment>
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- 8. Sky type (beats 40–48) ---------- */
const SkyType: React.FC = () => {
  const textCopy = useStudioText().reel;
  const f = useCurrentFrame();
  const { u, vertical } = useLayout();
  const second = f >= b(4);
  const text = textCopy.skyLines[second ? 1 : 0] ?? "";
  const drift = f * 2.2;
  const reveal = io(f - (second ? b(4) : 0), 0, 10);
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        background: C.ink,
        justifyContent: "center",
      }}
    >
      <div
        style={{
          backgroundClip: "text",
          // eslint-disable-next-line @remotion/no-background-image -- cloud layers are clipped into the animated word.
          backgroundImage: `url(${CLOUDS["cloud-sprite-8"]}), url(${CLOUDS["cloud-sprite"]}), url(${CLOUDS["cloud-sprite-2"]}), linear-gradient(180deg, ${C.skyTop}, ${C.skyBottom})`,
          backgroundPosition: `${drift * 1.6}px 70%, ${drift}px 10%, ${drift * 0.6}px 40%, 0 0`,
          backgroundRepeat: "repeat-x, repeat-x, repeat-x, no-repeat",
          backgroundSize: `${700 * u}px auto, ${520 * u}px auto, ${420 * u}px auto, 100% 100%`,
          clipPath: `inset(0 ${100 - reveal * 100}% 0 0)`,
          color: "transparent",
          fontFamily: F.head,
          fontSize: (vertical ? 140 : 190) * u,
          fontWeight: 700,
          letterSpacing: "-0.035em",
          lineHeight: 1.05,
          maxWidth: "88%",
          textAlign: "center",
          WebkitBackgroundClip: "text",
        }}
      >
        {text}
      </div>
      <Label color={C.mint} style={{ bottom: 70 * u, position: "absolute" }}>
        {textCopy.skyFooters[second ? 1 : 0] ?? ""}
      </Label>
    </AbsoluteFill>
  );
};

/* ---------- 9. Product UI (beats 48–56) ---------- */
const AppUI: React.FC = () => {
  const text = useStudioText().reel;
  const f = useCurrentFrame();
  const { u, vertical } = useLayout();
  const push = interpolate(f, [0, b(8)], [0.94, 1.04]);
  const done = Math.min(8, Math.floor(f / BEAT) + 1);
  const progress = done / 8;
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        background: C.primary,
        justifyContent: "center",
      }}
    >
      <div
        style={{
          background: C.cream,
          borderRadius: 24 * u,
          boxShadow: `0 ${40 * u}px ${120 * u}px rgba(0,0,0,0.35)`,
          overflow: "hidden",
          transform: `scale(${push})`,
          width: vertical ? 960 * u : 1560 * u,
        }}
      >
        <div
          style={{
            alignItems: "center",
            borderBottom: `${2 * u}px solid ${C.border}`,
            display: "flex",
            gap: 12 * u,
            padding: `${20 * u}px ${28 * u}px`,
          }}
        >
          {[C.border, C.border, C.border].map((c, k) => (
            <div
              key={k}
              style={{
                background: c,
                borderRadius: 99,
                height: 16 * u,
                width: 16 * u,
              }}
            />
          ))}
          <Label style={{ fontSize: 18 * u, marginLeft: 20 * u }}>
            {text.newBrief}
          </Label>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: vertical ? "column" : "row",
          }}
        >
          <div
            style={{
              borderRight: vertical ? "none" : `${2 * u}px solid ${C.border}`,
              flex: 1,
              padding: 36 * u,
            }}
          >
            <Label color={C.primary} style={{ marginBottom: 20 * u }}>
              {text.sourcesLabel}
            </Label>
            {text.sources.map((s, i) => {
              const on = i < done;
              const pop = spring({
                config: { damping: 12 },
                fps: 30,
                frame: f - i * BEAT,
              });
              return (
                <div
                  key={s}
                  style={{
                    alignItems: "center",
                    borderBottom: `${1.5 * u}px solid ${C.border}`,
                    display: "flex",
                    gap: 18 * u,
                    padding: `${14 * u}px 0`,
                  }}
                >
                  <div
                    style={{
                      background: on ? C.mint : "transparent",
                      border: `${2 * u}px solid ${on ? C.mint : C.border}`,
                      borderRadius: 8 * u,
                      color: C.field,
                      display: "grid",
                      fontFamily: F.body,
                      fontSize: 20 * u,
                      fontWeight: 600,
                      height: 30 * u,
                      placeItems: "center",
                      transform: `scale(${on ? 0.8 + 0.2 * pop : 1})`,
                      width: 30 * u,
                    }}
                  >
                    {on ? "✓" : ""}
                  </div>
                  <div
                    style={{
                      color: on ? C.ink : C.muted,
                      fontFamily: F.body,
                      fontSize: 28 * u,
                    }}
                  >
                    {s}
                  </div>
                  <div
                    style={{
                      color: C.muted,
                      fontFamily: F.mono,
                      fontSize: 18 * u,
                      marginLeft: "auto",
                    }}
                  >
                    {on ? text.sourceRead : text.sourceQueued}
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ background: C.field, flex: 1, padding: 36 * u }}>
            <Label color={C.primary} style={{ marginBottom: 20 * u }}>
              {text.briefLabel}
            </Label>
            <div
              style={{
                color: C.ink,
                fontFamily: F.head,
                fontSize: 48 * u,
                fontWeight: 700,
                lineHeight: 1.15,
              }}
            >
              {text.readyBrief}
            </div>
            {[0.95, 0.88, 0.92, 0.6, 0.8, 0.7].map((w, k) => (
              <div
                key={k}
                style={{
                  background: k === 3 ? C.lightYellow : C.surface,
                  borderRadius: 6 * u,
                  height: 12 * u,
                  marginTop: 18 * u,
                  width: `${w * 100 * Math.min(1, Math.max(0, progress * 6 - k))}%`,
                }}
              />
            ))}
            <div
              style={{
                background: C.surface,
                borderRadius: 4 * u,
                height: 8 * u,
                marginTop: 40 * u,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  background: C.mint,
                  height: "100%",
                  width: `${progress * 100}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- 10. End card (beats 56–72) ---------- */
const End: React.FC = () => {
  const text = useStudioText().reel;
  const f = useCurrentFrame();
  const { u, width, vertical } = useLayout();
  const s = (sec: number) => sec * 30;
  const logoW = vertical ? width * 0.8 : width * 0.5;
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        background: C.cream,
        flexDirection: "column",
        gap: 60 * u,
        justifyContent: "center",
      }}
    >
      <Logo width={logoW} />
      <div style={{ maxWidth: "84%", textAlign: "center" }}>
        <div
          style={{
            color: C.mutedInk,
            fontFamily: F.head,
            fontSize: 54 * u,
            fontWeight: 600,
            letterSpacing: "-0.02em",
            lineHeight: 1.2,
            opacity: io(f, s(4.6), s(5.2)),
            transform: `translateY(${io(f, s(4.6), s(5.2), 20, 0) * u}px)`,
          }}
        >
          {text.endLine}
        </div>
        <Label
          color={C.primary}
          style={{ marginTop: 28 * u, opacity: io(f, s(5.4), s(5.9)) }}
        >
          {text.domain}
        </Label>
      </div>
    </AbsoluteFill>
  );
};

const SCENES: [number, number, React.FC][] = [
  [0, 8, Hook],
  [8, 12, Gap],
  [12, 16, Hits],
  [16, 24, Scatter],
  [24, 28, Drop],
  [28, 32, Collapse],
  [32, 40, Values],
  [40, 48, SkyType],
  [48, 56, AppUI],
  [56, 72, End],
];

const ReelContent: React.FC<{ audio?: AudioChoice }> = ({ audio }) => (
  <AbsoluteFill style={{ background: C.cream }}>
    {SCENES.map(([a, z, S]) => (
      <Sequence durationInFrames={b(z - a)} from={b(a)} key={a}>
        <S />
      </Sequence>
    ))}
    <Grain />
    <Soundtrack audio={audio}>
      <Audio src={staticFile("track.wav")} />
    </Soundtrack>
  </AbsoluteFill>
);

export const Reel: React.FC<{
  audio?: AudioChoice;
  logo?: { id: string; svg: string };
  text: StudioText;
}> = ({
  audio,
  logo,
  text,
}) => (
  <StudioCompositionProvider logoSvg={logo?.svg} text={text}>
    <ReelContent audio={audio} />
  </StudioCompositionProvider>
);
