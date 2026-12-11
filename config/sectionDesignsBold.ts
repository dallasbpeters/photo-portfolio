import type { BrandKitDoc } from "./brandKit.js";
import type { ConceptSlot } from "./conceptSlots.js";
import type { PageContentSection } from "./pageSections.js";
import type { ReviewConceptElement } from "./reviewConcept.js";
import {
  column,
  frame,
  grid,
  halves,
  layout,
  line,
  type Make,
  row,
  stack,
  words,
} from "./sectionDesignParts.js";

/**
 * Bold section designs, after editorial landing pages such as Numenu's
 * (wypych.xyz/numenu): a wordmark across the page over bars of flat color,
 * features in bright square panels, a scatter of tilted stickers, a big
 * picture with a narrow column beside it, a button joined to a counter,
 * old way against new, numbered questions in square rows, a flat closing
 * band with its form. Square corners, flat fills, no shadows. The colors
 * are the kit's own when it has enough, else a bright set.
 */

export const BOLD_SECTION_DESIGNS = [
  { id: "wordmarkBands", label: "Bold: wordmark over color bars" },
  { id: "colorPanels", label: "Bold: features in color panels" },
  { id: "stickers", label: "Bold: scattered stickers" },
  { id: "pictureSide", label: "Bold: big picture, narrow column" },
  { id: "counterCta", label: "Bold: offer with a counter" },
  { id: "oldNew", label: "Bold: the old way and the new" },
  { id: "numberedFaq", label: "Bold: numbered questions" },
  { id: "flatBand", label: "Bold: color band with a form" },
] as const;

export type BoldDesignId = (typeof BOLD_SECTION_DESIGNS)[number]["id"];

type BoldDesign = Pick<PageContentSection, "body" | "eyebrow" | "heading"> & {
  slot: ConceptSlot;
  style?: Pick<
    PageContentSection,
    "bodyFont" | "fill" | "headingFont" | "layout"
  >;
};

const BRIGHT = ["#FFD84D", "#A9CCF2", "#F26B43", "#4CC274", "#F4A6D7"];
const HEX = /^#[0-9a-f]{6}$/i;

/** Flat fills: the kit's palette where it has five colors, else bright. */
export const boldColors = (brand?: BrandKitDoc | null): string[] => {
  const own = (brand?.palette ?? [])
    .map((p) => p.value)
    .filter((v): v is string => typeof v === "string" && HEX.test(v));
  return BRIGHT.map((bright, i) => own[i + 1] ?? bright);
};

/** A flat, square block of color holding what it is given. */
const block = (
  el: Make,
  background: string,
  elements: ReviewConceptElement[],
  body: Partial<ConceptSlot> = {},
  patch: Partial<ReviewConceptElement> = {}
): ReviewConceptElement =>
  el("card", {
    background,
    borderWidth: 0,
    paddingX: 24,
    paddingY: 24,
    radius: 0,
    // Flat: no shadow, whatever the kit gives a card.
    shadow: { blur: 0, color: "#000000", opacity: 0, spread: 0, x: 0, y: 0 },
    text: "",
    ...patch,
    slots: {
      body: { align: "stretch", gap: 12, layout: "column", ...body, elements },
    },
  });

/** A word left and a small line right: one bar of the hero's stack. */
const bar = (
  el: Make,
  color: string,
  word: string,
  note: string,
  width: number
) => ({
  ...block(
    el,
    color,
    [words(el, word, 28, 400), words(el, note, 13, 400)],
    { align: "center", justify: "between", layout: "row" },
    { paddingY: 16 }
  ),
  layoutItem: { width: { mode: "relative" as const, value: width } },
});

/** A tilted pill, as a sticker on the page. */
const sticker = (el: Make, text: string, color: string, rotate: number) =>
  el("badge", {
    background: color,
    color: "#111111",
    effects: { rotate },
    fontSize: 17,
    paddingX: 16,
    paddingY: 8,
    text,
  });

