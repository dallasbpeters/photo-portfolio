/**
 * The sign-in animation's forest plot, as geometry in the drawing's units:
 * each study's row (its label, its estimate and its interval), the pooled
 * diamond, and the page the plot settles onto as a figure. No React.
 *
 * The studies are invented and generic: the sign-in page is public.
 */

/** The steps, in order. The loop then clears and starts again. */
export const STEP = {
  check: 1,
  clear: 4,
  collect: 0,
  export: 3,
  screen: 2,
} as const;

export const VIEW = { height: 640, width: 640 } as const;

/** The plot's frame: labels on the left, the scale on the right. */
export const PLOT = {
  bottom: 520,
  labelX: 48,
  left: 236,
  right: 596,
  rowGap: 30,
  top: 70,
} as const;

/** The effect scale (a log ratio): where the axis starts and ends. */
const SCALE = { max: 0.6, min: -1.2 } as const;

export const toX = (effect: number) =>
  PLOT.left +
  ((effect - SCALE.min) / (SCALE.max - SCALE.min)) * (PLOT.right - PLOT.left);

export interface Study {
  /** The estimate, on the effect scale. */
  effect: number;
  /** Screened out: it doesn't meet the review's criteria. */
  excluded: boolean;
  /** Half the confidence interval's width, on the effect scale. */
  half: number;
  label: string;
  /** Its square's side, by its weight in the pooled result. */
  size: number;
}

export const STUDIES: Study[] = [
  {
    effect: -0.42,
    excluded: false,
    half: 0.22,
    label: "Okafor 2024",
    size: 14,
  },
  { effect: -0.18, excluded: true, half: 0.5, label: "Brandt 2019", size: 7 },
  {
    effect: -0.55,
    excluded: false,
    half: 0.3,
    label: "Lindqvist 2023",
    size: 11,
  },
  {
    effect: -0.31,
    excluded: false,
    half: 0.18,
    label: "Morgan 2022",
    size: 16,
  },
  { effect: 0.12, excluded: true, half: 0.42, label: "Ishii 2018", size: 8 },
  {
    effect: -0.64,
    excluded: false,
    half: 0.34,
    label: "Haddad 2021",
    size: 10,
  },
  { effect: -0.27, excluded: false, half: 0.2, label: "Novak 2023", size: 13 },
  { effect: -0.82, excluded: true, half: 0.55, label: "Reyes 2017", size: 6 },
  {
    effect: -0.38,
    excluded: false,
    half: 0.24,
    label: "Adeyemi 2024",
    size: 12,
  },
  {
    effect: -0.49,
    excluded: false,
    half: 0.28,
    label: "Kowalski 2020",
    size: 10,
  },
  { effect: -0.05, excluded: true, half: 0.46, label: "Silva 2016", size: 7 },
  {
    effect: -0.35,
    excluded: false,
    half: 0.19,
    label: "Tanaka 2022",
    size: 15,
  },
];

export const rowY = (i: number) => PLOT.top + i * PLOT.rowGap + PLOT.rowGap / 2;

/** The pooled estimate, from the studies that were kept. */
export const POOLED = {
  effect: -0.38,
  half: 0.11,
  y: rowY(STUDIES.length) + PLOT.rowGap * 0.6,
} as const;

export const AXIS_Y = POOLED.y + PLOT.rowGap * 1.2;

/** The plot's middle, which it scales about as it settles onto the page. */
export const PLOT_MIDDLE = {
  x: (PLOT.labelX + PLOT.right) / 2,
  y: (PLOT.top + PLOT.bottom) / 2,
} as const;

/** The printed page: A4, centred in the drawing. */
export const PAGE = { height: 570, width: 404, x: 118, y: 35 } as const;

/** How small the plot becomes as a figure, and where its middle lands. */
export const FIGURE = {
  scale: 0.6,
  x: PAGE.x + PAGE.width / 2,
  y: PAGE.y + 270,
} as const;

/** The page's text, as rules: [left, top, width] in the drawing's units. */
const inset = 34;
const measure = PAGE.width - inset * 2;
const left = PAGE.x + inset;
export const PAGE_LINES = [
  // A heading, then a paragraph above the figure.
  { accent: true, width: measure * 0.55, x: left, y: PAGE.y + 40 },
  { accent: false, width: measure, x: left, y: PAGE.y + 66 },
  { accent: false, width: measure, x: left, y: PAGE.y + 80 },
  { accent: false, width: measure * 0.62, x: left, y: PAGE.y + 94 },
  // The figure's caption, then the text resumes.
  { accent: true, width: measure * 0.7, x: left, y: PAGE.y + 430 },
  { accent: false, width: measure, x: left, y: PAGE.y + 462 },
  { accent: false, width: measure, x: left, y: PAGE.y + 476 },
  { accent: false, width: measure, x: left, y: PAGE.y + 490 },
  { accent: false, width: measure * 0.4, x: left, y: PAGE.y + 504 },
] as const;

/** A repeatable 0–1 value for `n`. */
export const noise = (n: number) => {
  const x = Math.sin(n * 12.9898) * 43_758.5453;
  return x - Math.floor(x);
};

/** When a study is found: in uneven bursts, not top to bottom. */
export const foundAt = (i: number, span: number) => noise(i * 3.7 + 0.4) * span;
