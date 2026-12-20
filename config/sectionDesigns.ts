import type { BrandKitDoc } from "./brandKit.js";
import type { ConceptSlot } from "./conceptSlots.js";
import { DEFAULT_SECTION_LAYOUT } from "./pageSectionStyle.js";
import type { PageContentSection } from "./pageSections.js";
import {
  column,
  frame,
  ghost,
  grid,
  line,
  type Make,
  make,
  row,
  rule,
  stack,
  ticked,
  words,
} from "./sectionDesignParts.js";
import {
  BOLD_DESIGNS,
  BOLD_SECTION_DESIGNS,
  type BoldDesignId,
  boldColors,
} from "./sectionDesignsBold.js";
import {
  MORE_DESIGNS,
  MORE_SECTION_DESIGNS,
  type MoreDesignId,
} from "./sectionDesignsMore.js";

/**
 * Ready-made page sections for the page builder: the common ones a website
 * is made of, after the sections real sites use (Mobbin and the sites it
 * collects). Each is a Content section whose slot is filled with real
 * components in the brand's type and colors: picture-led features, big
 * numerals for steps and numbers, quotes with their marks, pricing columns
 * with what each plan adds, a centered call to action. Everything in them
 * stays editable: they are a start, not a lock. Their words are rewritten
 * for the page they land on (api/_lib/sectionWriter.ts).
 *
 * No eyebrow above each heading (an eyebrow on every section is decoration
 * with no meaning); the logo strip keeps its line, as its only words.
 */

export const SECTION_DESIGNS = [
  { id: "blank", label: "Blank" },
  // The heroes first: a page opens with one.
  ...MORE_SECTION_DESIGNS.slice(0, 3),
  { id: "features", label: "Features (pictures and words)" },
  { id: "steps", label: "How it works (numbered steps)" },
  { id: "stats", label: "Numbers (big figures)" },
  { id: "logos", label: "Logo strip (trusted by)" },
  { id: "testimonials", label: "Testimonials (quotes)" },
  { id: "pricing", label: "Pricing (plans)" },
  { id: "faq", label: "FAQ" },
  { id: "team", label: "Team (portraits)" },
  { id: "gallery", label: "Gallery" },
  { id: "split", label: "Picture and words" },
  { id: "cta", label: "Call to action" },
  { id: "contact", label: "Contact form" },
  ...MORE_SECTION_DESIGNS.slice(3),
  ...BOLD_SECTION_DESIGNS,
] as const;

export type SectionDesignId = (typeof SECTION_DESIGNS)[number]["id"];

type Words = Pick<PageContentSection, "body" | "eyebrow" | "heading">;

/** A design: its words, what fills its slot, and how it sits on the page. */
type Design = Words & {
  slot: ConceptSlot;
  style?: Pick<
    PageContentSection,
    "bodyFont" | "fill" | "headingFont" | "layout"
  >;
};

/** Centered words, for a section that is one statement and its actions. */
const CENTERED: Pick<PageContentSection, "layout"> = {
  layout: { ...DEFAULT_SECTION_LAYOUT, align: "center" },
};

type Plan = [
  name: string,
  forWhom: string,
  price: string,
  unit: string,
  adds: string[],
];

const PLANS: Plan[] = [
  [
    "Starter",
    "For trying it out",
    "$0",
    "free for everyone",
    ["One project", "Every core tool", "Email support"],
  ],
  [
    "Pro",
    "For people who use it every day",
    "$19",
    "per month, billed yearly",
    ["Unlimited projects", "Custom domain", "Priority support"],
  ],
  [
    "Team",
    "For studios and teams",
    "$49",
    "per month, billed yearly",
    ["Shared spaces and roles", "Client sign-in", "A named contact"],
  ],
];

/** A plan's column: name and who it is for, the price, what it adds. */
const planCard = (
  el: Make,
  [name, forWhom, price, unit, adds]: Plan,
  i: number
) =>
  el("card", {
    bodySize: 14,
    // Spread: the button sits at the foot of every plan, level across them.
    contentAlign: "between",
    fontSize: 18,
    // Every plan as tall as the tallest, so their buttons line up.
    fullHeight: true,
    slots: {
      body: column(
        [
          stack(
            el,
            [words(el, price, 44, 600), words(el, unit, 13, 400, true)],
            2
          ),
          rule(el),
          words(
            el,
            i === 0 ? "Includes:" : `Everything in ${PLANS[i - 1]?.[0]}, plus:`,
            14,
            600
          ),
          ...adds.map((add) => ticked(el, add)),
        ],
        12
      ),
      footer: column([el("button", { text: `Choose ${name}` })]),
      // The plan most people pick says so.
      ...(i === 1
        ? { header: column([el("badge", { text: "Most popular" })]) }
        : {}),
    },
    text: `${name}\n${forWhom}`,
  });