/** A square box, ticked or not, before a line. */
const boxed = (el: Make, text: string, ticked: boolean) =>
  line(
    el,
    [
      el("icon", {
        iconName: (ticked
          ? "CheckmarkSquare02Icon"
          : "SquareIcon") as ReviewConceptElement["iconName"],
        iconSize: 16,
      }),
      words(el, text, 15),
    ],
    10
  );

const OLD_WAY = [
  "Paying a designer for every change",
  "Waiting for the printer",
  "Your time spent chasing it",
  "Never quite up to date",
];
const NEW_WAY = [
  "Unlimited changes, included",
  "Live the same day",
  "Almost no back and forth",
  "Always current",
];

/** A titled list of boxed lines, ticked or not. */
const checklist = (el: Make, title: string, lines: string[], ticked: boolean) =>
  stack(
    el,
    [words(el, title, 15, 600), ...lines.map((t) => boxed(el, t, ticked))],
    10
  );

export const BOLD_DESIGNS: Record<
  BoldDesignId,
  (el: Make, colors: string[]) => BoldDesign
> = {
  colorPanels: (el, c) => ({
    body: "",
    eyebrow: "",
    heading: "How it works",
    slot: grid(
      [
        [
          "Show what you offer",
          "Every item, price and photo, beautiful on any screen.",
        ],
        [
          "Change it in seconds",
          "Edit a sheet; it's live before the kettle boils.",
        ],
        ["One link everywhere", "In your bio, on the table, in every message."],
        ["Shared by word of mouth", "Guests send it to friends in a tap."],
      ].map(([title, body], i) =>
        stack(
          el,
          [
            words(el, title ?? "", 20),
            block(
              el,
              c[(i + 1) % c.length] ?? "#FFD84D",
              [frame(el, 260, undefined, 0)],
              {},
              { paddingX: 40, paddingY: 40 }
            ),
            words(el, body ?? "", 15),
          ],
          12
        )
      ),
      320,
      40
    ),
  }),
  counterCta: (el, c) => ({
    body: "",
    eyebrow: "",
    heading: "Made for places that care about the details",
    slot: halves(
      [
        stack(
          el,
          [
            boxed(el, "A space designed with care", true),
            boxed(el, "A feed that shows the mood, not just the menu", true),
            boxed(el, "Words that should look as good as the rest", true),
            line(
              el,
              [
                el("button", { radius: 0, text: "Join the pilot" }),
                el("badge", {
                  background: "#ffffff",
                  color: "#111111",
                  paddingX: 16,
                  paddingY: 10,
                  radius: 0,
                  text: "9 of 10 places left",
                }),
              ],
              0
            ),
          ],
          16,
          "start"
        ),
        block(el, c[0] ?? "#FFD84D", [frame(el, 360, undefined, 0)]),
      ],
      "1fr 1fr",
      48
    ),
  }),
  flatBand: (el, c) => ({
    body: "",
    eyebrow: "Ready for something better?",
    heading: "Don't make people hunt for it. Hand it to them.",
    slot: row(
      [
        el("input", { placeholder: "Email address", radius: 0, text: "Email" }),
        el("button", { radius: 0, text: "Join the pilot" }),
      ],
      0
    ),
    style: {
      fill: { angle: 180, colors: [c[0] ?? "#FFD84D"], kind: "color" },
      ...layout({ headingSize: "huge", minHeight: 50, padding: "spacious" }),
    },
  }),
  numberedFaq: (el) => ({
    body: "Can't find it here? Write to us and we'll answer.",
    eyebrow: "",
    heading: "Questions? We answer fast",
    slot: column(
      [
        "Do I need to be technical?",
        "What does it cost each month?",
        "How long does setup take?",
        "How often can I change it?",
        "What if I stop after the pilot?",
        "Will it look like my place?",
      ].map((q, i) =>
        el("accordion", {
          background: "#ffffff",
          borderBottomWidth: 1,
          borderLeftWidth: 0,
          borderRightWidth: 0,
          borderTopWidth: 0,
          fontSize: 15,
          paddingX: 16,
          paddingY: 14,
          radius: 0,
          slots: {
            body: column([
              words(el, "A short, plain answer goes here.", 15, 400, true),
            ]),
          },
          text: `${String(i + 1).padStart(2, "0")}    ${q}`,
        })
      ),
      0
    ),
    style: layout({ align: "center", maxWidth: 44 }),
  }),
  oldNew: (el, c) => ({
    body: "Three months free, and here is what else you save.",
    eyebrow: "",
    heading: "Pricing",
    slot: column(
      [
        el("group", {
          group: grid(
            [
              checklist(el, "The old way", OLD_WAY, false),
              checklist(el, "With us", NEW_WAY, true),
            ],
            300,
            40
          ),
        }),
        el("group", {
          group: grid(
            [
              ["Pilot", "Only for the first ten", "$79 / month", c[0]],
              [
                "After the pilot",
                "Everything in the pilot",
                "$99 / month",
                c[1],
              ],
            ].map(([tag, note, price, color], i) =>
              block(el, "#F5F0EC", [
                el("badge", {
                  background: color,
                  color: "#111111",
                  radius: 0,
                  text: tag,
                }),
                words(el, note ?? "", 15),
                words(el, price ?? "", 36, 400),
                ...(i === 0
                  ? [el("button", { radius: 0, text: "Join the pilot" })]
                  : []),
              ])
            ),
            300,
            24
          ),
        }),
      ],
      40
    ),
  }),
  pictureSide: (el, c) => ({
    body: "",
    eyebrow: "",
    heading: "See how it looks in practice",
    slot: halves(
      [
        frame(el, 420, undefined, 0),
        stack(
          el,
          [
            words(el, "This could be yours. Come and meet it.", 15),
            stack(
              el,
              [
                el("button", {
                  background: "transparent",
                  borderColor: "#111111",
                  borderWidth: 1,
                  color: "#111111",
                  radius: 0,
                  text: "See the demo",
                }),
                el("button", { radius: 0, text: "I want one" }),
              ],
              8
            ),
          ],
          24,
          "stretch"
        ),
      ],
      "3fr 1fr",
      16
    ),
    style: {
      fill: { angle: 180, colors: [c[0] ?? "#FFD84D"], kind: "color" },
      ...layout({}),
    },
  }),
  stickers: (el, c) => ({
    body: "It shows today's hours on its own. Nobody has to call, search or guess.",
    eyebrow: "",
    heading: "Open today",
    slot: column([
      block(
        el,
        "#FFF9F0",
        [
          ["Mon 12:00–22:00", -6],
          ["Tue 12:00–22:00", 0],
          ["Wed 12:00–22:00", 18],
          ["Thu 12:00–22:00", -28],
          ["Fri 12:00–24:00", 0],
          ["Sat 13:00–24:00", 14],
          ["Sun 13:00–24:00", -4],
        ].map(([text, tilt], i) =>
          sticker(el, String(text), c[i % c.length] ?? "#FFD84D", Number(tilt))
        ),
        {
          align: "center",
          gap: 28,
          justify: "center",
          layout: "row",
          wrap: true,
        },
        { paddingX: 56, paddingY: 64 }
      ),
    ]),
  }),
  wordmarkBands: (el, c) => ({
    body: "",
    eyebrow: "",
    heading: "Your Menu.",
    slot: column(
      [
        bar(el, c[0] ?? "#FFD84D", "Current", "Edited in seconds", 100),
        bar(el, c[1] ?? "#A9CCF2", "Beautiful", "Perfect everywhere", 80),
        bar(el, c[2] ?? "#F26B43", "Fast", "Loads in a blink", 90),
      ],
      0
    ),
    // The wordmark runs across the page, tight, as Numenu's does.
    style: {
      headingFont: {
        fontSize: 176,
        fontWeight: 500,
        letterSpacing: "-0.045em",
        lineHeight: 0.9,
      },
      ...layout({
        headingSize: "huge",
        maxWidth: 120,
        minHeight: 70,
        valign: "bottom",
      }),
    },
  }),
};
