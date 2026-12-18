import { NO_BACKDROP, studioPicture } from "./resumeBackdrop.js";
import type { ResumeDoc, ResumeStyle } from "./resumePage.js";

/**
 * The resume designer's starting points. Each sets every setting, so a theme
 * is a complete design and a resume only stores what was changed from it.
 */
export interface ResumeTheme {
  blurb: string;
  id: string;
  label: string;
  style: ResumeStyle;
}

const BASE: ResumeStyle = {
  accent: "#1f1f1f",
  backdrop: NO_BACKDROP,
  bandFill: "#1f1f1f",
  bandInk: "#ffffff",
  baseSize: 9.5,
  bodyFont: "inter",
  bullet: "dot",
  contactPlace: "header",
  dateStyle: "right",
  header: "left",
  headingFont: "inter",
  headingWeight: 600,
  ink: "#1f1f1f",
  layout: "single",
  lineHeight: 1.4,
  margin: 0.7,
  muted: "#6b6b6b",
  nameSize: 28,
  panel: "none",
  panelOpacity: 70,
  paper: "#ffffff",
  photo: "none",
  photoSize: 0.95,
  radius: 4,
  sideFill: "#f3f3f1",
  sideInk: "#1f1f1f",
  sideWidth: 31,
  skillStyle: "inline",
  spacing: 1,
  titleStyle: "caps",
};

