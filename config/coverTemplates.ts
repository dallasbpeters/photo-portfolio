import { AD_SIZES, PRINT_DPI } from "./adLayout.ts";
import type { CoverSize } from "./coverScene.ts";
import { GPT_SHAPES, nearestShape } from "./coverShapes.ts";
import { rangeSizes } from "./printRange.ts";
import { PRINT_PRESETS, printAdSize, printSizeId } from "./printSize.ts";

/**
 * Every size a cover can be made at, out of the lists the site already has:
 * the networks' sizes (socialSizes.ts), the screens (adLayout.ts), and the
 * products the site prints (printRange.ts) with the common photo and paper
 * sizes (printSize.ts). Nothing is listed twice, so a size changed there is
 * changed here.
 */

export type TemplateKind = "print" | "screen" | "social";

export interface CoverTemplate extends CoverSize {
  /** Other words it is looked for by: "Framed print", "Letterhead". */
  also: string;
  group: string;
  kind: TemplateKind;
  /** The network, or the product: what it is listed under. */
  under: string;
}

const centsFor = (size: { h: number; w: number }) =>
  nearestShape(GPT_SHAPES, size).cents;

const SCREENS = new Set(["Deck", "Email", "Landing"]);

/** The networks' sizes, and the screens'. */
const ON_SCREEN: CoverTemplate[] = AD_SIZES.filter(
  ({ group }) => group !== "Print"
).map((size) => ({
  ...size,
  also: "",
  cents: centsFor(size),
  kind: SCREENS.has(size.group) ? "screen" : "social",
  under: size.group,
}));

const IN = 25.4;

interface PrintProduct {
  /** In millimetres, short side first. */
  mm: readonly [number, number];
  /** What a sheet this size is called, where it has a name. */
  name?: string;
  /** What the range calls the product printed on it. */
  product: string;
  /** A paper size rather than a product: named after none it also fits. */
  sheet?: boolean;
}

const inches = (
  product: string,
  w: number,
  h: number,
  name?: string
): PrintProduct => ({ mm: [w * IN, h * IN], name, product });

/** What neither list has: see docs/social-sizes.md for where each is from. */
const ALSO_PRINTED: PrintProduct[] = [
  inches("Cards", 4, 6, "Postcard"),
  inches("Cards", 6, 11, "Large postcard"),
  inches("Flyers", 4, 9, "Rack card"),
  inches("Flyers", 4.25, 11, "Door hanger"),
  inches("Flyers", 2, 6, "Bookmark"),
  { mm: [841, 1189], name: "A0", product: "Scientific posters" },
  inches("Scientific posters", 36, 48),
  inches("Banners", 33, 80, "Retractable banner"),
];

/** How a product in the range is listed: framed prints are posters' sizes. */
const LISTED_UNDER: Record<string, string> = {
  Canvas: "Posters",
  "Framed prints": "Posters",
  Letterhead: "Flyers",
  "Roll-up banner": "Banners",
};

const PAPER = [
  ["A6", 105, 148],
  ["A5", 148, 210],
  ["A4", 210, 297],
  ["A3", 297, 420],
  ["A2", 420, 594],
  ["A1", 594, 841],
  ["DL", 99, 210],
  ["Letter", 8.5 * IN, 11 * IN],
  ["Half letter", 5.5 * IN, 8.5 * IN],
] as const;

/** Near enough to be the same sheet: 2 mm, as the print range reads it. */
const SAME_MM = 2;

const sameSheet = (
  [a, b]: readonly [number, number],
  [c, d]: readonly [number, number]
): boolean => Math.abs(a - c) <= SAME_MM && Math.abs(b - d) <= SAME_MM;

const PRODUCTS = [
  "Business cards",
  "Cards",
  "Flyers",
  "Envelopes",
  "Posters",
  "Scientific posters",
  "Banners",
];

const everyPrint = (): PrintProduct[] => [
  ...rangeSizes().map(({ label, mm }) => ({ mm, product: label })),
  ...ALSO_PRINTED,
  ...PRINT_PRESETS.map(({ h, label, w }) =>
    label.includes("envelope")
      ? inches("Envelopes", w, h, label)
      : { ...inches("Posters", w, h), sheet: true }
  ),
];

/** "3.5 × 2 in" where it was made in inches, else "85 × 55 mm". */
const QUARTERS = 4;
const NEAR_INCH = 0.01;
const measured = (w: number, h: number): string => {
  const made = [w, h].every(
    (mm) =>
      Math.abs(mm / IN - Math.round((mm / IN) * QUARTERS) / QUARTERS) <
        NEAR_INCH || Math.abs(mm / IN - 4.125) < NEAR_INCH
  );
  const show = (mm: number) =>
    made ? String(Math.round((mm / IN) * 1000) / 1000) : String(Math.round(mm));
  return `${show(w)} × ${show(h)} ${made ? "in" : "mm"}`;
};

interface Sheet {
  mm: PrintProduct["mm"];
  name?: string;
  products: Set<string>;
}

/** Each sheet once, with every product it is printed as. */
const sheetsOf = (products: readonly PrintProduct[]): Sheet[] => {
  const sheets: Sheet[] = [];
  for (const { mm, name, product, sheet: bare } of products) {
    const known = sheets.find((sheet) => sameSheet(sheet.mm, mm));
    if (known) {
      known.name ??= name;
      if (!bare) {
        known.products.add(product);
      }
    } else {
      sheets.push({ mm, name, products: new Set([product]) });
    }
  }
  return sheets;
};

/** Both ways round, but for a square and a banner that stands. */
const turnsOf = ({ mm: [short, long] }: Sheet, under: string) =>
  under === "Banners" || short === long
    ? [[short, long] as const]
    : [[short, long] as const, [long, short] as const];

const printTemplates = (): CoverTemplate[] =>
  sheetsOf(everyPrint()).flatMap((sheet) => {
    const [first = ""] = sheet.products;
    const under = LISTED_UNDER[first] ?? first;
    const name =
      sheet.name ?? PAPER.find(([, a, b]) => sameSheet([a, b], sheet.mm))?.[0];
    return turnsOf(sheet, under).flatMap(([w, h]): CoverTemplate[] => {
      const spec = { dpi: PRINT_DPI, h: h / IN, w: w / IN };
      const size = printAdSize(printSizeId(spec));
      return size
        ? [
            {
              ...size,
              also: [...sheet.products].join(" "),
              cents: centsFor(size),
              inches: { h: spec.h, w: spec.w },
              kind: "print",
              label: [name, measured(w, h)].filter(Boolean).join(", "),
              under,
            },
          ]
        : [];
    });
  });

const inOrder = (a: CoverTemplate, b: CoverTemplate): number =>
  PRODUCTS.indexOf(a.under) - PRODUCTS.indexOf(b.under) ||
  a.w * a.h - b.w * b.h;

export const COVER_TEMPLATES: readonly CoverTemplate[] = [
  ...ON_SCREEN,
  ...printTemplates().sort(inOrder),
];

/** The one with this id, if there is one. */
export const coverTemplate = (id: unknown): CoverTemplate | undefined =>
  COVER_TEMPLATES.find((size) => size.id === id);
