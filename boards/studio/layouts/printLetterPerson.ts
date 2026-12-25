import { outlineFontReady } from "../generators/vectorType";
import type { StudioParam, StudioSection, StudioValues } from "../types";
import type { BrandCopy } from "./brandCopy";
import { type SetText, setText } from "./layoutKit";
import { rolesOf } from "./layoutRoles";
import { DEFAULT_FACE, faced, type LayoutKit } from "./layoutTool";
import { partInk } from "./printLetterParts";

/**
 * The person a letterhead is for: their name and their role, set over the
 * contact lines wherever those stand (footer, header or side column). Each
 * has a face, weight, size and color of its own; with none picked the name
 * takes the headline's face and the role the body's. With neither typed,
 * nothing is drawn and the contact block is where it always was.
 */

const LETTER = "letterhead";
const SECTION = "print-person";

type Part = "Person" | "Role";

const SPEC = {
  Person: {
    base: "headFont",
    lead: 1.25,
    size: 3,
    weight: 700,
    word: "person",
  },
  Role: { base: "bodyFont", lead: 1.35, size: 2.4, weight: 400, word: "role" },
} as const;
const PARTS: Part[] = ["Person", "Role"];

const isLetter = (v: StudioValues) => v.layout === LETTER;

const wordOf = (v: StudioValues, part: Part): string =>
  String(v[SPEC[part].word] ?? "").trim();

/** Whether a part has a face or weight picked for it. */
const hasOwnFace = (v: StudioValues, part: Part): boolean =>
  Boolean(v[`print${part}Font`] || v[`print${part}Weight`]);

const familyOf = (v: StudioValues, brand: BrandCopy | null, part: Part) => {
  const { base } = SPEC[part];
  return String(
    v[`print${part}Font`] || v[base] || brand?.[base] || DEFAULT_FACE
  );
};

const weightOf = (v: StudioValues, part: Part): number =>
  Number(v[`print${part}Weight`]) || SPEC[part].weight;

/** The part's own face; the layout's while that loads, or with none picked. */
const faceFor = (k: LayoutKit, part: Part) => {
  const usual = part === "Person" ? k.head : k.body;
  if (!hasOwnFace(k.v, part)) {
    return usual;
  }
  return faced(familyOf(k.v, k.brand, part), weightOf(k.v, part)) ?? usual;
};

const scaleOf = (v: StudioValues, part: Part): number => {
  const n = Number(v[`print${part}Size`]);
  const percent = v[`print${part}Size`] === "" || !Number.isFinite(n) ? 100 : n;
  return Math.min(4, Math.max(0.2, (percent || 100) / 100));
};

const inkOf = (k: LayoutKit, part: Part): string =>
  part === "Person"
    ? partInk(k.v, "printPersonColor", k.c.head ?? k.c.ink)
    : partInk(k.v, "printRoleColor", k.c.text ?? k.c.muted);

const NONE: SetText = { h: 0, size: 0, svg: "" };

/**
 * The name and, under it, the role, from `y` down. Its height has the room
 * that stands between it and the contact lines; 0 with nothing typed.
 */
export const personBlock = (
  k: LayoutKit,
  at: { align: "center" | "left" | "right"; w: number; x: number; y: number }
): SetText => {
  if (!isLetter(k.v)) {
    return NONE;
  }
  let { y } = at;
  let svg = "";
  let left = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  for (const part of PARTS) {
    const words = wordOf(k.v, part);
    if (!words) {
      continue;
    }
    const set = setText(faceFor(k, part), words, {
      align: at.align,
      fill: inkOf(k, part),
      lead: SPEC[part].lead,
      size: k.u * SPEC[part].size * scaleOf(k.v, part),
      w: at.w,
      x: at.x,
      y,
    });
    svg += set.svg;
    y += set.h;
    if (set.ink) {
      left = Math.min(left, set.ink.x);
      right = Math.max(right, set.ink.x + set.ink.w);
    }
  }
  if (!svg) {
    return NONE;
  }
  return {
    h: y - at.y + k.u * 1.4,
    ink: { w: right - left, x: left },
    size: 0,
    svg,
  };
};

/** How tall the name and role stand in a column `w` wide. */
export const personHeight = (k: LayoutKit, w: number): number =>
  personBlock(k, { align: "left", w, x: 0, y: 0 }).h;

/** Waits for the faces picked for the name and the role, before a file is made. */
export const personFacesReady = async (
  v: StudioValues,
  brand: BrandCopy | null
): Promise<void> => {
  await Promise.all(
    PARTS.filter((part) => hasOwnFace(v, part) && wordOf(v, part)).map(
      async (part) => {
        const weight = weightOf(v, part);
        if (!(await outlineFontReady(familyOf(v, brand, part), weight))) {
          await outlineFontReady(DEFAULT_FACE, weight);
        }
      }
    )
  );
};

/* ------------------------------------------------------------- settings */

const WEIGHTS = [
  { label: "The usual", value: "" },
  { label: "Light", value: "300" },
  { label: "Regular", value: "400" },
  { label: "Medium", value: "500" },
  { label: "Bold", value: "700" },
  { label: "Extra bold", value: "800" },
  { label: "Black", value: "900" },
];

const styleParams = (part: Part, label: string): StudioParam[] => [
  {
    brandRole: part === "Person" ? "head" : "body",
    default: "",
    key: `print${part}Font`,
    label: `${label} font`,
    section: SECTION,
    type: "font",
    when: isLetter,
  },
  {
    default: "",
    key: `print${part}Weight`,
    label: `${label} weight`,
    options: WEIGHTS,
    section: SECTION,
    type: "select",
    when: isLetter,
  },
  {
    default: 100,
    key: `print${part}Size`,
    label: `${label} size (%)`,
    max: 300,
    min: 30,
    section: SECTION,
    step: 5,
    type: "range",
    when: isLetter,
  },
  {
    auto: (v, palette, brand) => {
      const r = rolesOf(palette, v, brand);
      return part === "Person" ? (r.head ?? r.ink) : (r.text ?? r.muted);
    },
    default: "",
    key: `print${part}Color`,
    label: `${label} color`,
    section: SECTION,
    type: "color",
    when: isLetter,
  },
];

/** The words: typed as the contact lines are, by the studio or a client. */
export const LETTER_PERSON_WORDS: StudioParam[] = [
  {
    default: "",
    key: "person",
    label: "Person's name",
    maxLength: 80,
    placeholder: () => "Leave empty for none",
    section: "print",
    type: "text",
    when: isLetter,
  },
  {
    default: "",
    key: "role",
    label: "Role",
    maxLength: 80,
    placeholder: () => "Their job title",
    section: "print",
    type: "text",
    when: isLetter,
  },
];

export const LETTER_PERSON_PARAMS: StudioParam[] = [
  ...LETTER_PERSON_WORDS,
  ...styleParams("Person", "Name"),
  ...styleParams("Role", "Role"),
];

export const LETTER_PERSON_SECTIONS: StudioSection[] = [
  { id: SECTION, open: false, title: "Person and role" },
];