const FAQ = [
  [
    "What does it cost?",
    "Plans start free. Paid plans are monthly, and you can cancel any time.",
  ],
  [
    "How long does setup take?",
    "Most people are up and running in under ten minutes.",
  ],
  [
    "Can I bring my own files?",
    "Yes. Upload them, or connect the folder they live in.",
  ],
  [
    "Is my data private?",
    "Your work is yours. It is never shared or used to train anything.",
  ],
  [
    "Do you offer support?",
    "Every plan includes email support, answered within a day.",
  ],
];

const QUOTES = [
  ["It cut our review time in half.", "Morgan P.", "Studio lead", "MP"],
  [
    "The first tool our whole team actually likes.",
    "Riley K.",
    "Producer",
    "RK",
  ],
  ["Clear, quick, and never in the way.", "Casey D.", "Designer", "CD"],
];

const DESIGNS: Record<
  Exclude<SectionDesignId, "blank" | MoreDesignId | BoldDesignId>,
  (el: Make) => Design
> = {
  contact: (el) => ({
    body: "Tell us a little about what you need, and we'll reply within a day.",
    eyebrow: "",
    heading: "Let's talk",
    slot: grid(
      [
        stack(
          el,
          [
            words(el, "Email", 13, 600, true),
            words(el, "hello@[your-domain]", 18),
            words(el, "Studio", 13, 600, true),
            words(el, "[Street, City]", 18),
          ],
          6
        ),
        stack(
          el,
          [
            el("input", { placeholder: "Your name", text: "Name" }),
            el("input", { placeholder: "you@example.com", text: "Email" }),
            el("textarea", {
              placeholder: "What can we help with?",
              text: "Message",
            }),
            el("button", { text: "Send message" }),
          ],
          12
        ),
      ],
      420,
      48
    ),
  }),
  cta: (el) => ({
    body: "Start in minutes. No card needed, and you can stop any time.",
    eyebrow: "",
    heading: "Ready when you are",
    slot: row(
      [el("button", { text: "Get started" }), ghost(el, "Talk to us")],
      12,
      "center"
    ),
    style: CENTERED,
  }),
  faq: (el) => ({
    body: "",
    eyebrow: "",
    heading: "Questions, answered",
    slot: column(
      FAQ.map(([q, a]) =>
        el("accordion", {
          // A rule under each question, no box: a list, not a stack of cards.
          background: "transparent",
          borderBottomWidth: 1,
          borderLeftWidth: 0,
          borderRightWidth: 0,
          borderTopWidth: 0,
          fontSize: 17,
          paddingX: 0,
          paddingY: 18,
          radius: 0,
          slots: { body: column([words(el, a ?? "", 16, 400, true)]) },
          text: q,
        })
      ),
      0
    ),
  }),
  features: (el) => ({
    body: "Everything you need, and nothing you don't.",
    eyebrow: "",
    heading: "Built for the way you work",
    slot: grid(
      [
        ["Fast from the start", "Set up in minutes, with nothing to install."],
        ["Private by design", "Your work stays yours, and only yours."],
        ["Made for teams", "Share, comment and decide together."],
      ].map(([title, body]) =>
        stack(
          el,
          [
            frame(el, 240),
            words(el, title ?? "", 18, 600),
            words(el, body ?? "", 15, 400, true),
          ],
          10
        )
      ),
      300,
      32
    ),
  }),
  gallery: (el) => ({
    body: "",
    eyebrow: "",
    heading: "Selected work",
    slot: grid(
      Array.from({ length: 6 }, () => frame(el, 300)),
      300,
      16
    ),
  }),
  logos: (el) => ({
    body: "",
    eyebrow: "Trusted by teams at",
    heading: "",
    slot: row(
      Array.from({ length: 6 }, () => ({
        ...frame(el, 32, 112, 0),
        effects: { opacity: 70 },
      })),
      48,
      "center"
    ),
    style: CENTERED,
  }),
  pricing: (el) => ({
    body: "Simple plans. Change or cancel any time.",
    eyebrow: "",
    heading: "Pick a plan",
    slot: grid(
      PLANS.map((plan, i) => planCard(el, plan, i)),
      300,
      16
    ),
  }),
  split: (el) => ({
    body: "Every project starts with a conversation and ends with work you are proud to show.",
    eyebrow: "",
    heading: "Made with care, start to finish",
    slot: grid(
      [
        stack(
          el,
          [
            ticked(el, "A plan you agree before anything starts", 17),
            ticked(el, "Work shared as it happens, not at the end", 17),
            ticked(el, "Files handed over, ready to use", 17),
            el("button", { text: "Learn more" }),
          ],
          14,
          "start"
        ),
        frame(el, 380, undefined, 12),
      ],
      420,
      48
    ),
  }),
  stats: (el) => ({
    body: "",
    eyebrow: "",
    heading: "Results that add up",
    slot: grid(
      [
        ["10k+", "people use it every week"],
        ["98%", "would recommend it"],
        ["3×", "faster than before"],
        ["24/7", "support, every day"],
      ].map(([n, label]) =>
        stack(
          el,
          [
            rule(el),
            words(el, n ?? "", 56, 500),
            words(el, label ?? "", 14, 400, true),
          ],
          10
        )
      ),
      220,
      32
    ),
  }),
  steps: (el) => ({
    body: "Three steps from first idea to finished work.",
    eyebrow: "",
    heading: "Simple from start to finish",
    slot: grid(
      [
        ["01", "Bring it in", "Upload your files or start from a template."],
        ["02", "Shape it", "Edit, comment and decide together."],
        ["03", "Share it", "Publish it, send it, or hand it off."],
      ].map(([n, title, body]) =>
        stack(
          el,
          [
            rule(el),
            words(el, n ?? "", 64, 400, true),
            words(el, title ?? "", 20, 600),
            words(el, body ?? "", 15, 400, true),
          ],
          10
        )
      ),
      300,
      32
    ),
  }),
  team: (el) => ({
    body: "",
    eyebrow: "",
    heading: "The people behind it",
    slot: grid(
      [
        ["Alex Rivera", "Founder"],
        ["Sam Chen", "Design"],
        ["Jordan Lee", "Engineering"],
        ["Taylor Brooks", "Support"],
      ].map(([name, role]) =>
        stack(
          el,
          [
            frame(el, 280),
            words(el, name ?? "", 16, 600),
            words(el, role ?? "", 14, 400, true),
          ],
          6
        )
      ),
      220,
      24
    ),
  }),
  testimonials: (el) => ({
    body: "",
    eyebrow: "",
    heading: "Loved by the people who use it",
    slot: grid(
      QUOTES.map(([quote, name, role, avatarInitials]) =>
        stack(
          el,
          [
            words(el, "“", 56, 400, true),
            words(el, quote ?? "", 20, 400),
            line(
              el,
              [
                el("avatar", { avatarInitials }),
                stack(
                  el,
                  [
                    words(el, name ?? "", 14, 600),
                    words(el, role ?? "", 13, 400, true),
                  ],
                  0
                ),
              ],
              12
            ),
          ],
          16
        )
      ),
      300,
      40
    ),
  }),
};

/** A design's words, slot and look, from whichever set it is in. */
const built = (
  design: Exclude<SectionDesignId, "blank">,
  brand?: BrandKitDoc | null
): Design => {
  const el = make(brand);
  if (design in BOLD_DESIGNS) {
    return BOLD_DESIGNS[design as BoldDesignId](el, boldColors(brand));
  }
  if (design in MORE_DESIGNS) {
    return MORE_DESIGNS[design as MoreDesignId](el);
  }
  return DESIGNS[
    design as Exclude<SectionDesignId, "blank" | MoreDesignId | BoldDesignId>
  ](el);
};

/**
 * A new section in a design: the section the builder would add, with the
 * design's words, its slot filled, and its own layout where it has one.
 * "blank" is the section as it was.
 */
export const designedSection = (
  base: PageContentSection,
  design: SectionDesignId,
  brand?: BrandKitDoc | null
): PageContentSection => {
  if (design === "blank") {
    return base;
  }
  const { slot, style, ...said } = built(design, brand);
  return { ...base, ...style, ...said, slot };
};
