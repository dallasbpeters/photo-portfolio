import type { StudioParam, StudioSection, StudioValues } from "../types";
import type { BrandCopy } from "./brandCopy";
import { rolesOf } from "./layoutKit";
import {
  backGroundOf,
  contactLine,
  emailFor,
  isBack,
  isCard,
  isFront,
  isLetter,
  isPrint,
  SAMPLE,
} from "./printLayouts";

/**
 * The settings of the print pieces (printLayouts.ts): contact lines, which
 * show, the logo, alignment, the back, the letterhead's head, contact block
 * and margins.
 */

const text = (
  key: string,
  label: string,
  start: (b: BrandCopy | null) => string,
  when = isPrint
): StudioParam => ({
  default: "",
  key,
  label,
  maxLength: 80,
  placeholder: (_v, brand) => start(brand),
  section: "print",
  type: "text",
  when,
});

const toggle = (
  key: string,
  label: string,
  when: (v: StudioValues) => boolean,
  start = true
): StudioParam => ({
  default: start,
  key,
  label,
  section: "print",
  type: "checkbox",
  when,
});

export const PRINT_SECTIONS: StudioSection[] = [
  {
    blurb:
      "Contact lines, which of them show, the logo's place and size, alignment, and the page's margins.",
    id: "print",
    open: true,
    title: "Card & letterhead",
  },
];

export const PRINT_PARAMS: StudioParam[] = [
  text("email", "Email", emailFor),
  text("phone", "Phone", (b) => contactLine(b, "phone", SAMPLE.phone)),
  text("address", "Address", (b) => contactLine(b, "address", SAMPLE.address)),
  toggle("showTitle", "Show title", isFront),
  toggle("showEmail", "Show email", isPrint),
  toggle("showPhone", "Show phone", isPrint),
  toggle("showSite", "Show website", isPrint),
  toggle("showAddress", "Show address", isPrint),
  toggle("showName", "Show name", isBack),
  toggle("showTagline", "Show tagline", isBack),
  {
    default: "left",
    key: "printAlign",
    label: "Alignment",
    options: [
      { label: "Left", value: "left" },
      { label: "Centred", value: "center" },
      { label: "Right", value: "right" },
    ],
    section: "print",
    type: "select",
    when: isFront,
  },
  {
    default: "top",
    key: "cardNamePlace",
    label: "Name and title",
    options: [
      { label: "At the top", value: "top" },
      { label: "In the middle", value: "middle" },
      { label: "Above the contact lines", value: "bottom" },
    ],
    section: "print",
    type: "select",
    when: isFront,
  },
  {
    default: "middle",
    key: "backPlace",
    label: "Logo and words",
    options: [
      { label: "In the middle", value: "middle" },
      { label: "At the top", value: "top" },
      { label: "At the bottom", value: "bottom" },
    ],
    section: "print",
    type: "select",
    when: isBack,
  },
  {
    key: "cardBg",
    label: "Background (a Studio picture)",
    section: "print",
    type: "studio",
    when: isCard,
  },
  {
    default: 100,
    key: "cardBgOpacity",
    label: "Background opacity (%)",
    max: 100,
    min: 0,
    section: "print",
    step: 5,
    type: "range",
    when: (v) => isCard(v) && Boolean(v.cardBg),
  },
  {
    default: "top-right",
    key: "logoPlace",
    label: "Logo",
    options: [
      { label: "Top right", value: "top-right" },
      { label: "Top left", value: "top-left" },
      { label: "None", value: "none" },
    ],
    section: "print",
    type: "select",
    when: isFront,
  },
  {
    default: 26,
    key: "logoSize",
    label: "Logo size (% of height)",
    max: 60,
    min: 10,
    section: "print",
    type: "range",
    when: isFront,
  },
  {
    default: "none",
    key: "cardBar",
    label: "color band",
    options: [
      { label: "None", value: "none" },
      { label: "Top edge", value: "top" },
      { label: "Bottom edge", value: "bottom" },
    ],
    section: "print",
    type: "select",
    when: isFront,
  },
  {
    default: "accent",
    key: "backGround",
    label: "Back color",
    options: [
      { label: "Accent", value: "accent" },
      { label: "Ink", value: "ink" },
      { label: "Ground", value: "ground" },
    ],
    section: "print",
    type: "select",
    when: isBack,
  },
  {
    auto: (v, palette, brand) => {
      const r = rolesOf(palette, v, brand?.accent);
      return backGroundOf(r, String(v.backGround || "accent"));
    },
    default: "",
    key: "cardBackColor",
    label: "Back color (own)",
    section: "print",
    type: "color",
    when: isBack,
  },
  {
    default: 40,
    key: "backLogoSize",
    label: "Logo size (% of height)",
    max: 70,
    min: 15,
    section: "print",
    type: "range",
    when: isBack,
  },
  {
    default: "logo-left",
    key: "headerLayout",
    label: "Header",
    options: [
      { label: "Logo left", value: "logo-left" },
      { label: "Logo right", value: "logo-right" },
      { label: "Centred", value: "centred" },
    ],
    section: "print",
    type: "select",
    when: isLetter,
  },
  {
    default: "footer",
    key: "contactPlace",
    label: "Contact block",
    options: [
      { label: "Footer", value: "footer" },
      { label: "Header", value: "header" },
      { label: "Side column", value: "side" },
    ],
    section: "print",
    type: "select",
    when: isLetter,
  },
  toggle("headRule", "Rule under header", isLetter),
  {
    default: 9,
    key: "letterLogo",
    label: "Logo size (% of width)",
    max: 25,
    min: 4,
    section: "print",
    type: "range",
    when: isLetter,
  },
  {
    default: 9,
    key: "pageMargin",
    label: "Margins (% of width)",
    max: 18,
    min: 5,
    section: "print",
    type: "range",
    when: isLetter,
  },
];
