import type { PrintFile, PrintProduct } from "./printers";

/**
 * The print range every brand gets without setup: a small startup's
 * stationery, marketing and office prints, each a real Gelato product. A
 * product shows only once the kit has a print file of its size, so nothing
 * is offered that has no design yet. Shared by the server (which prices and
 * orders them) and the client area.
 */

export type RangeGroup = "stationery" | "marketing" | "office";

export const RANGE_GROUPS: readonly { group: RangeGroup; title: string }[] = [
  { group: "stationery", title: "Stationery" },
  { group: "marketing", title: "Marketing" },
  { group: "office", title: "Office" },
];

/** The photograph a product is shown in (components/client/print). */
export type RangeMockup = "card" | "cards" | "framed" | "letterhead" | "poster";

interface RangeItem {
  group: RangeGroup;
  key: string;
  label: string;
  /** Trim size in millimetres, short side first. */
  mm: readonly [number, number];
  mockup: RangeMockup;
  /** Gelato's code for one printed side; `{o}` is hor or ver. */
  one?: string;
  /** Gelato's code for both sides printed. */
  two?: string;
  /** Words the design's name must have, where the size alone is not enough. */
  words?: RegExp;
}

const LETTERHEAD = /letter ?head/i;
const POSTER = /poster/i;
const NOTECARD = /\b(post ?card|note ?card|card|invit\w*)\b/i;
const FRAMED = /fram(e|ed)\b/i;
const CANVAS = /canvas/i;

const businessCard = (
  key: string,
  format: string,
  mm: readonly [number, number],
  one?: string
): RangeItem => ({
  group: "stationery",
  key,
  label: "Business cards",
  mm,
  mockup: "cards",
  one,
  two: `cards_pf_${format}_pt_350-gsm-coated-silk_cl_4-4_{o}`,
});

const flyer = (
  key: string,
  format: string,
  mm: readonly [number, number],
  mockup: RangeMockup
): RangeItem => ({
  group: "marketing",
  key,
  label: "Flyers",
  mm,
  mockup,
  one: `flyers_pf_${format}_pt_170-gsm-coated-silk_cl_4-0_{o}`,
  two: `flyers_pf_${format}_pt_170-gsm-coated-silk_cl_4-4_{o}`,
});

const notecard = (
  key: string,
  format: string,
  paper: string,
  mm: readonly [number, number]
): RangeItem => ({
  group: "stationery",
  key,
  label: "Cards",
  mm,
  mockup: "card",
  one: `cards_pf_${format}_pt_${paper}_cl_4-0_{o}`,
  two: `cards_pf_${format}_pt_${paper}_cl_4-4_{o}`,
  words: NOTECARD,
});

const ARCHIVAL_IN = "100-lb-cover-uncoated-offwhite-archival";
const ARCHIVAL_MM = "250-gsm-uncoated-offwhite-archival";

const poster = (
  format: string,
  paper: string,
  mm: readonly [number, number],
  words?: RegExp
): RangeItem => ({
  group: "marketing",
  key: `poster-${format}`,
  label: "Posters",
  mm,
  mockup: "poster",
  one: `flat_product_pf_${format}_pt_${paper}_cl_4-0_ct_none_prt_none_sft_none_set_none_{o}`,
  words,
});

const framed = (
  frame: string,
  format: string,
  paper: string,
  mm: readonly [number, number],
  colour = "black"
): RangeItem => ({
  group: "office",
  key: `framed-${format}`,
  label: "Framed prints",
  mm,
  mockup: "framed",
  one: `frame_and_poster_product_frs_${frame}_frc_${colour}_frm_wood_frp_w12xt22-mm_gt_plexiglass__pf_${format}_pt_${paper}_cl_4-0_ct_none_prt_none_{o}`,
  words: FRAMED,
});

const IN = 25.4;

