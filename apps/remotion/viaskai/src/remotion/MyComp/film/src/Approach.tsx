import { Audio } from "@remotion/media";
import type React from "react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AbsoluteFill,
  getInputProps,
  Img,
  Sequence,
  staticFile,
  useCurrentFrame,
  useDelayRender,
} from "remotion";
import type { StudioText } from "../../../../../types/copy";
import type { AudioChoice } from "../../../../../types/tracks";
import {
  StudioCompositionProvider,
  useStudioText,
} from "../../../../../types/copy-context";
import { AUDIO } from "./approachAudio";
import { type LogoShape, readLogo, sizedSvg } from "./approachLogo";
import { createMarks } from "./approachMarks";
import { ORDER } from "./approachOrder";
import {
  cues,
  FPS,
  type Ground,
  type Line,
  musicLevel,
  PARTS,
  type Part,
  place,
  timing,
} from "./approachScript.mjs";
import {
  BlurIn,
  CREAM,
  Cut,
  DIM,
  Grain,
  io,
  Label,
  Leak,
  useLayout,
  Vignette,
} from "./Film";
import { C, F } from "./theme";
import { Soundtrack } from "./Soundtrack";

/**
 * The thinking, the approach and the audience: the third film, beside Film and
 * Landing. The words are in approachScript.mjs, the drawing in approachMarks.ts.
 * The voice, the music, the sounds and the logo come from scripts/approach.mjs, and the
 * scenes take their length from the recorded voice.
 */
const T = timing(AUDIO.seconds, AUDIO.beat);
const fr = (s: number) => Math.round(s * FPS);
export const APPROACH_TOTAL = fr(T.total);

const onCream = (g: Ground) => g === "cream";

const Back: React.FC<{ ground: Ground; seed: number }> = ({ ground, seed }) => {
  const f = useCurrentFrame();
  if (ground === "cream") {
    return <AbsoluteFill style={{ background: C.cream }} />;
  }
  if (ground === "flat") {
    return <AbsoluteFill style={{ background: "#07090a" }} />;
  }
  if (ground === "mint") {
    return <Leak intensity={0.5} seed={seed} tone="mint" />;
  }
  return (
    <Leak intensity={ground === "blue" ? io(f, 0, 100) : 0.45} seed={seed} />
  );
};

const Words: React.FC<{ line: Line; part: Part; last: boolean }> = ({
  line,
  part,
  last,
}) => {
  const f = useCurrentFrame();
  const { u, vertical } = useLayout();
  const at = place(vertical);
  const len = fr(T.lines[line.id].z) - fr(T.lines[line.id].a);
  const words = (line.text ?? "").split(" ").filter(Boolean).length;
  const gap = words > 12 ? 2 : 4;
  const out = last ? 1e9 : len - 2;
  const paper = onCream(part.ground);
  const size = (line.size ?? 84) * (line.center && vertical ? 0.92 : 1) * u;
  const head: React.CSSProperties = {
    color: paper ? C.ink : CREAM,
    fontFamily: F.head,
    fontSize: size,
    fontWeight: 400,
    letterSpacing: "-0.02em",
    lineHeight: size / u > 66 ? 1.1 : 1.2,
    textWrap: "balance",
  };
  if (line.center) {
    return (
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <BlurIn
          accent={line.accent}
          at={12}
          gap={6}
          out={out}
          style={{
            ...head,
            maxWidth: (vertical ? 900 : 1240) * u,
            textAlign: "center",
          }}
          text={line.text ?? ""}
        />
      </AbsoluteFill>
    );
  }
  const subAt = 10 + words * gap + 8;
  return (
    <div
      style={{
        left: at.x * u,
        position: "absolute",
        top: (at.top + (part.label ? 62 : 0)) * u,
        width: at.width * u,
      }}
    >
      <BlurIn
        accent={line.accent}
        at={6}
        gap={gap}
        out={out}
        style={head}
        text={line.text ?? ""}
      />
      {line.sub ? (
        <div
          style={{
            color: paper ? C.muted : DIM,
            fontFamily: F.body,
            fontSize: 36 * u,
            lineHeight: 1.4,
            marginTop: 30 * u,
            maxWidth: 700 * u,
            opacity: Math.min(
              io(f, subAt, subAt + 18),
              1 - io(f, out - 14, out)
            ),
            textWrap: "balance",
          }}
        >
          {line.sub}
        </div>
      ) : null}
    </div>
  );
};

