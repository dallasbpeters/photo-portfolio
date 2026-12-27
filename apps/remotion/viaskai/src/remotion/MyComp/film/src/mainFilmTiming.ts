/**
 * When things happen in the main film, in seconds. The picture follows the
 * recorded voice, public/main-film/voice.mp3, whose three paragraphs stand a
 * little apart so that each starts just after a beat of Ambient Bright.
 */
export const FPS = 30;
const BEAT = 60 / 76;

/** The three paragraphs in the take as it was read, and where each now goes. */
const PARAGRAPHS = [
  { moved: 0.8, until: 13.9 },
  { moved: 1.02, until: 25.29 },
  { moved: 1.49, until: Number.POSITIVE_INFINITY },
];

/** The film's time for a moment in the take. */
export const said = (second: number): number =>
  second + (PARAGRAPHS.find(({ until }) => second < until)?.moved ?? 0);

/** When the voice speaks, paragraph by paragraph. */
const SPEAKING = [
  [said(0.08), said(13.63)],
  [said(14.18), said(25.04)],
  [said(25.55), said(38.92)],
];
/** How far the music goes down under the voice. */
const UNDER = 0.15;

const soft = (part: number) => {
  const p = Math.min(1, Math.max(0, part));
  return p * p * (3 - 2 * p);
};

/** The music's level at a second: down while the voice speaks. */
export const musicLevel = (t: number): number => {
  const down = Math.max(
    ...SPEAKING.map(
      ([from, to]) => soft((t - from + 0.5) / 0.5) * (1 - soft((t - to) / 0.7))
    )
  );
  return 1 - (1 - UNDER) * down;
};

export const LOGO_AT = 52 * BEAT;
export const MAIN_FILM_TOTAL = Math.round(57 * BEAT * FPS);

export const COLORS = {
  ink: "#2c312b",
  mint: "#00ab8c",
  primary: "#0d23bd",
  purple: "#8489ff",
  warning: "#d95f1f",
  yellow: "#e3c51f",
};

export type ArtName = "copying" | "drafting" | "fixing";

export interface Scene {
  art: ArtName;
  color: string;
  from: number;
  /** The words as they are read, each part shown from when it is said. */
  parts: { at: number; words: string }[];
}

/** The script, word for word. */
export const SCENES: Scene[] = [
  {
    art: "copying",
    color: COLORS.ink,
    from: 0,
    parts: [
      { at: 0, words: "When a clinical trial wraps up," },
      {
        at: said(1.78),
        words: "somebody has to turn all those tables into a paper.",
      },
    ],
  },
  {
    art: "copying",
    color: COLORS.primary,
    from: said(4.76),
    parts: [
      {
        at: said(4.76),
        words: "A lot of that is copying numbers from one document to another,",
      },
      {
        at: said(8.2),
        words: "then going back to check you copied them right.",
      },
    ],
  },
  {
    art: "fixing",
    color: COLORS.warning,
    from: said(10.4),
    parts: [
      { at: said(10.4), words: "It’s slow," },
      { at: said(11.56), words: "and one wrong number is a big deal." },
    ],
  },
  {
    art: "fixing",
    color: COLORS.mint,
    from: 19 * BEAT,
    parts: [
      {
        at: 19 * BEAT,
        words: "That’s the kind of work we want to fix at viaskai.",
      },
    ],
  },
  {
    art: "fixing",
    color: COLORS.mint,
    from: said(16.74),
    parts: [
      {
        at: said(16.74),
        words:
          "We build tools for the people who sit between evidence and action:",
      },
      {
        at: said(20.5),
        words:
          "scientists, researchers and business teams, across the life sciences.",
      },
    ],
  },
  {
    art: "drafting",
    color: COLORS.purple,
    from: 34 * BEAT,
    parts: [
      { at: 34 * BEAT, words: "Our first one is Pretext." },
      {
        at: said(27.45),
        words: "It writes a first draft from your tables.",
      },
    ],
  },
  {
    art: "drafting",
    color: COLORS.ink,
    from: said(29.78),
    parts: [
      {
        at: said(29.78),
        words: "Sections of that draft link back to the table they came from,",
      },
      {
        at: said(32.98),
        words: "so you know where to look when you’re checking it.",
      },
    ],
  },
  {
    art: "drafting",
    color: COLORS.yellow,
    from: said(35.08),
    parts: [
      { at: said(35.08), words: "You decide what stays," },
      {
        at: said(36.6),
        words: "and nothing goes out until you’ve signed off on it.",
      },
    ],
  },
];