/** Items with words come first: they win a size they share. */
export const PRINT_RANGE: readonly RangeItem[] = [
  {
    group: "stationery",
    key: "letterhead-a4",
    label: "Letterhead",
    mm: [210, 297],
    mockup: "letterhead",
    one: "flyers_pf_a4_pt_115-gsm-uncoated_cl_4-0_{o}",
    two: "flyers_pf_a4_pt_115-gsm-uncoated_cl_4-4_{o}",
    words: LETTERHEAD,
  },
  {
    group: "stationery",
    key: "letterhead-us",
    label: "Letterhead",
    mm: [8.5 * IN, 11 * IN],
    mockup: "letterhead",
    one: "flyers_pf_lt_pt_115-gsm-uncoated_cl_4-0_{o}",
    two: "flyers_pf_lt_pt_115-gsm-uncoated_cl_4-4_{o}",
    words: LETTERHEAD,
  },
  notecard("card-a6", "a6", "350-gsm-coated-silk", [105, 148]),
  notecard("card-a5", "a5", "350-gsm-coated-silk", [148, 210]),
  notecard("card-5x7", "5r", "130-lb-cover-coated-silk", [127, 177.8]),
  notecard("card-square", "sq", "350-gsm-coated-silk", [141, 141]),
  notecard("card-dl", "dl", "350-gsm-coated-silk", [99, 210]),
  poster("a4", ARCHIVAL_MM, [210, 297], POSTER),
  {
    group: "marketing",
    key: "poster-lt",
    label: "Posters",
    mm: [8.5 * IN, 11 * IN],
    mockup: "poster",
    one: "cards_pf_lt_pt_250-gsm-coated-silk_cl_4-0_{o}",
    words: POSTER,
  },
  framed("210x297mm", "a4", "170-gsm-coated-silk", [210, 297]),
  framed("11x14-inch", "11x14-inch", ARCHIVAL_IN, [11 * IN, 14 * IN]),
  framed("12x16-inch", "12x16-inch", "65-lb-cover-coated-silk", [
    12 * IN,
    16 * IN,
  ]),
  framed("16x20-inch", "16x20-inch", "65-lb-cover-coated-silk", [
    16 * IN,
    20 * IN,
  ]),
  framed("18x24-inch", "18x24-inch", "65-lb-cover-coated-silk", [
    18 * IN,
    24 * IN,
  ]),
  framed(
    "24x36-inch",
    "24x36-inch",
    "65-lb-cover-coated-silk",
    [24 * IN, 36 * IN],
    "dark-wood"
  ),
  {
    group: "office",
    key: "canvas-11x14",
    label: "Canvas",
    mm: [11 * IN, 14 * IN],
    mockup: "framed",
    one: "canvas_11x14-inch-270x350-mm_canvas_wood-fsc-slim_4-0_{o}",
    words: CANVAS,
  },
  {
    group: "office",
    key: "canvas-12x12",
    label: "Canvas",
    mm: [12 * IN, 12 * IN],
    mockup: "framed",
    one: "canvas_product_cf_12x12-inch_cm_canvas_cfrm_wood-fsc-2-cm_cl_4-0_{o}",
    words: CANVAS,
  },
  businessCard(
    "business-card-85x55",
    "bd",
    [55, 85],
    "cards_pf_bd_pt_300-gsm-coated-silk_cl_4-0_{o}"
  ),
  businessCard("business-card-us", "bx", [50.8, 88.9]),
  businessCard(
    "business-card-90x55",
    "bc",
    [55, 90],
    "cards_pf_bc_pt_350-gsm-coated-silk_cl_4-0_{o}"
  ),
  businessCard(
    "business-card-90x50",
    "bb",
    [50, 90],
    "cards_pf_bb_pt_350-gsm-coated-silk_cl_4-0_{o}"
  ),
  flyer("flyer-a4", "a4", [210, 297], "letterhead"),
  flyer("flyer-us", "lt", [8.5 * IN, 11 * IN], "letterhead"),
  flyer("flyer-a5", "a5", [148, 210], "card"),
  flyer("flyer-half-letter", "lg", [5.5 * IN, 8.5 * IN], "card"),
  flyer("flyer-a6", "a6", [105, 148], "card"),
  flyer("flyer-dl", "dl", [99, 210], "card"),
  poster("a3", ARCHIVAL_IN, [297, 420]),
  poster("a2", ARCHIVAL_IN, [420, 594]),
  poster("a1", ARCHIVAL_MM, [594, 841]),
  poster("11x14-inch", ARCHIVAL_IN, [11 * IN, 14 * IN]),
  poster("12x16-inch", ARCHIVAL_IN, [12 * IN, 16 * IN]),
  poster("12x18-inch", ARCHIVAL_IN, [12 * IN, 18 * IN]),
  poster("16x20-inch", ARCHIVAL_IN, [16 * IN, 20 * IN]),
  poster("18x24-inch", ARCHIVAL_IN, [18 * IN, 24 * IN]),
  poster("24x36-inch", ARCHIVAL_IN, [24 * IN, 36 * IN]),
  poster("12x12-inch", ARCHIVAL_IN, [12 * IN, 12 * IN]),
  poster("16x16-inch", ARCHIVAL_IN, [16 * IN, 16 * IN]),
  poster("300x400-mm", ARCHIVAL_MM, [300, 400]),
  poster("500x700-mm", ARCHIVAL_MM, [500, 700]),
  {
    group: "marketing",
    key: "roll-up",
    label: "Roll-up banner",
    mm: [850, 2000],
    mockup: "poster",
    one: "roll-ups-standard_pf_roll-up_pt_polyester-fabric_cl_4-0_ver",
  },
];

/** Every Gelato code the range can order, for the check in the tests. */
export const rangeSkus = (): string[] =>
  PRINT_RANGE.flatMap((item) =>
    [item.one, item.two].flatMap((code) => {
      if (!code) {
        return [];
      }
      if (!code.includes("{o}")) {
        return [code];
      }
      return item.mm[0] === item.mm[1]
        ? [code.replace("{o}", "hor")]
        : [code.replace("{o}", "hor"), code.replace("{o}", "ver")];
    })
  );

const BACK = /\bback\b/i;
const PRINT_SUFFIX = /-Print\b.*$|\.pdf$/i;
/** A stationery file is named "<kind>-<name>.pdf". */
const KIND_PREFIX = /^[a-z]+-/;
const PLURAL = /s$/;

