import { Audio } from "@remotion/media";
import type { FC } from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { AudioChoice } from "../../../../../types/tracks";
import { wordsOn } from "./audienceCards";
import { fitSize, HEAD_CUT, setLines } from "./audienceText";
import { MainFilmArt } from "./mainFilmArt";
import {
  COLORS,
  FPS,
  LOGO_AT,
  musicLevel,
  SCENES,
  type Scene,
} from "./mainFilmTiming";
import { Soundtrack } from "./Soundtrack";
import { F } from "./theme";

/**
 * The film about viaskai. The words on screen are the words being said, and
 * they hold still. The drawings do the moving, and carry on from one scene to
 * the next.
 */

const NIGHT = "#0a0e12";
const LEADING = 1.12;
const LOGO_SHAPE = 82.4 / 22.1;

const ramp = (t: number, from: number, length: number) =>
  interpolate(t, [from, from + length], [0, 1], {
    easing: Easing.bezier(0.22, 0.8, 0.24, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

interface Size {
  height: number;
  width: number;
}

const planFor = ({ height, width }: Size) =>
  height > width
    ? {
        art: { size: 900, x: 90, y: 940 },
        gap: 0.5,
        lines: 7,
        size: 118,
        /** Where the middle of the words sits. */
        words: { middle: 480, width: width - 160, x: 80 },
      }
    : {
        art: { size: 830, x: 992, y: 125 },
        gap: 0.5,
        lines: 7,
        size: 102,
        words: { middle: 540, width: 800, x: 96 },
      };

/** The largest size at which every part of a scene's words fits. */
const setScene = ({ parts }: Scene, size: Size) => {
  const plan = planFor(size);
  const { width } = plan.words;
  let fitted = plan.size;
  const linesAt = (at: number) =>
    parts.map(({ words }) => setLines(words, "head", at, width));
  while (fitted > 60 && linesAt(fitted).flat().length > plan.lines) {
    fitted -= 2;
  }
  const smallest = Math.min(
    ...parts.map(({ words }) => fitSize(words, "head", fitted, width, plan.lines))
  );
  return { lines: linesAt(smallest), size: smallest };
};

const Words: FC<{ ink: string; scene: Scene; size: Size; t: number }> = ({
  ink,
  scene,
  size: canvas,
  t,
}) => {
  const plan = planFor(canvas);
  const { lines, size } = setScene(scene, canvas);
  const step = size * LEADING;
  const gap = size * plan.gap;
  const block = lines.flat().length * step + (lines.length - 1) * gap;
  let y = plan.words.middle - block / 2 + size * 0.86;
  return (
    <>
      {lines.map((part, i) => {
        const top = y;
        y += part.length * step + gap;
        return (
          <text
            fill={ink}
            fontFamily={F.head}
            fontSize={size}
            fontWeight={600}
            key={scene.parts[i].words}
            opacity={i === 0 ? 1 : ramp(t, scene.parts[i].at, 0.25)}
            style={{ fontVariationSettings: HEAD_CUT }}
          >
            {part.map((words, n) => (
              <tspan key={words} x={plan.words.x} y={top + n * step}>
                {words}
              </tspan>
            ))}
          </text>
        );
      })}
    </>
  );
};

const Card: FC<{ scene: Scene; size: Size; t: number }> = ({
  scene,
  size,
  t,
}) => {
  const { art } = planFor(size);
  const ink = wordsOn(scene.color);
  const scale = art.size / 100;
  return (
    <>
      <rect fill={scene.color} height={size.height} width={size.width} />
      <g transform={`translate(${art.x} ${art.y}) scale(${scale})`}>
        <MainFilmArt
          ink={ink}
          name={scene.art}
          paper={scene.color}
          t={t}
          weight={5 / scale}
        />
      </g>
      <Words ink={ink} scene={scene} size={size} t={t} />
    </>
  );
};

const Ending: FC<{ size: Size; t: number }> = ({ size, t }) => {
  const { height, width } = size;
  const { ink: _, ...bright } = COLORS;
  const colors = Object.values(bright);
  const bar = 22;
  const logo = height > width ? width * 0.74 : width * 0.44;
  return (
    <>
      <svg height={height} viewBox={`0 0 ${width} ${height}`} width={width}>
        <rect fill={NIGHT} height={height} width={width} />
        {colors.map((color, i) => {
          const part = width / colors.length;
          return (
            <rect
              fill={color}
              height={bar}
              key={color}
              width={part * ramp(t, LOGO_AT + 0.1 + i * 0.1, 0.5)}
              x={i * part}
              y={height - bar}
            />
          );
        })}
      </svg>
      <Img
        src={staticFile("approach/logo.svg")}
        style={{
          height: logo / LOGO_SHAPE,
          left: (width - logo) / 2,
          position: "absolute",
          top: (height - logo / LOGO_SHAPE) / 2,
          width: logo,
        }}
      />
    </>
  );
};

const Picture: FC = () => {
  const t = useCurrentFrame() / FPS;
  const { height, width } = useVideoConfig();
  const size = { height, width };
  if (t >= LOGO_AT) {
    return <Ending size={size} t={t} />;
  }
  const now = SCENES.findLastIndex(({ from }) => t >= from);
  const scene = SCENES[now];
  const before = SCENES[now - 1];
  // A new color comes in from the left. The drawing under it carries on.
  const open =
    before && before.color !== scene.color ? ramp(t, scene.from, 0.5) : 1;
  return (
    <svg height={height} viewBox={`0 0 ${width} ${height}`} width={width}>
      {open < 1 ? <Card scene={before} size={size} t={t} /> : null}
      <clipPath id="open">
        <rect height={height} width={width * open} />
      </clipPath>
      <g clipPath={open < 1 ? "url(#open)" : undefined}>
        <Card scene={scene} size={size} t={t} />
      </g>
    </svg>
  );
};

export const MainFilm: FC<{ audio?: AudioChoice }> = ({ audio }) => (
  <AbsoluteFill style={{ backgroundColor: NIGHT }}>
    <Picture />
    <Audio src={staticFile("main-film/voice.mp3")} />
    <Soundtrack audio={audio} level={(frame) => musicLevel(frame / FPS)}>
      <Audio
        src={staticFile("main-film/ambient-bright.mp3")}
        volume={(frame) => musicLevel(frame / FPS)}
      />
    </Soundtrack>
  </AbsoluteFill>
);