const Roles: React.FC = () => {
  const text = useStudioText().approach;
  const { u, vertical } = useLayout();
  const at = place(vertical);
  return (
    <>
      {text.roles.map((r, i) => (
        <div
          key={r}
          style={{
            left: at.x * u,
            position: "absolute",
            top: (at.top + 62 + i * at.roleStep) * u,
            width: at.width * u,
          }}
        >
          <BlurIn
            at={fr(T.roles[i])}
            gap={3}
            style={{
              color: CREAM,
              fontFamily: F.head,
              fontSize: at.role * u,
              fontWeight: 400,
              letterSpacing: "-0.015em",
              lineHeight: 1.2,
            }}
            text={r}
          />
        </div>
      ))}
    </>
  );
};

interface Given {
  height: number;
  shape: LogoShape;
  url: string;
  width: number;
}

/** The logo picked for this film, public/approach/logo.svg, or else the one the app's Render button sends. */
const useLogo = () => {
  const { cancelRender, continueRender, delayRender } = useDelayRender();
  const [logo, setLogo] = useState<Given | null>(null);
  const [handle] = useState(() => delayRender("Reading the logo"));
  useEffect(() => {
    (async () => {
      const picked = await fetch(staticFile("approach/logo.svg"))
        .then((r) => (r.ok ? r.text() : ""))
        .catch(() => "");
      let suppliedLogo = "";
      try {
        suppliedLogo =
          (getInputProps() as { viaskaiLogoSvg?: string }).viaskaiLogoSvg ?? "";
      } catch {
        suppliedLogo = "";
      }
      const text: string = /<svg\b/.test(picked) ? picked : suppliedLogo;
      if (!/<svg\b/.test(text)) {
        throw new Error("No logo yet. Run: node scripts/approach.mjs logo");
      }
      const { svg, width, height } = sizedSvg(text, 1600);
      const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      const img = new Image();
      img.src = url;
      await img.decode();
      const cv = document.createElement("canvas");
      cv.width = width;
      cv.height = height;
      const c = cv.getContext("2d", { willReadFrequently: true })!;
      c.drawImage(img, 0, 0, width, height);
      setLogo({
        height,
        shape: readLogo(
          c.getImageData(0, 0, width, height).data,
          width,
          height
        ),
        url,
        width,
      });
      continueRender(handle);
    })().catch(cancelRender);
  }, [cancelRender, continueRender, handle]);
  return logo;
};

/** Centred by its ink, not its file: 0.4 of a wide frame, 0.76 of a tall one. */
const fitLogo = (
  logo: Given,
  width: number,
  height: number,
  vertical: boolean
) => {
  const { box } = logo.shape;
  const k = Math.min(
    (width * (vertical ? 0.76 : 0.4)) / box.w,
    (height * 0.3) / box.h
  );
  return {
    k,
    x: width / 2 - (box.x + box.w / 2) * k,
    y: height / 2 - (box.y + box.h / 2) * k,
  };
};

const Marks: React.FC<{
  marks: ReturnType<typeof createMarks>;
  color: string;
}> = ({ marks, color }) => {
  const f = useCurrentFrame();
  const { width, height } = useLayout();
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current?.getContext("2d");
    if (!c) {
      return;
    }
    c.clearRect(0, 0, width, height);
    marks.draw(c, f / FPS, color);
  }, [marks, f, color, width, height]);
  return (
    <canvas
      height={height}
      ref={ref}
      style={{ inset: 0, position: "absolute" }}
      width={width}
    />
  );
};

