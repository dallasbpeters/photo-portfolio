import { Audio } from "@remotion/media";
import type React from "react";
import {
  AbsoluteFill,
  getInputProps,
  Img,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import {
  BlurIn,
  CREAM,
  Cut,
  DIM,
  Grain,
  inOut,
  io,
  Label,
  Leak,
  useLayout,
  Vignette,
} from "./Film";
import { Logo } from "./Logo";

// The Pretex[t] kit's logo: the one the render was given (the app's Render
// button sends it), or the copy in public/ (npm run sync-logo).
const givenPretext =
  typeof window === "undefined"
    ? undefined
    : (() => {
        try {
          return (getInputProps() as { pretextLogoSvg?: string })
            .pretextLogoSvg;
        } catch {
          // Use the baked-in logo when Remotion input props are unavailable.
        }
      })();
const PRETEXT_LOGO = givenPretext
  ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(givenPretext)}`
  : staticFile("pretext/logo-on-light.svg");

import type { StudioText } from "../../../../../types/copy";
import type { AudioChoice } from "../../../../../types/tracks";
import {
  StudioCompositionProvider,
  useStudioText,
} from "../../../../../types/copy-context";
import { PretextScreens } from "./PretextScreens";
import { C, F } from "./theme";
import { Soundtrack } from "./Soundtrack";

/**
 * The landing page film: who viaskai is, and what Pretext does. About 45
 * seconds. The words are the landing page's own; the screens are Pretext's
 * own, from its demo projects (public/pretext/).
 */
/**
 * Timed to public/discovery.wav: 153.34 BPM, its first downbeat at 0.095 s.
 * Cuts land on its bar lines; it ends on the phrase change at bar 32.
 */
const BPM = 153.34;
const DOWNBEAT_S = 0.095;
const BAR_S = (60 / BPM) * 4;
/** The video frame (30 fps) of the track's bar `n`. */
const atBar = (n: number) => Math.round((DOWNBEAT_S + n * BAR_S) * 30);
/** Ends on the track's phrase change at bar 40 (62.7 s). */
const BARS = 40;
export const LANDING_TOTAL = atBar(BARS);

/* ---------- 1. The promise ---------- */
const Promise_: React.FC = () => {
  const text = useStudioText().landing;
  const { u } = useLayout();
  return (
    <AbsoluteFill>
      <Leak intensity={0.7} />
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          padding: 120 * u,
          textAlign: "center",
        }}
      >
        <BlurIn
          accent={["decisive", "action."]}
          at={12}
          gap={6}
          style={{
            color: CREAM,
            fontFamily: F.head,
            fontSize: 78 * u,
            letterSpacing: "-0.02em",
            lineHeight: 1.12,
          }}
          text={text.promise}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 2. The gap ---------- */
const Gap: React.FC = () => {
  const text = useStudioText().landing;
  const f = useCurrentFrame();
  const { u, width, vertical } = useLayout();
  const span = io(f, 20, 90, 0, 1, inOut);
  const sideW = vertical ? width * 0.36 : width * 0.22;
  const Side: React.FC<{ label: string; body: string; at: number }> = ({
    label,
    body,
    at,
  }) => (
    <div
      style={{
        opacity: io(f, at, at + 20),
        transform: `translateY(${(1 - io(f, at, at + 20)) * 20 * u}px)`,
        width: sideW,
      }}
    >
      <Label color={C.mint}>{label}</Label>
      <div
        style={{
          color: CREAM,
          fontFamily: F.head,
          fontSize: 40 * u,
          lineHeight: 1.15,
          marginTop: 12 * u,
        }}
      >
        {body}
      </div>
    </div>
  );
  return (
    <AbsoluteFill style={{ background: "#07090a" }}>
      <AbsoluteFill
        style={{
          alignItems: "center",
          flexDirection: "column",
          gap: 70 * u,
          justifyContent: "center",
        }}
      >
        <div style={{ alignItems: "center", display: "flex", gap: 30 * u }}>
          <Side at={6} body={text.researchBody} label={text.researchLabel} />
          <svg
            height={40 * u}
            style={{ overflow: "visible" }}
            width={(vertical ? 0.12 : 0.26) * width}
          >
            <line
              stroke={DIM}
              strokeDasharray={`${8 * u} ${10 * u}`}
              strokeWidth={2 * u}
              x1={0}
              x2={span * (vertical ? 0.12 : 0.26) * width}
              y1={20 * u}
              y2={20 * u}
            />
          </svg>
          <Side at={40} body={text.decisionsBody} label={text.decisionsLabel} />
        </div>
        <div
          style={{ maxWidth: vertical ? "86%" : "64%", textAlign: "center" }}
        >
          <BlurIn
            at={100}
            gap={4}
            style={{
              color: DIM,
              fontFamily: F.body,
              fontSize: 34 * u,
              lineHeight: 1.35,
            }}
            text={text.gapLine}
          />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 3. viaskai ---------- */
const Viaskai: React.FC = () => {
  const text = useStudioText().landing;
  const { u, width, vertical } = useLayout();
  return (
    <AbsoluteFill>
      <Leak intensity={0.45} seed={2} />
      <AbsoluteFill
        style={{
          alignItems: "center",
          flexDirection: "column",
          gap: 60 * u,
          justifyContent: "center",
        }}
      >
        <Logo
          delay={6}
          ink={CREAM}
          width={vertical ? width * 0.78 : width * 0.42}
        />
        <div
          style={{ maxWidth: vertical ? "86%" : "62%", textAlign: "center" }}
        >
          <BlurIn
            accent={["intelligent", "infrastructure"]}
            at={150}
            gap={3}
            style={{
              color: CREAM,
              fontFamily: F.head,
              fontSize: 40 * u,
              lineHeight: 1.25,
            }}
            text={text.companyLine}
          />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 4. Pretext ---------- */
const Pretext: React.FC = () => {
  const text = useStudioText().landing;
  const f = useCurrentFrame();
  const { u, vertical } = useLayout();
  return (
    <AbsoluteFill style={{ background: C.cream }}>
      <AbsoluteFill
        style={{
          alignItems: "center",
          flexDirection: "column",
          gap: 40 * u,
          justifyContent: "center",
          padding: 100 * u,
          textAlign: "center",
        }}
      >
        {/* The kit's own Pretex[t] logo, not type set to look like it. */}
        <Img
          src={PRETEXT_LOGO}
          style={{
            height: "auto",
            opacity: io(f, 4, 24),
            transform: `scale(${io(f, 4, 40, 0.94, 1)})`,
            width: (vertical ? 620 : 720) * u,
          }}
        />
        <Label color={C.muted} style={{ opacity: io(f, 20, 36) }}>
          {text.productTagline}
        </Label>
        <div style={{ maxWidth: vertical ? "92%" : "62%" }}>
          <BlurIn
            at={50}
            gap={3}
            style={{
              color: C.mutedInk,
              fontFamily: F.body,
              fontSize: 34 * u,
              lineHeight: 1.35,
            }}
            text={text.productLine}
          />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- 5. Pretext in use: PretextScreens.tsx ---------- */
/** Sixteen bars: each of the five steps a little over three. */
const SCREENS_FROM = 20;
const SCREENS_TO = 36;
const Screens: React.FC = () => (
  <PretextScreens len={atBar(SCREENS_TO) - atBar(SCREENS_FROM)} />
);

/* ---------- 6. Close ---------- */
const Close: React.FC = () => {
  const text = useStudioText().landing;
  const f = useCurrentFrame();
  const { u, width, vertical } = useLayout();
  return (
    <AbsoluteFill>
      <Leak intensity={0.45} seed={5} />
      <AbsoluteFill
        style={{
          alignItems: "center",
          flexDirection: "column",
          gap: 50 * u,
          justifyContent: "center",
        }}
      >
        <Logo
          delay={-600}
          ink={CREAM}
          width={vertical ? width * 0.7 : width * 0.36}
        />
        <div style={{ textAlign: "center" }}>
          <BlurIn
            at={14}
            gap={4}
            style={{ color: CREAM, fontFamily: F.head, fontSize: 46 * u }}
            text={text.closeLine}
          />
          <Label
            color={C.mint}
            style={{ marginTop: 26 * u, opacity: io(f, 50, 66) }}
          >
            {text.email}
          </Label>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/** Each scene from bar to bar of the track. */
const SCENES: [number, number, React.FC][] = [
  [0, 4, Promise_],
  [4, 10, Gap],
  [10, 16, Viaskai],
  [16, 20, Pretext],
  [SCREENS_FROM, SCREENS_TO, Screens],
  [SCREENS_TO, BARS, Close],
];

const LandingContent: React.FC<{ audio?: AudioChoice }> = ({ audio }) => {
  const f = useCurrentFrame();
  const fadeIn = 1 - io(f, 0, 20);
  const fadeOut = io(f, LANDING_TOTAL - 30, LANDING_TOTAL);
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {SCENES.map(([a, z, S]) => (
        <Sequence
          durationInFrames={atBar(z) - atBar(a)}
          from={atBar(a)}
          key={a}
        >
          <S />
        </Sequence>
      ))}
      {SCENES.slice(1).map(([a]) => (
        <Cut at={atBar(a)} key={a} />
      ))}
      <Vignette />
      <Grain amount={0.2} />
      <AbsoluteFill
        style={{ background: "#000", opacity: Math.max(fadeIn, fadeOut) }}
      />
      <Soundtrack audio={audio}>
        <Audio
          src={staticFile("discovery.wav")}
          volume={(frame) => 1 - io(frame, LANDING_TOTAL - 60, LANDING_TOTAL)}
        />
      </Soundtrack>
    </AbsoluteFill>
  );
};

export const Landing: React.FC<{
  audio?: AudioChoice;
  logo?: { id: string; svg: string };
  text: StudioText;
}> = ({
  audio,
  logo,
  text,
}) => (
  <StudioCompositionProvider logoSvg={logo?.svg} text={text}>
    <LandingContent audio={audio} />
  </StudioCompositionProvider>
);