export const RESUME_THEMES: ResumeTheme[] = [
  {
    blurb: "Garamond and a warm brown, centred, one column.",
    id: "classic",
    label: "Classic",
    style: {
      ...BASE,
      accent: "#7a4a2b",
      baseSize: 10,
      bodyFont: "source-serif-4",
      header: "center",
      headingFont: "eb-garamond",
      headingWeight: 500,
      ink: "#1c1a17",
      lineHeight: 1.38,
      muted: "#6f665c",
      nameSize: 34,
      paper: "#fffdf8",
      titleStyle: "rule",
    },
  },
  {
    blurb: "Inter with a cobalt accent and a tinted side column.",
    id: "modern",
    label: "Modern",
    style: {
      ...BASE,
      accent: "#2a54e0",
      bodyFont: "inter",
      contactPlace: "side",
      headingFont: "inter-tight",
      headingWeight: 700,
      ink: "#151a24",
      layout: "sidebar-left",
      muted: "#5d6677",
      nameSize: 30,
      sideFill: "#eef2fa",
      sideInk: "#151a24",
      skillStyle: "tags",
      titleStyle: "bar",
    },
  },
  {
    blurb: "Geist, quiet labels in a left gutter, lots of air.",
    id: "minimal",
    label: "Minimal",
    style: {
      ...BASE,
      accent: "#111111",
      baseSize: 9,
      bodyFont: "geist",
      bullet: "dash",
      headingFont: "geist",
      headingWeight: 500,
      ink: "#111111",
      layout: "gutter",
      lineHeight: 1.5,
      margin: 0.8,
      muted: "#7a7a7a",
      nameSize: 24,
      sideWidth: 24,
      spacing: 1.15,
      titleStyle: "plain",
    },
  },
  {
    blurb: "A big Fraunces name, Newsreader text, a right-hand column.",
    id: "editorial",
    label: "Editorial",
    style: {
      ...BASE,
      accent: "#b8432a",
      baseSize: 9.5,
      bodyFont: "newsreader",
      dateStyle: "below",
      headingFont: "fraunces",
      headingWeight: 600,
      ink: "#211d1a",
      layout: "sidebar-right",
      lineHeight: 1.42,
      muted: "#776c63",
      nameSize: 44,
      paper: "#faf7f1",
      sideFill: "#faf7f1",
      sideInk: "#211d1a",
      sideWidth: 30,
      skillStyle: "list",
      titleStyle: "rule",
    },
  },
  {
    blurb: "A red band, bold grotesk, dates in their own column.",
    id: "swiss",
    label: "Swiss",
    style: {
      ...BASE,
      accent: "#e0301e",
      bandFill: "#e0301e",
      bandInk: "#ffffff",
      bodyFont: "hanken-grotesk",
      bullet: "dash",
      dateStyle: "column",
      header: "band",
      headingFont: "schibsted-grotesk",
      headingWeight: 800,
      ink: "#141414",
      muted: "#6a6a6a",
      nameSize: 36,
      skillStyle: "inline",
      titleStyle: "caps",
    },
  },
  {
    blurb: "Navy band, Libre Franklin, a gold accent and a side column.",
    id: "executive",
    label: "Executive",
    style: {
      ...BASE,
      accent: "#a8802f",
      bandFill: "#16233b",
      bandInk: "#f4efe3",
      bodyFont: "libre-franklin",
      contactPlace: "header",
      header: "band",
      headingFont: "source-serif-4",
      headingWeight: 600,
      ink: "#1b2230",
      layout: "sidebar-right",
      muted: "#5f6775",
      nameSize: 32,
      sideFill: "#f2f0ea",
      sideInk: "#1b2230",
      sideWidth: 32,
      skillStyle: "list",
      titleStyle: "rule",
    },
  },
  {
    blurb: "Soft color glows behind frosted-glass sections, in Manrope.",
    id: "aurora",
    label: "Aurora",
    style: {
      ...BASE,
      accent: "#5b45d6",
      backdrop: {
        ...NO_BACKDROP,
        blur: 96,
        glows: [
          { color: "#8f7bff", id: "a1", opacity: 70, size: 90, x: 92, y: 4 },
          { color: "#4fd1c5", id: "a2", opacity: 55, size: 70, x: 6, y: 34 },
          { color: "#ff9bc4", id: "a3", opacity: 45, size: 80, x: 70, y: 98 },
        ],
      },
      bodyFont: "manrope",
      headingFont: "manrope",
      headingWeight: 800,
      ink: "#17142b",
      muted: "#5c5873",
      nameSize: 38,
      panel: "glass",
      panelOpacity: 55,
      paper: "#f7f6fb",
      photo: "circle",
      radius: 14,
      skillStyle: "tags",
      titleStyle: "plain",
    },
  },
  {
    blurb: "A Studio gradient across the top that blurs away into the page.",
    id: "studio",
    label: "Studio",
    style: {
      ...BASE,
      accent: "#ff6a3d",
      backdrop: {
        ...NO_BACKDROP,
        area: "page",
        edge: "bottom",
        edgeBlur: 28,
        edgeReach: 75,
        picture: studioPicture("mesh", {
          colors: "#ffb38a,#ff6a3d,#ffd9a0,#f6c2d4,#fbf8f4",
          grain: 10,
        }),
        wash: 100,
      },
      bandInk: "#ffffff",
      bodyFont: "dm-sans",
      header: "left",
      headingFont: "space-grotesk",
      headingWeight: 700,
      ink: "#181512",
      muted: "#615a53",
      nameSize: 48,
      paper: "#fbf8f4",
      radius: 10,
      sideFill: "#fbf8f4",
      skillStyle: "tags",
      titleStyle: "bar",
    },
  },
];

export const RESUME_THEME_IDS = RESUME_THEMES.map((t) => t.id);

export const themeOf = (id: string): ResumeTheme =>
  RESUME_THEMES.find((t) => t.id === id) ?? (RESUME_THEMES[0] as ResumeTheme);

/** The settings a resume is drawn with: its theme, then its changes. */
export const resolveResumeStyle = (
  doc: Pick<ResumeDoc, "style" | "theme">
): ResumeStyle => ({ ...themeOf(doc.theme).style, ...doc.style });

/** The settings changed from the theme, after setting one. */
export const withSetting = <K extends keyof ResumeStyle>(
  doc: Pick<ResumeDoc, "style" | "theme">,
  key: K,
  value: ResumeStyle[K]
): Partial<ResumeStyle> => {
  const next = { ...doc.style };
  if (JSON.stringify(themeOf(doc.theme).style[key]) === JSON.stringify(value)) {
    delete next[key];
  } else {
    next[key] = value;
  }
  return next;
};