/** A design's own name: "Business card-Print 3.35 2.17 in….pdf" → "Business card". */
export const designName = (
  file: Pick<PrintFile, "name" | "source">
): string => {
  const name = file.name.replace(PRINT_SUFFIX, "").trim();
  const own = file.source.startsWith("stationery:")
    ? name.replace(KIND_PREFIX, "")
    : name;
  return own || file.name;
};

/** "85 × 55 mm", or "3.5 × 2 in" for a size made in inches. */
const sizeWords = (item: RangeItem): string => {
  const [a, b] = item.mm;
  const inches = [a, b].every(
    (v) => Math.abs(v / IN - Math.round((v / IN) * 2) / 2) < 0.01
  );
  const show = (v: number) =>
    inches ? `${Math.round((v / IN) * 100) / 100}` : `${Math.round(v)}`;
  return `${show(b)} × ${show(a)} ${inches ? "in" : "mm"}`;
};

/** A design named only for what it is ("Business card") says nothing more. */
const isPlainName = (name: string, item: RangeItem): boolean =>
  item.label.toLowerCase().startsWith(name.toLowerCase().replace(PLURAL, ""));

const boardOf = (file: PrintFile): string => file.source.split(":")[0] ?? "";

/** Short and long trim sides in millimetres, or null without a size. */
const sidesMm = (file: PrintFile): [number, number] | null => {
  const w = file.widthIn ?? 0;
  const h = file.heightIn ?? 0;
  if (!(w > 0 && h > 0)) {
    return null;
  }
  return [Math.min(w, h) * IN, Math.max(w, h) * IN];
};

/** Within 2 mm, or 1.5% on a big print. */
const near = (a: number, b: number): boolean =>
  Math.abs(a - b) <= Math.max(2, b * 0.015);

const sameSize = (a: PrintFile, b: PrintFile): boolean => {
  const x = sidesMm(a);
  const y = sidesMm(b);
  return Boolean(x && y && near(x[0], y[0]) && near(x[1], y[1]));
};

/** The item a design is printed as: by size, and by name where sizes meet. */
export const rangeItemFor = (file: PrintFile): RangeItem | null => {
  const size = sidesMm(file);
  if (!size) {
    return null;
  }
  const fits = PRINT_RANGE.filter(
    (item) => near(size[0], item.mm[0]) && near(size[1], item.mm[1])
  );
  const name = designName(file);
  return (
    fits.find((item) => item.words?.test(name)) ??
    fits.find((item) => !item.words) ??
    null
  );
};

/** The back printed with a front: its own "… back" on the same board. */
const backFor = (
  front: PrintFile,
  files: readonly PrintFile[]
): PrintFile | null => {
  const backs = files.filter(
    (f) =>
      f.id !== front.id &&
      BACK.test(designName(f)) &&
      boardOf(f) === boardOf(front) &&
      sameSize(f, front)
  );
  const own = `${designName(front)} back`.toLowerCase();
  return (
    backs.find((f) => designName(f).toLowerCase() === own) ?? backs[0] ?? null
  );
};

export const RANGE_ID = /^range-[a-z0-9-]+~[0-9a-f-]{36}$/i;

/**
 * The range products a kit can order now: one per design that fits an item,
 * the newest file where a design was printed more than once.
 */
export const rangeProducts = (files: readonly PrintFile[]): PrintProduct[] => {
  const newest = new Map<string, { file: PrintFile; item: RangeItem }>();
  for (const file of files) {
    const item = BACK.test(designName(file)) ? null : rangeItemFor(file);
    if (!item) {
      continue;
    }
    const key = `${item.label}|${designName(file).toLowerCase()}`;
    const was = newest.get(key);
    if (!was || was.file.updatedAt < file.updatedAt) {
      newest.set(key, { file, item });
    }
  }
  const found = [...newest.values()];
  const count = new Map<string, number>();
  for (const { item } of found) {
    count.set(item.label, (count.get(item.label) ?? 0) + 1);
  }
  return found
    .map(({ file, item }) => {
      const back = file.pages > 1 ? null : backFor(file, files);
      const both = file.pages > 1 || back !== null;
      const code = (both ? item.two : item.one) ?? item.two ?? item.one ?? "";
      const w = file.widthIn ?? 0;
      const h = file.heightIn ?? 0;
      const sku = code.replace("{o}", w >= h ? "hor" : "ver");
      const name = designName(file);
      const label =
        (count.get(item.label) ?? 0) > 1
          ? `${item.label} · ${isPlainName(name, item) ? sizeWords(item) : name}`
          : item.label;
      return {
        assets: [
          { fileId: file.id, printArea: "default" },
          ...(back ? [{ fileId: back.id, printArea: "back" }] : []),
        ],
        attributes: {},
        group: item.group,
        id: `range-${item.key}~${file.id}`,
        label,
        mockup: item.mockup,
        service: "gelato" as const,
        sku,
      };
    })
    .sort(
      (a, b) =>
        RANGE_GROUPS.findIndex((g) => g.group === a.group) -
          RANGE_GROUPS.findIndex((g) => g.group === b.group) ||
        a.label.localeCompare(b.label)
    );
};