const ApproachContent: React.FC<{ audio?: AudioChoice }> = ({ audio }) => {
  const text = useStudioText().approach;
  const f = useCurrentFrame();
  const { u, width, height, vertical } = useLayout();
  const at = place(vertical);
  const logo = useLogo();
  const drawn = useMemo(() => {
    if (!logo) {
      return null;
    }
    const box = fitLogo(logo, width, height, vertical);
    const brackets = logo.shape.pieces.map(
      ([x, y, w, h]) =>
        [box.x + x * box.k, box.y + y * box.k, w * box.k, h * box.k] as [
          number,
          number,
          number,
          number,
        ]
    );
    return {
      box,
      marks: createMarks({
        brackets,
        color: logo.shape.color,
        height,
        order: vertical ? ORDER.tall : ORDER.wide,
        time: T,
        width,
      }),
    };
  }, [logo, width, height, vertical]);
  const currentGround =
    PARTS.find((p) => f < fr(T.parts[p.id].z))?.ground ??
    PARTS.at(-1)?.ground ??
    "cream";
  const fadeIn = 1 - io(f, 0, 20);
  const fadeOut = io(f, APPROACH_TOTAL - 30, APPROACH_TOTAL);
  const span = (id: string) => ({
    durationInFrames: fr(T.parts[id].z) - fr(T.parts[id].a),
    from: fr(T.parts[id].a),
  });
  const editableParts = PARTS.map((part) => ({
    ...part,
    label: text.labels[part.id as keyof typeof text.labels] ?? part.label,
    lines: part.lines.map((line) => ({
      ...line,
      sub: text.lines[`${line.id}Sub` as keyof typeof text.lines] ?? line.sub,
      text: text.lines[line.id as keyof typeof text.lines] ?? line.text ?? "",
    })),
  }));
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      {editableParts.map((p, i) => (
        <Sequence key={p.id} name={p.id} {...span(p.id)}>
          <Back ground={p.ground} seed={i} />
        </Sequence>
      ))}
      {logo && drawn ? (
        <>
          <Marks
            color={onCream(currentGround) ? C.ink : CREAM}
            marks={drawn.marks}
          />
          <Img
            src={logo.url}
            style={{
              height: logo.height * drawn.box.k,
              left: drawn.box.x,
              maxWidth: "none",
              opacity: drawn.marks.handover(f / FPS),
              position: "absolute",
              top: drawn.box.y,
              width: logo.width * drawn.box.k,
            }}
          />
        </>
      ) : null}
      {editableParts.map((p) =>
        p.label ? (
          <Sequence key={p.id} name={`${p.id} label`} {...span(p.id)}>
            <Label
              color={C.mint}
              style={{
                left: at.x * u,
                opacity: io(
                  f,
                  fr(T.parts[p.id].a) + 4,
                  fr(T.parts[p.id].a) + 22
                ),
                position: "absolute",
                top: at.top * u,
              }}
            >
              {p.label}
            </Label>
          </Sequence>
        ) : null
      )}
      {editableParts.map((p) =>
        p.lines.map((l, j) =>
          l.text ? (
            <Sequence
              durationInFrames={fr(T.lines[l.id].z) - fr(T.lines[l.id].a)}
              from={fr(T.lines[l.id].a)}
              key={l.id}
              name={l.id}
            >
              <Words last={j === p.lines.length - 1} line={l} part={p} />
            </Sequence>
          ) : null
        )
      )}
      <Sequence durationInFrames={fr(T.lines.roles.z)} name="roles">
        <Roles />
      </Sequence>
      {PARTS.slice(1).map((p) => (
        <Cut at={fr(T.parts[p.id].a)} key={p.id} />
      ))}
      {/* lighter on the cream, where the full vignette reads as dirt */}
      <AbsoluteFill
        style={{
          opacity: onCream(currentGround) ? 0.35 : 1,
          pointerEvents: "none",
        }}
      >
        <Vignette />
      </AbsoluteFill>
      <Grain amount={0.2} />
      <AbsoluteFill
        style={{ background: "#000", opacity: Math.max(fadeIn, fadeOut) }}
      />
      {Object.entries(AUDIO.voice).map(([id, file]) =>
        T.lines[id] ? (
          <Sequence
            from={fr(T.lines[id].voiceAt)}
            key={id}
            name={`voice: ${id}`}
          >
            <Audio src={staticFile(file)} />
          </Sequence>
        ) : null
      )}
      {cues(T).map(({ sound, t }, i) => {
        const s = AUDIO.sounds[sound];
        return s ? (
          <Sequence
            from={fr(Math.max(0, t - s.lead))}
            key={i}
            name={`sound: ${sound}`}
          >
            <Audio src={staticFile(s.file)} />
          </Sequence>
        ) : null;
      })}
      <Soundtrack
        audio={audio}
        level={(frame) => musicLevel(frame / FPS, T, AUDIO.seconds)}
      >
        {AUDIO.music ? (
          <Audio
            src={staticFile(AUDIO.music)}
            volume={(frame) => musicLevel(frame / FPS, T, AUDIO.seconds)}
          />
        ) : null}
      </Soundtrack>
    </AbsoluteFill>
  );
};

export const Approach: React.FC<{
  audio?: AudioChoice;
  logo?: { id: string; svg: string };
  text: StudioText;
}> = ({
  audio,
  logo,
  text,
}) => (
  <StudioCompositionProvider logoSvg={logo?.svg} text={text}>
    <ApproachContent audio={audio} />
  </StudioCompositionProvider>
);
