import type { ConceptSlot } from "./conceptSlots.js";
import type { PageContentSection } from "./pageSections.js";
import {
  centered,
  column,
  frame,
  ghost,
  grid,
  halves,
  icon,
  layout,
  line,
  type Make,
  panel,
  row,
  rule,
  stack,
  ticked,
  words,
} from "./sectionDesignParts.js";

/**
 * More section designs, after the landing pages in Framer's gallery
 * (Billow, Flighty, pliability, Superlist, Vessel Archive, HeroKit, TinyPod,
 * Orwell…): heroes three ways, features as a bento, as alternating rows,
 * as a numbered list and as tiles; one big quote and a wall of them; FAQ
 * beside its answers; a dark closing band; before and after; two offers;
 * the tools it works with. A second design for a kind of section is a
 * different arrangement, not the same one recolored.
 */

export const MORE_SECTION_DESIGNS = [
  { id: "heroCentered", label: "Hero: centered, with a product shot" },
  { id: "heroSplit", label: "Hero: words beside a picture" },
  { id: "heroStatement", label: "Hero: one big statement" },
  { id: "bento", label: "Features: bento grid" },
  { id: "featureRows", label: "Features: alternating rows" },
  { id: "numbered", label: "Services: numbered list (01 /)" },
  { id: "tiles", label: "Use cases: tiles" },
  { id: "quote", label: "Testimonial: one big quote" },
  { id: "quoteWall", label: "Testimonials: a wall of quotes" },
  { id: "faqSplit", label: "FAQ: answers beside the heading" },
  { id: "ctaBand", label: "Call to action: dark band" },
  { id: "beforeAfter", label: "Before and after" },
  { id: "offers", label: "Pricing: two offers" },
  { id: "integrations", label: "Works with (integrations)" },
] as const;

export type MoreDesignId = (typeof MORE_SECTION_DESIGNS)[number]["id"];

type MoreDesign = Pick<PageContentSection, "body" | "eyebrow" | "heading"> & {
  slot: ConceptSlot;
  style?: Pick<
    PageContentSection,
    "bodyFont" | "fill" | "headingFont" | "layout"
  >;
};

const QUOTES = [
  ["We shipped the new site in a week, not a quarter.", "Ana G.", "Founder"],
  [
    "The only tool the whole team opens without being asked.",
    "Jo B.",
    "Ops lead",
  ],
  ["It replaced three subscriptions on day one.", "Sam T.", "Freelancer"],
  ["Support answered before I finished my coffee.", "Lee M.", "Designer"],
  ["Clear, quick, and it never gets in the way.", "Kai R.", "Producer"],
  ["Our clients notice the difference.", "Mo D.", "Studio owner"],
];

const quoteCard = (el: Make, [quote, name, role]: string[]) =>
  panel(el, [
    line(
      el,
      Array.from({ length: 5 }, () => icon(el, "StarIcon", 14)),
      2
    ),
    words(el, quote ?? "", 17),
    stack(
      el,
      [words(el, name ?? "", 14, 600), words(el, role ?? "", 13, 400, true)],
      0
    ),
  ]);

