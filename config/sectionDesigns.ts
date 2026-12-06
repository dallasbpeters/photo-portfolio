import type { BrandKitDoc } from "./brandKit.js";
import { createConceptElement } from "./conceptDefaults.js";
import type { ConceptSlot } from "./conceptSlots.js";
import type { PageContentSection } from "./pageSections.js";
import type {
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "./reviewConcept.js";

/**
 * Ready-made page sections for the page builder: the common ones a website
 * is made of (after the patterns on Mobbin and the sites it collects), each
 * a Content section whose slot is filled with real components (cards,
 * accordions, images, buttons, fields) in the brand's type and colors.
 * Everything in them stays editable: they are a start, not a lock.
 *
 * No eyebrow above each heading (an eyebrow on every section is decoration
 * with no meaning); the logo strip keeps its line, as its only words.
 */

export const SECTION_DESIGNS = [
  { id: "blank", label: "Blank" },
  { id: "features", label: "Features (grid of cards)" },
  { id: "steps", label: "How it works (steps)" },
  { id: "stats", label: "Numbers (stats)" },
  { id: "logos", label: "Logo strip (trusted by)" },
  { id: "testimonials", label: "Testimonials" },
  { id: "pricing", label: "Pricing" },
  { id: "faq", label: "FAQ" },
  { id: "team", label: "Team" },
  { id: "gallery", label: "Gallery" },
  { id: "split", label: "Picture and words" },
  { id: "cta", label: "Call to action" },
  { id: "contact", label: "Contact form" },
] as const;

export type SectionDesignId = (typeof SECTION_DESIGNS)[number]["id"];

type Words = Pick<PageContentSection, "body" | "eyebrow" | "heading">;

const make =
  (brand?: BrandKitDoc | null) =>
  (
    kind: ReviewConceptElementKind,
    patch: Partial<ReviewConceptElement> = {}
  ): ReviewConceptElement => ({
    ...createConceptElement(kind, brand),
    ...patch,
  });

const grid = (
  elements: ReviewConceptElement[],
  columnMin: number,
  gap = 24
): ConceptSlot => ({
  align: "stretch",
  columnMin,
  elements,
  gap,
  layout: "grid",
});

const row = (elements: ReviewConceptElement[], gap = 12): ConceptSlot => ({
  align: "center",
  elements,
  gap,
  layout: "row",
  wrap: true,
});

const column = (elements: ReviewConceptElement[], gap = 12): ConceptSlot => ({
  align: "stretch",
  elements,
  gap,
  layout: "column",
});

/** A picture frame to fill: empty until a picture is chosen. */
const frame = (
  el: ReturnType<typeof make>,
  height: number,
  width?: number
): ReviewConceptElement =>
  el("image", {
    layoutItem: {
      height: { mode: "fixed", value: height },
      width: width ? { mode: "fixed", value: width } : { mode: "fill" },
    },
  });

/** Each design: its words, and what fills its slot. */
const DESIGNS: Record<
  Exclude<SectionDesignId, "blank">,
  (el: ReturnType<typeof make>) => Words & { slot: ConceptSlot }
> = {
  contact: (el) => ({
    body: "Tell us a little about what you need, and we'll reply within a day.",
    eyebrow: "",
    heading: "Let's talk",
    slot: column([
      el("input", { placeholder: "Your name", text: "Name" }),
      el("input", { placeholder: "you@example.com", text: "Email" }),
      el("textarea", {
        placeholder: "What can we help with?",
        text: "Message",
      }),
      el("button", { text: "Send message" }),
    ]),
  }),
  cta: (el) => ({
    body: "Start in minutes. No card needed, and you can stop any time.",
    eyebrow: "",
    heading: "Ready when you are",
    slot: row([
      el("button", { text: "Get started" }),
      el("button", {
        background: "transparent",
        borderWidth: 1,
        text: "Talk to us",
      }),
    ]),
  }),
  faq: (el) => ({
    body: "",
    eyebrow: "",
    heading: "Questions, answered",
    slot: column(
      [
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
      ].map(([q, a]) =>
        el("accordion", {
          slots: {
            body: column([
              el("text", { fontSize: 16, fontWeight: 400, text: a }),
            ]),
          },
          text: q,
        })
      ),
      8
    ),
  }),
  features: (el) => ({
    body: "Everything you need, and nothing you don't.",
    eyebrow: "",
    heading: "Built for the way you work",
    slot: grid(
      [
        [
          "FlashIcon",
          "Fast from the start",
          "Set up in minutes, with nothing to install.",
        ],
        [
          "Shield01Icon",
          "Private by design",
          "Your work stays yours, and only yours.",
        ],
        [
          "UserGroupIcon",
          "Made for teams",
          "Share, comment and decide together.",
        ],
        [
          "Layers01Icon",
          "Everything in one place",
          "Files, notes and feedback side by side.",
        ],
        [
          "ChartUpIcon",
          "See what's working",
          "Simple reports that show what matters.",
        ],
        [
          "Settings01Icon",
          "Fits your process",
          "Shape it to the way you already work.",
        ],
      ].map(([iconName, title, body]) =>
        el("card", { iconName, text: `${title}\n${body}` })
      ),
      260
    ),
  }),
  gallery: (el) => ({
    body: "",
    eyebrow: "",
    heading: "Selected work",
    slot: grid(
      Array.from({ length: 6 }, () => frame(el, 240)),
      260,
      16
    ),
  }),
  logos: (el) => ({
    body: "",
    eyebrow: "Trusted by teams at",
    heading: "",
    slot: row(
      Array.from({ length: 6 }, () => frame(el, 40, 120)),
      40
    ),
  }),
  pricing: (el) => ({
    body: "Simple plans. Change or cancel any time.",
    eyebrow: "",
    heading: "Pick a plan",
    slot: grid(
      [
        ["Starter", "Free", "For trying it out: one project, the basics."],
        [
          "Pro",
          "$19 / month",
          "For people who use it every day: unlimited projects.",
        ],
        ["Team", "$49 / month", "For teams: shared spaces, roles and support."],
      ].map(([plan, price, body]) =>
        el("card", {
          bodySize: 16,
          fontSize: 32,
          slots: { footer: column([el("button", { text: `Choose ${plan}` })]) },
          text: `${price}\n${plan}: ${body}`,
        })
      ),
      240
    ),
  }),
  split: (el) => ({
    body: "Every project starts with a conversation and ends with work you are proud to show.",
    eyebrow: "",
    heading: "Made with care, start to finish",
    slot: row([frame(el, 360), el("button", { text: "Learn more" })], 32),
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
        el("card", { bodySize: 14, fontSize: 36, text: `${n}\n${label}` })
      ),
      180
    ),
  }),
  steps: (el) => ({
    body: "Three steps from first idea to finished work.",
    eyebrow: "",
    heading: "Simple from start to finish",
    slot: grid(
      [
        ["01 · Bring it in", "Upload your files or start from a template."],
        ["02 · Shape it", "Edit, comment and decide together."],
        ["03 · Share it", "Publish it, send it, or hand it off."],
      ].map(([title, body]) => el("card", { text: `${title}\n${body}` })),
      240
    ),
  }),
  team: (el) => ({
    body: "",
    eyebrow: "",
    heading: "The people behind it",
    slot: grid(
      [
        ["Alex Rivera", "Founder", "AR"],
        ["Sam Chen", "Design", "SC"],
        ["Jordan Lee", "Engineering", "JL"],
        ["Taylor Brooks", "Support", "TB"],
      ].map(([name, role, avatarInitials]) =>
        el("card", {
          slots: { header: column([el("avatar", { avatarInitials })]) },
          text: `${name}\n${role}`,
        })
      ),
      200
    ),
  }),
  testimonials: (el) => ({
    body: "",
    eyebrow: "",
    heading: "Loved by the people who use it",
    slot: grid(
      [
        ["“It cut our review time in half.”", "Morgan P., Studio lead"],
        [
          "“The first tool our whole team actually likes.”",
          "Riley K., Producer",
        ],
        ["“Clear, quick, and never in the way.”", "Casey D., Designer"],
      ].map(([quote, who]) => el("card", { text: `${quote}\n${who}` })),
      260
    ),
  }),
};

/**
 * A new section in a design: the section the builder would add, with the
 * design's words and its slot filled. "blank" is the section as it was.
 */
export const designedSection = (
  base: PageContentSection,
  design: SectionDesignId,
  brand?: BrandKitDoc | null
): PageContentSection => {
  if (design === "blank") {
    return base;
  }
  const { slot, ...words } = DESIGNS[design](make(brand));
  return { ...base, ...words, slot };
};
