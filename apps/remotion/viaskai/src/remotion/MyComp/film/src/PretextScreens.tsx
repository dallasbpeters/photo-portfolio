import { Video } from "@remotion/media";
import type React from "react";
import {
  AbsoluteFill,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CREAM, fade, io, Label, Leak, useLayout } from "./Film";
import { C, F } from "./theme";

interface Box {
  h: number;
  w: number;
  x: number;
  y: number;
}

interface Step {
  /** Where the cursor clicks, in the screenshot's pixels. */
  click: [number, number];
  file: string;
  /** The part of the screen the camera pushes in on. */
  focus: Box;
  label: string;
  line: string;
  /** What the person asks Pretext, typed into its prompt. */
  prompt: string;
}

/** Pretext's five steps, each on its own screen, with what happens there. */
export const PRETEXT_STEPS: Step[] = [
  {
    click: [1035, 457],
    file: "1-setup.jpg",
    focus: { h: 250, w: 760, x: 350, y: 330 },
    label: "01 — Project setup",
    line: "Bring in the study. Pretext reads every table and figure.",
    prompt: "Read the protocol and both results files.",
  },
  {
    click: [409, 562],
    file: "2-results.jpg",
    focus: { h: 330, w: 760, x: 360, y: 390 },
    label: "02 — Results & findings",
    line: "Check each result and approve its finding.",
    prompt: "Turn Table 1 into a finding I can approve.",
  },
  {
    click: [1046, 505],
    file: "3-evidence.jpg",
    focus: { h: 330, w: 760, x: 355, y: 320 },
    label: "03 — Evidence screening",
    line: "Search the literature for every key finding.",
    prompt: "Find papers that support the apoptosis finding.",
  },
  {
    click: [1349, 331],
    file: "4-full-text.jpg",
    focus: { h: 420, w: 1040, x: 410, y: 310 },
    label: "04 — Full text review",
    line: "Link the passages that back each claim.",
    prompt: "Scan this paper for passages that back the claim.",
  },
  {
    click: [460, 588],
    file: "5-drafting.jpg",
    focus: { h: 300, w: 760, x: 355, y: 340 },
    label: "05 — Manuscript drafting",
    line: "Draft the paper from your findings, every source traced.",
    prompt: "Draft the Discussion from the approved findings.",
  },
];

/** Each step's clip (scripts/record-pretext.mjs): its own seconds, from the end of its page load. */
const CLIP_S: Record<string, number> = {
  "1-setup": 8.6,
  "2-results": 7.8,
  "3-evidence": 7.9,
  "4-full-text": 6.7,
  "5-drafting": 12.1,
};
/** The first second or so of a clip is the page loading: started after it. */
const SKIP_S = 1.1;

/** A browser window, the way the app is really seen: its bar, then the page. */
const Browser: React.FC<{ children: React.ReactNode; width: number }> = ({
  children,
  width,
}) => {
  const { u } = useLayout();
  const bar = 44 * u;
  return (
    <div
      style={{
        background: "#f6f5f1",
        border: "1px solid rgba(255,255,255,0.16)",
        borderRadius: 14 * u,
        boxShadow: "0 50px 140px rgba(0,0,0,0.6), 0 0 0 1px rgba(0,0,0,0.3)",
        overflow: "hidden",
        width,
      }}
    >
      <div
        style={{
          alignItems: "center",
          background: "#e9e7e1",
          display: "flex",
          gap: 8 * u,
          height: bar,
          padding: `0 ${16 * u}px`,
        }}
      >
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <span
            key={c}
            style={{
              background: c,
              borderRadius: "50%",
              height: 12 * u,
              width: 12 * u,
            }}
          />
        ))}
        <div
          style={{
            background: "#fff",
            borderRadius: 8 * u,
            color: "#5b5f5a",
            flex: 1,
            fontFamily: F.body,
            fontSize: 15 * u,
            margin: `0 ${60 * u}px`,
            padding: `${6 * u}px ${14 * u}px`,
            textAlign: "center",
          }}
        >
          pretext.viask.ai
        </div>
      </div>
      {children}
    </div>
  );
};

/** One step: the real app, filmed in use, in its window, whole. */
const Shot: React.FC<{ step: Step; local: number; len: number }> = ({
  step,
  local,
  len,
}) => {
  const { width, vertical, u } = useLayout();
  const { height } = useVideoConfig();
  // The window and its caption both fit on screen: the window is never cut.
  const frameW = vertical
    ? width * 0.94
    : Math.min(width * 0.74, height * 0.68 * 1.6);
  const name = step.file.replace(".jpg", "");
  const seconds = CLIP_S[name] ?? 8;
  // The clip's action fills the step: sped up a little when it runs long.
  const rate = Math.min(1.9, Math.max(1, (seconds - SKIP_S) / (len / 30)));
  const enter = io(local, 0, 18);
  const leave = io(local, len - 10, len);
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "flex-start",
        paddingTop: (vertical ? 300 : 120) * u,
        perspective: 1800 * u,
      }}
    >
      <div
        style={{
          opacity: enter * (1 - leave),
          transform: `translateY(${(1 - enter) * 90 * u - leave * 30 * u}px) rotateX(${(1 - enter) * 20}deg) scale(${0.96 + 0.04 * io(local, 0, len)})`,
        }}
      >
        <Browser width={frameW}>
          <Video
            muted
            playbackRate={rate}
            src={staticFile(`pretext/clips/${name}.webm`)}
            style={{
              display: "block",
              height: (frameW * 1000) / 1600,
              width: frameW,
            }}
            trimBefore={Math.round(SKIP_S * 30)}
          />
        </Browser>
      </div>
    </AbsoluteFill>
  );
};

/** Pretext in use: its five steps, each the real app, filmed. */
export const PretextScreens: React.FC<{ len: number }> = ({ len }) => {
  const f = useCurrentFrame();
  const { u, vertical } = useLayout();
  const each = Math.floor(len / PRETEXT_STEPS.length);
  return (
    <AbsoluteFill>
      <Leak intensity={0.35} seed={4} tone="mint" />
      <Label style={{ left: 80 * u, position: "absolute", top: 50 * u }}>
        Pretext in use
      </Label>
      {PRETEXT_STEPS.map((step, i) => {
        const local = f - i * each;
        const show = fade(local, 0, each, 10);
        return (
          <Sequence durationInFrames={each} from={i * each} key={step.file}>
            <Shot len={each} local={local} step={step} />
            <AbsoluteFill
              style={{
                alignItems: "center",
                flexDirection: "column",
                justifyContent: "flex-end",
                paddingBottom: (vertical ? 520 : 40) * u,
              }}
            >
              <div
                style={{
                  maxWidth: vertical ? "88%" : "64%",
                  opacity: show,
                  textAlign: "center",
                }}
              >
                <Label color={C.mint}>{step.label}</Label>
                <div
                  style={{
                    color: CREAM,
                    fontFamily: F.head,
                    fontSize: 30 * u,
                    lineHeight: 1.2,
                    marginTop: 8 * u,
                  }}
                >
                  {step.line}
                </div>
              </div>
            </AbsoluteFill>
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