export const MORE_DESIGNS: Record<MoreDesignId, (el: Make) => MoreDesign> = {
  beforeAfter: (el) => ({
    body: "What changes when it does the busywork for you.",
    eyebrow: "",
    heading: "Before and after",
    slot: halves(
      [
        panel(el, [
          words(el, "Before", 13, 600, true),
          ...[
            "Five tools and a spreadsheet",
            "Chasing approvals by email",
            "Hours lost to copy and paste",
          ].map((t) =>
            line(el, [icon(el, "Cancel01Icon", 16), words(el, t, 15)], 8)
          ),
        ]),
        panel(
          el,
          [
            words(el, "After", 13, 600, true),
            ticked(el, "One place for every project", 15),
            ticked(el, "Approvals in a click", 15),
            ticked(el, "The busywork done for you", 15),
          ],
          {}
        ),
      ],
      "1fr 1fr",
      16
    ),
  }),
  bento: (el) => ({
    body: "",
    eyebrow: "",
    heading: "Everything in one place",
    slot: {
      align: "stretch",
      columns: 3,
      elements: [
        {
          ...panel(el, [
            words(el, "See it all at once", 22, 600),
            words(
              el,
              "Every project, task and file on one screen.",
              15,
              400,
              true
            ),
            frame(el, 260, undefined, 10),
          ]),
          gridPlacement: { columnSpan: 2, rowSpan: 2 },
        },
        panel(el, [
          icon(el, "FlashIcon"),
          words(el, "Fast", 18, 600),
          words(el, "Opens in under a second.", 14, 400, true),
        ]),
        panel(el, [
          icon(el, "Shield01Icon"),
          words(el, "Private", 18, 600),
          words(el, "Your work stays yours.", 14, 400, true),
        ]),
        {
          ...panel(el, [
            icon(el, "UserGroupIcon"),
            words(el, "Made for teams", 18, 600),
            words(el, "Share, comment and decide together.", 14, 400, true),
          ]),
          gridPlacement: { columnSpan: 2 },
        },
        panel(el, [
          words(el, "99.9%", 40, 500),
          words(el, "uptime, every month", 14, 400, true),
        ]),
      ],
      gap: 16,
      layout: "grid",
    },
  }),
  ctaBand: (el) => ({
    body: "No card needed, and you can stop any time.",
    eyebrow: "",
    heading: "Start today. It's free.",
    slot: row(
      [
        el("button", { text: "Get started" }),
        {
          ...ghost(el, "Book a demo"),
          borderColor: "#ffffff",
          color: "#ffffff",
        },
      ],
      12,
      "center"
    ),
    // The section itself is the band: dark, its words light.
    style: {
      bodyFont: { color: "#ffffff" },
      fill: { angle: 180, colors: ["#111111"], kind: "color" },
      headingFont: { color: "#ffffff" },
      ...layout({ align: "center", minHeight: 40, padding: "spacious" }),
    },
  }),
  faqSplit: (el) => ({
    body: "",
    eyebrow: "",
    heading: "Straight answers",
    slot: halves(
      [
        stack(
          el,
          [
            words(
              el,
              "Can't find what you need? Write to us and a person will reply.",
              16,
              400,
              true
            ),
            el("button", { text: "Contact us" }),
          ],
          16,
          "start"
        ),
        stack(
          el,
          [
            [
              "How long does setup take?",
              "Most people are running in ten minutes.",
            ],
            ["Can I cancel any time?", "Yes, from your account, in one click."],
            [
              "Is my data private?",
              "It is never shared or used to train anything.",
            ],
            ["Do you have a free plan?", "Yes, free for one project, forever."],
          ].map(([q, a]) =>
            el("accordion", {
              background: "transparent",
              borderBottomWidth: 1,
              borderLeftWidth: 0,
              borderRightWidth: 0,
              borderTopWidth: 0,
              fontSize: 17,
              paddingX: 0,
              paddingY: 18,
              radius: 0,
              slots: { body: column([words(el, a ?? "", 15, 400, true)]) },
              text: q,
            })
          ),
          0
        ),
      ],
      "2fr 3fr",
      64
    ),
  }),
  featureRows: (el) => ({
    body: "",
    eyebrow: "",
    heading: "How it helps",
    slot: column(
      [
        ["Plan in minutes", "Drag your week into place and see what's next."],
        [
          "Know before it happens",
          "Alerts tell you what changed, as it changes.",
        ],
        ["Bring everything in", "Import from the tools you already use."],
      ].map(([title, body], i) => {
        const copy = stack(
          el,
          [
            words(el, `0${i + 1}`, 14, 600, true),
            words(el, title ?? "", 30, 600),
            words(el, body ?? "", 17, 400, true),
            el("link", { text: "Learn more" }),
          ],
          12,
          "start"
        );
        const picture = frame(el, 340, undefined, 16);
        // Picture and words swap sides each row.
        return el("group", {
          group: halves(i % 2 ? [picture, copy] : [copy, picture]),
        });
      }),
      72
    ),
  }),
  heroCentered: (el) => ({
    body: "The one place to plan, make and ship your work, without the busywork.",
    eyebrow: "",
    heading: "Do your best work, faster",
    slot: centered(
      [
        line(
          el,
          [
            el("button", { text: "Start for free" }),
            ghost(el, "Watch the demo"),
          ],
          12
        ),
        words(
          el,
          "Free forever for one project. No card needed.",
          13,
          400,
          true
        ),
        frame(el, 480, undefined, 16),
      ],
      20
    ),
    style: layout({ align: "center", headingSize: "huge", minHeight: 80 }),
  }),
  heroSplit: (el) => ({
    body: "",
    eyebrow: "",
    heading: "Your work, in one calm place",
    slot: halves(
      [
        stack(
          el,
          [
            el("badge", { text: "New: share with a link" }),
            words(
              el,
              "Plan, make and ship without the five tabs and the spreadsheet.",
              18,
              400,
              true
            ),
            line(
              el,
              [
                el("button", { text: "Get started" }),
                ghost(el, "See how it works"),
              ],
              12
            ),
            line(
              el,
              [
                line(
                  el,
                  Array.from({ length: 5 }, () => icon(el, "StarIcon", 14)),
                  2
                ),
                words(el, "4.9 from 2,000+ reviews", 13, 400, true),
              ],
              8
            ),
          ],
          20,
          "start"
        ),
        frame(el, 520, undefined, 20),
      ],
      "1fr 1fr",
      56
    ),
    style: layout({ headingSize: "huge", minHeight: 80 }),
  }),
  heroStatement: (el) => ({
    body: "",
    eyebrow: "",
    heading: "WE BUILD THINGS THAT LAST",
    slot: grid(
      [
        ["Est. 2009", "Seventeen years of work"],
        ["120+", "Projects delivered"],
        ["4", "Cities we work in"],
      ].map(([n, label]) =>
        stack(
          el,
          [
            rule(el),
            words(el, n ?? "", 20, 600),
            words(el, label ?? "", 14, 400, true),
          ],
          8
        )
      ),
      200,
      32
    ),
    style: layout({
      headingSize: "huge",
      maxWidth: 120,
      minHeight: 90,
      valign: "bottom",
    }),
  }),
  integrations: (el) => ({
    body: "Connect the tools you already use. More every month.",
    eyebrow: "",
    heading: "Works with your stack",
    slot: grid(
      [
        "Slack",
        "Notion",
        "Figma",
        "Google Drive",
        "Stripe",
        "Zapier",
        "GitHub",
        "HubSpot",
      ].map((name) =>
        panel(el, [frame(el, 40, 40, 10), words(el, name, 15, 600)], {
          group: { align: "start", elements: [], gap: 12, layout: "column" },
          paddingX: 20,
          paddingY: 20,
        })
      ),
      180,
      12
    ),
  }),
  numbered: (el) => ({
    body: "",
    eyebrow: "",
    heading: "What we do",
    slot: column(
      [
        ["Brand identity", "Names, logos and the system around them."],
        ["Websites", "Fast, clear sites that are easy to update."],
        ["Product design", "Apps people understand on first use."],
        ["Content", "Words, photos and video that sound like you."],
      ].flatMap(([title, body], i) => [
        rule(el),
        el("group", {
          group: {
            align: "center",
            columns: 4,
            columnWidths: "56px 3fr 4fr 24px",
            elements: [
              words(el, `0${i + 1} /`, 14, 500, true),
              words(el, title ?? "", 26, 600),
              words(el, body ?? "", 16, 400, true),
              icon(el, "ArrowRight01Icon"),
            ],
            gap: 24,
            layout: "grid",
          },
          paddingY: 20,
        }),
      ]),
      0
    ),
  }),
  offers: (el) => ({
    body: "One price, everything included. No hidden fees.",
    eyebrow: "",
    heading: "Choose your pass",
    slot: grid(
      [
        [
          "Standard",
          "$490",
          ["Every session", "Course workbook", "Lunch both days"],
        ],
        [
          "Full access",
          "$890",
          ["Everything in Standard", "One-on-one review", "A year of updates"],
        ],
      ].map(([name, price, adds], i) =>
        panel(
          el,
          [
            words(el, String(name), 15, 600, true),
            words(el, String(price), 52, 500),
            rule(el),
            ...(adds as string[]).map((a) => ticked(el, a, 15)),
            i === 1
              ? el("button", { text: `Get ${name}` })
              : ghost(el, `Get ${name}`),
          ],
          {
            group: {
              align: "stretch",
              elements: [],
              gap: 14,
              layout: "column",
            },
            paddingX: 32,
            paddingY: 32,
          }
        )
      ),
      300,
      16
    ),
  }),
  quote: (el) => ({
    body: "",
    eyebrow: "",
    heading:
      "“It's the first tool our whole team opens every morning, without being asked.”",
    slot: centered(
      [
        line(
          el,
          [
            el("avatar", { avatarInitials: "AG" }),
            stack(
              el,
              [
                words(el, "Ana Godefroy", 15, 600),
                words(el, "Founder, Studio Godefroy", 14, 400, true),
              ],
              0
            ),
          ],
          12
        ),
      ],
      24
    ),
    style: layout({ align: "center", maxWidth: 56 }),
  }),
  quoteWall: (el) => ({
    body: "",
    eyebrow: "",
    heading: "What people say",
    slot: grid(
      QUOTES.map((q) => quoteCard(el, q)),
      260,
      16
    ),
  }),
  tiles: (el) => ({
    body: "Whatever you're working on, there's a place to start.",
    eyebrow: "",
    heading: "Made for how you work",
    slot: grid(
      [
        ["Layers01Icon", "Design"],
        ["ChartUpIcon", "Marketing"],
        ["UserGroupIcon", "Teams"],
        ["Clock01Icon", "Planning"],
        ["PuzzleIcon", "Product"],
        ["FlashIcon", "Sales"],
        ["Shield01Icon", "Legal"],
        ["StarIcon", "Events"],
      ].map(([name, label]) =>
        panel(el, [icon(el, name ?? "", 22), words(el, label ?? "", 16, 600)], {
          paddingX: 20,
          paddingY: 20,
        })
      ),
      150,
      12
    ),
  }),
};
