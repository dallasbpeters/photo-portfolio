import type { FC } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {
  type AudienceKey,
  type AudienceText,
  DEFAULT_AUDIENCES,
} from "../../../../../types/audiences";
import type { StudioText } from "../../../../../types/copy";
import { Art, FILLS } from "./audienceArt";
import { CARDS, type CardLook, wordsOn } from "./audienceCards";
import { Icon } from "./audienceIcons";
import { type Face, fitSize, HEAD_CUT, setLines } from "./audienceText";
import { F } from "./theme";

/**
 * One short video for each audience, built from the site's Data Cards: a flat
 * color that fades to cream in an arc, a mono label, a Literata headline and
 * one line drawing. The words stand still and the drawings do the moving.
 * Every cut lands on a beat of the music (76 beats a minute).
 */

const FPS = 30;
const BEAT = (60 / 76) * FPS;
const CREAM = "#faf9f5";
const NIGHT = "#0a0e12";

/** The beat each scene starts on. */
const STARTS = { card: 4, closing: 24, end: 29, wall: 22 };
const CARD_BEATS = 6;
const frameOf = (beat: number) => Math.round(beat * BEAT);

export const AUDIENCE_TOTAL = frameOf(STARTS.end);

const ease = Easing.bezier(0.22, 0.8, 0.24, 1);
const ramp = (frame: number, from: number, length: number) =>
  interpolate(frame, [from, from + length], [0, 1], {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

interface Box {
  height: number;
  width: number;
}

/** The type sizes of a card, and where its words and drawing go. */
interface Plan {
  body: number;
  /** The drawing's middle, and the size of its 100-unit square. */
  figure: { scale: number; x: number; y: number };
  /** A drawing that fills its block starts here, as a share of the height. */
  fillFrom: number;
  headline: number;
  headlineLines: { above: number; beside: number };
  icon: number;
  label: number;
  pad: number;
  /** Whether the drawing goes under the words instead of beside them. */
  stacked: boolean;
  weight: number;
  /** How far the words may run beside a drawing, and above one. */
  wordsWidth: { above: number; beside: number };
}

const HEAD_LEADING = 1.1;
const BODY_LEADING = 1.38;

const Words: FC<{
  color: string;
  face: Face;
  leading: number;
  lines: string[];
  size: number;
  x: number;
  y: number;
}> = ({ color, face, leading, lines, size, x, y }) => (
  <text
    fill={color}
    fontFamily={face === "head" ? F.head : F.body}
    fontSize={size}
    fontWeight={face === "head" ? 600 : 400}
    style={face === "head" ? { fontVariationSettings: HEAD_CUT } : undefined}
  >
    {lines.map((words, i) => (
      <tspan key={words} x={x} y={y + i * size * leading}>
        {words}
      </tspan>
    ))}
  </text>
);

/** One of the site's cards, at any size. `at` is seconds since it came in. */
const Card: FC<{
  at: number;
  body?: string;
  box: Box;
  headline: string;
  id: string;
  label: string;
  look: CardLook;
  plan: Plan;
}> = ({ at, body, box, headline, id, label, look, plan }) => {
  const { height, width } = box;
  const words = wordsOn(look.color);
  const dark = words === CREAM;
  // The arc comes up as the card arrives, then breathes.
  const swell =
    0.55 + 0.2 * ramp(at * FPS, 0, 34) + 0.012 * Math.sin(at * 1.3);
  const arc = `translate(${width / 2} ${height * 1.15}) scale(${width * 1.3} ${height * swell})`;

  const fills = FILLS.has(look.art);
  const room = fills ? plan.wordsWidth.above : plan.wordsWidth.beside;
  const most = fills ? plan.headlineLines.above : plan.headlineLines.beside;
  const size = fitSize(headline, "head", plan.headline, room, most);
  const title = setLines(headline, "head", size, room);
  const text = body ? setLines(body, "body", plan.body, room) : [];
  const titleY = plan.pad + plan.icon + plan.label * 0.7 + size * 0.95;
  const textY =
    titleY + (title.length - 1) * size * HEAD_LEADING + size * 0.42 + plan.body;

  const clear =
    (text.length > 0
      ? textY + (text.length - 1) * plan.body * BODY_LEADING
      : titleY + (title.length - 1) * size * HEAD_LEADING) +
    plan.pad * 0.8;

  // No drawing starts above the end of the words it sits under.
  const block = {
    from: Math.max(height * plan.fillFrom, clear),
    to: height,
  };
  // A drawing that fills its block is as wide as the card, tilted as on the site.
  const scale = fills ? (width * 1.24) / 100 : plan.figure.scale;
  const x = fills ? width / 2 : plan.figure.x;
  const lowest = plan.stacked
    ? Math.max(plan.figure.y, clear + scale * 50)
    : plan.figure.y;
  const y = fills ? (block.from + block.to) / 2 : lowest;

  return (
    <g>
      <defs>
        <radialGradient
          cx={0}
          cy={0}
          gradientTransform={arc}
          gradientUnits="userSpaceOnUse"
          id={`${id}-ground`}
          r={1}
        >
          <stop offset={0.42} stopColor={CREAM} />
          <stop offset={0.66} stopColor={look.color} />
        </radialGradient>
        {/* Cream lines turn dark where the card itself turns cream. */}
        <mask
          height={height}
          id={`${id}-sky`}
          maskUnits="userSpaceOnUse"
          width={width}
          x={0}
          y={0}
        >
          <radialGradient
            cx={0}
            cy={0}
            gradientTransform={arc}
            gradientUnits="userSpaceOnUse"
            id={`${id}-sky-fade`}
            r={1}
          >
            <stop offset={0.52} stopColor="#000" />
            <stop offset={0.57} stopColor="#fff" />
          </radialGradient>
          <rect fill={`url(#${id}-sky-fade)`} height={height} width={width} />
        </mask>
        <mask
          height={height}
          id={`${id}-arc`}
          maskUnits="userSpaceOnUse"
          width={width}
          x={0}
          y={0}
        >
          <radialGradient
            cx={0}
            cy={0}
            gradientTransform={arc}
            gradientUnits="userSpaceOnUse"
            id={`${id}-arc-fade`}
            r={1}
          >
            <stop offset={0.52} stopColor="#fff" />
            <stop offset={0.57} stopColor="#000" />
          </radialGradient>
          <rect fill={`url(#${id}-arc-fade)`} height={height} width={width} />
        </mask>
        <clipPath id={`${id}-block`}>
          <rect
            height={fills ? block.to - block.from : height}
            width={width}
            y={fills ? block.from : 0}
          />
        </clipPath>
      </defs>
      <rect fill={`url(#${id}-ground)`} height={height} width={width} />
      <g clipPath={`url(#${id}-block)`}>
        {(dark ? ["sky", "arc"] : ["all"]).map((part) => (
          <g
            key={part}
            mask={part === "all" ? undefined : `url(#${id}-${part})`}
          >
            <g
              transform={`translate(${x} ${y}) scale(${scale}) rotate(${fills ? -28 : 0}) translate(-50 -50)`}
            >
              <Art
                at={at}
                ink={part === "sky" ? CREAM : "#000000"}
                name={look.art}
                weight={plan.weight / scale}
              />
            </g>
          </g>
        ))}
      </g>
      <Icon
        color={words}
        name={look.icon}
        size={plan.icon}
        x={plan.pad}
        y={plan.pad}
      />
      <text
        fill={words}
        fontFamily={F.mono}
        fontSize={plan.label}
        fontWeight={700}
        letterSpacing={plan.label * 0.03}
        x={plan.pad + plan.icon * 1.36}
        y={plan.pad + plan.icon / 2 + plan.label * 0.34}
      >
        {label}
      </text>
      <Words
        color={words}
        face="head"
        leading={HEAD_LEADING}
        lines={title}
        size={size}
        x={plan.pad}
        y={titleY}
      />
      <Words
        color={words}
        face="body"
        leading={BODY_LEADING}
        lines={text}
        size={plan.body}
        x={plan.pad}
        y={textY}
      />
    </g>
  );
};

const plansFor = ({ height, width }: Box, tall: boolean) => {
  const opening: Plan = tall
    ? {
        body: 50,
        figure: { scale: 11.8, x: width * 0.5, y: height * 0.71 },
        fillFrom: 0.44,
        headline: 132,
        headlineLines: { above: 4, beside: 4 },
        icon: 68,
        label: 40,
        pad: 76,
        stacked: true,
        weight: 5,
        wordsWidth: { above: width - 152, beside: width - 152 },
      }
    : {
        body: 50,
        figure: { scale: 10.4, x: width * 0.79, y: height * 0.56 },
        fillFrom: 0.5,
        headline: 132,
        headlineLines: { above: 2, beside: 4 },
        icon: 64,
        label: 38,
        pad: 96,
        stacked: false,
        weight: 5,
        wordsWidth: { above: width * 0.88, beside: width * 0.47 },
      };
  const point: Plan = tall
    ? {
        ...opening,
        fillFrom: 0.47,
        headline: 116,
        headlineLines: { above: 3, beside: 3 },
      }
    : {
        ...opening,
        fillFrom: 0.56,
        headline: 108,
        headlineLines: { above: 2, beside: 2 },
      };
  const tile: Box = tall
    ? { height: height / 4, width }
    : { height: height / 2, width: width / 2 };
  const small: Plan = {
    body: 0,
    figure: {
      scale: tall ? 4.6 : 4.9,
      x: tile.width * 0.77,
      y: tile.height * 0.62,
    },
    fillFrom: 0.58,
    headline: tall ? 66 : 62,
    headlineLines: { above: 2, beside: tall ? 2 : 3 },
    icon: 40,
    label: 25,
    pad: 48,
    stacked: false,
    weight: 3,
    wordsWidth: { above: tile.width * 0.8, beside: tile.width * 0.5 },
  };
  return { opening, point, small, tile };
};

/** The edge each new card comes in from. The words on it never move. */
const uncover = (index: number, shown: number, { height, width }: Box) => {
  const left = 1 - shown;
  if (index % 3 === 1) {
    return { height, width: width * shown, x: width * left, y: 0 };
  }
  if (index % 3 === 2) {
    return { height: height * shown, width, x: 0, y: height * left };
  }
  return { height, width: width * shown, x: 0, y: 0 };
};

const Closing: FC<{
  at: number;
  box: Box;
  closing: string;
  colors: string[];
  look: CardLook;
  tall: boolean;
}> = ({ at, box, closing, colors, look, tall }) => {
  const { height, width } = box;
  const fills = FILLS.has(look.art);
  // Beside a drawing that stands alone the words keep to their own half.
  const share = fills ? 0.8 : 0.5;
  const room = width * (tall ? 0.84 : share);
  const size = fitSize(closing, "head", tall ? 116 : 112, room, 3);
  const lines = setLines(closing, "head", size, room);
  const block = (lines.length - 1) * size * HEAD_LEADING;
  const x = tall ? 76 : 96;
  const y = height * (tall ? 0.15 : 0.24);
  const from = height * (tall ? 0.52 : 0.68);
  const bar = 22;
  const art = fills ? (width * 1.24) / 100 : 10.4;
  const artX = fills || tall ? width / 2 : width * 0.79;
  const alone = height * (tall ? 0.73 : 0.52);
  const artY = fills ? (from + height) / 2 : alone;
  return (
    <>
      <svg height={height} viewBox={`0 0 ${width} ${height}`} width={width}>
        <rect fill={NIGHT} height={height} width={width} />
        <clipPath id="closing-block">
          <rect height={height} width={width} y={fills ? from : 0} />
        </clipPath>
        {/* The opening card's drawing, already settled. */}
        <g clipPath="url(#closing-block)">
          <g
            transform={`translate(${artX} ${artY}) scale(${art}) rotate(${fills ? -28 : 0}) translate(-50 -50)`}
          >
            <Art at={6 + at} ink={look.color} name={look.art} weight={5 / art} />
          </g>
        </g>
        <Words
          color={CREAM}
          face="head"
          leading={HEAD_LEADING}
          lines={lines}
          size={size}
          x={x}
          y={y}
        />
        {colors.map((color, i) => {
          const part = width / colors.length;
          return (
            <rect
              fill={color}
              height={bar}
              key={color}
              width={part * ramp(at * FPS, i * 4, 16)}
              x={i * part}
              y={height - bar}
            />
          );
        })}
      </svg>
      <Img
        src={staticFile("approach/logo.svg")}
        style={{
          height: 130,
          left: x,
          position: "absolute",
          top: y + block + size * 1.15,
          width: (130 * 82.4) / 22.1,
        }}
      />
    </>
  );
};

const AudienceContent: FC<{ audience: AudienceKey; words: AudienceText }> = ({
  audience,
  words,
}) => {
  const frame = useCurrentFrame();
  const { height, width } = useVideoConfig();
  const box = { height, width };
  const tall = height > width;
  const plans = plansFor(box, tall);
  const looks = CARDS[audience];
  const cards = [
    { headline: words.headline, label: words.name },
    words.pointOne,
    words.pointTwo,
    words.pointThree,
  ].map((card, i) => ({
    body: "body" in card ? card.body : undefined,
    from: i === 0 ? 0 : frameOf(STARTS.card + (i - 1) * CARD_BEATS),
    headline: "title" in card ? card.title : card.headline,
    label: card.label,
    look: looks[i],
  }));
  const wall = frameOf(STARTS.wall);
  const closing = frameOf(STARTS.closing);
  const now = cards.findLastIndex((card) => frame >= card.from);

  if (frame >= closing) {
    return (
      <Closing
        at={(frame - closing) / FPS}
        box={box}
        closing={words.closing}
        colors={looks.map((look) => look.color)}
        look={looks[0]}
        tall={tall}
      />
    );
  }

  const coming = now === 0 ? 1 : ramp(frame, cards[now].from, 14);
  // While a card comes in, the one before it stays underneath.
  const shown = coming < 1 ? [now - 1, now] : [now];
  return (
    <svg height={height} viewBox={`0 0 ${width} ${height}`} width={width}>
      {shown.map((index) => {
        const card = cards[index];
        const open = index === now ? coming : 1;
        return (
          <g key={card.headline}>
            <clipPath id={`open-${index}`}>
              <rect {...uncover(index, open, box)} />
            </clipPath>
            <g clipPath={open < 1 ? `url(#open-${index})` : undefined}>
              <Card
                at={(frame - card.from) / FPS}
                body={card.body}
                box={box}
                headline={card.headline}
                id={`card-${index}`}
                label={card.label}
                look={card.look}
                plan={index === 0 ? plans.opening : plans.point}
              />
            </g>
          </g>
        );
      })}
      {frame >= wall
        ? cards.map((card, i) => {
            const open = ramp(frame, wall + i * 4, 12);
            const x = tall ? 0 : (i % 2) * plans.tile.width;
            const y = (tall ? i : Math.floor(i / 2)) * plans.tile.height;
            return open > 0 ? (
              <g key={card.headline} transform={`translate(${x} ${y})`}>
                <clipPath id={`tile-open-${i}`}>
                  <rect
                    height={plans.tile.height}
                    width={plans.tile.width * open}
                  />
                </clipPath>
                <g clipPath={`url(#tile-open-${i})`}>
                  <Card
                    at={4 + (frame - wall) / FPS}
                    box={plans.tile}
                    headline={card.headline}
                    id={`tile-${i}`}
                    label={card.label}
                    look={card.look}
                    plan={plans.small}
                  />
                </g>
              </g>
            ) : null;
          })
        : null}
    </svg>
  );
};

type AudienceVideo = FC<{
  logo?: { id: string; svg: string };
  text: StudioText;
}>;

const videoFor =
  (audience: AudienceKey): AudienceVideo =>
  ({ text }) => (
    <AbsoluteFill style={{ backgroundColor: NIGHT }}>
      <AudienceContent
        audience={audience}
        words={(text.audiences ?? DEFAULT_AUDIENCES)[audience]}
      />
      <Audio src={staticFile("audience/ambient-bright.mp3")} />
    </AbsoluteFill>
  );

/** Each audience's video, by the name its compositions start with. */
export const AUDIENCE_VIDEOS = {
  AcademicResearchers: videoFor("academicResearchers"),
  Biostatisticians: videoFor("biostatisticians"),
  ClinicalSponsors: videoFor("clinicalSponsors"),
  CommunicationsAgencies: videoFor("communicationsAgencies"),
  MedicalWriting: videoFor("medicalWriting"),
  RegulatoryTeams: videoFor("regulatoryTeams"),
};
