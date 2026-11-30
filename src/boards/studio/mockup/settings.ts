/**
 * The Mockup Studio's settings: which object the picture goes on, how that
 * object is finished, turned, lit and shadowed, and what is behind it.
 *
 * Kept as one flat record so it travels as the recipe on the placed picture
 * and opens again exactly as it was.
 */

/** The Studio tool's id, here so the tool bar can name it without loading 3D. */
export const MOCKUP_TOOL_ID = "mockups";

export type MockupKind =
  | "phone"
  | "phoneAir"
  | "phonePro"
  | "tablet"
  | "tablet13"
  | "laptop"
  | "monitor"
  | "poster"
  | "framed"
  | "card"
  | "letterhead"
  | "cards"
  | "mug"
  | "bottle"
  | "mugDiner"
  | "bottleSport"
  | "tote"
  | "tee"
  | "box"
  | "blade"
  | "fascia"
  | "billboard";

export type MockupFinish =
  | "black"
  | "blue"
  | "silver"
  | "gold"
  | "white"
  | "oak";
export type MockupBackground = "color" | "gradient" | "picture" | "clear";
export type MockupShadow = "none" | "soft" | "hard";
/** What a device's glass and metal reflect: a bright room, or a dark studio. */
export type MockupReflections = "room" | "studio";
/** What the object sits on or stands off: nothing but its shadow, or a surface. */
export type MockupSurface =
  | "none"
  | "paper"
  | "linen"
  | "concrete"
  | "oak"
  | "marble"
  | "terrazzo"
  | "fabric";

export const SURFACES: { id: MockupSurface; label: string }[] = [
  { id: "none", label: "None" },
  { id: "paper", label: "Paper" },
  { id: "linen", label: "Linen" },
  { id: "concrete", label: "Concrete" },
  { id: "oak", label: "Oak" },
  { id: "marble", label: "Marble" },
  { id: "terrazzo", label: "Terrazzo" },
  { id: "fabric", label: "Fabric" },
];

export interface MockupSettings {
  /** Ambient light, 0..2. */
  ambient: number;
  background: MockupBackground;
  bgColor: string;
  /** The gradient's second color, at the foot. */
  bgColor2: string;
  /** A lasting address for a picture behind, when there is one. */
  bgImage: string;
  /**
   * The object's own color, for merch, signs and stationery: the mug's
   * glaze, the bottle's plastic, the sign's board. A brand color, usually.
   */
  color: string;
  finish: MockupFinish;
  /** Lens angle in degrees: small is flat and far, large is near and deep. */
  fov: number;
  /** Paper: 0 matte, 1 gloss. */
  gloss: number;
  /** Key light, 0..6. */
  key: number;
  kind: MockupKind;
  /** How far open a laptop's lid is, in degrees from shut. */
  lid: number;
  /** How far the object stands off the surface behind it, in object units. */
  lift: number;
  /** Where the key light comes from, in degrees: 0 above, 90 from the right. */
  lightAngle: number;
  reflections: MockupReflections;
  rotX: number;
  rotY: number;
  rotZ: number;
  shadow: MockupShadow;
  /** How dark the shadow is, 0..1. */
  shadowStrength: number;
  surface: MockupSurface;
  zoom: number;
}

export const MOCKUP_DEFAULTS: MockupSettings = {
  ambient: 0.25,
  background: "color",
  bgColor: "#e9e7e2",
  bgColor2: "#c9c6bf",
  bgImage: "",
  color: "#f4f2ed",
  finish: "black",
  fov: 28,
  gloss: 0.2,
  key: 1,
  kind: "phone",
  lid: 105,
  lift: 0.35,
  lightAngle: 320,
  reflections: "room",
  rotX: 6,
  rotY: -22,
  rotZ: 0,
  shadow: "soft",
  shadowStrength: 0.35,
  surface: "none",
  zoom: 1,
};

export type MockupGroup = "Devices" | "Print" | "Merch" | "Signs";

export const MOCKUP_GROUPS: readonly MockupGroup[] = [
  "Devices",
  "Print",
  "Merch",
  "Signs",
];

export interface MockupKindInfo {
  /** The finishes it comes in, first the default. */
  finishes: MockupFinish[];
  group: MockupGroup;
  id: MockupKind;
  label: string;
  /**
   * The screen's shape, width over height, for a device; null for print,
   * which takes the picture's own shape.
   */
  screen: number | null;
}

export const MOCKUP_KINDS: readonly MockupKindInfo[] = [
  {
    finishes: ["black", "white", "gold", "blue"],
    group: "Devices",
    id: "phone",
    label: "Phone",
    screen: 1179 / 2556,
  },
  {
    finishes: ["black", "white", "gold", "blue"],
    group: "Devices",
    id: "phoneAir",
    label: "Phone Air",
    screen: 1260 / 2736,
  },
  {
    finishes: ["black"],
    group: "Devices",
    id: "phonePro",
    label: "Phone Pro",
    screen: 1206 / 2622,
  },
  {
    finishes: ["silver", "black"],
    group: "Devices",
    id: "tablet",
    label: "Tablet",
    screen: 1640 / 2360,
  },
  {
    finishes: ["silver", "black"],
    group: "Devices",
    id: "tablet13",
    label: "Tablet 13-inch",
    screen: 2064 / 2752,
  },
  {
    finishes: ["silver", "black"],
    group: "Devices",
    id: "laptop",
    label: "Laptop",
    screen: 16 / 10,
  },
  {
    finishes: ["silver", "black", "white"],
    group: "Devices",
    id: "monitor",
    label: "Monitor",
    screen: 16 / 9,
  },
  {
    finishes: ["white"],
    group: "Print",
    id: "poster",
    label: "Poster",
    screen: null,
  },
  {
    finishes: ["black", "white", "oak"],
    group: "Print",
    id: "framed",
    label: "Framed print",
    screen: null,
  },
  {
    finishes: ["white"],
    group: "Print",
    id: "card",
    label: "Card",
    screen: null,
  },
  {
    finishes: ["white"],
    group: "Print",
    id: "letterhead",
    label: "Letterhead",
    screen: null,
  },
  {
    finishes: ["white"],
    group: "Print",
    id: "cards",
    label: "Business cards",
    screen: null,
  },
  {
    finishes: ["white"],
    group: "Merch",
    id: "mug",
    label: "Mug",
    screen: null,
  },
  {
    finishes: ["black", "white", "silver"],
    group: "Merch",
    id: "bottle",
    label: "Water bottle",
    screen: null,
  },
  {
    finishes: ["white"],
    group: "Merch",
    id: "mugDiner",
    label: "Diner mug",
    screen: null,
  },
  {
    finishes: ["white"],
    group: "Merch",
    id: "bottleSport",
    label: "Sport bottle",
    screen: null,
  },
  {
    finishes: ["white"],
    group: "Merch",
    id: "tote",
    label: "Tote bag",
    screen: null,
  },
  {
    finishes: ["white"],
    group: "Merch",
    id: "tee",
    label: "T-shirt",
    screen: null,
  },
  {
    finishes: ["white"],
    group: "Merch",
    id: "box",
    label: "Box",
    screen: null,
  },
  {
    finishes: ["black", "gold", "silver"],
    group: "Signs",
    id: "blade",
    label: "Hanging sign",
    screen: null,
  },
  {
    finishes: ["black", "oak", "white"],
    group: "Signs",
    id: "fascia",
    label: "Shopfront",
    screen: null,
  },
  {
    finishes: ["silver", "black"],
    group: "Signs",
    id: "billboard",
    label: "Billboard",
    screen: null,
  },
];

/** True for an object that takes the Color setting: merch, signs, stationery. */
export const takesColor = (kind: MockupKind): boolean => {
  const { group, id } = kindInfo(kind);
  return (
    group === "Merch" ||
    group === "Signs" ||
    id === "letterhead" ||
    id === "cards"
  );
};

export const kindInfo = (kind: MockupKind): MockupKindInfo =>
  MOCKUP_KINDS.find((k) => k.id === kind) ?? MOCKUP_KINDS[0];

export const FINISH_LABELS: Record<MockupFinish, string> = {
  black: "Black",
  blue: "Sky blue",
  gold: "Gold",
  oak: "Oak",
  silver: "Silver",
  white: "White",
};

/** A named camera angle, as Mockupreel's presets: the turn, and the lift. */
export interface MockupAngle {
  label: string;
  pose: Pick<MockupSettings, "lift" | "rotX" | "rotY" | "rotZ">;
}

export const MOCKUP_ANGLES: readonly MockupAngle[] = [
  { label: "Front", pose: { lift: 0.3, rotX: 0, rotY: 0, rotZ: 0 } },
  { label: "Hero", pose: { lift: 0.35, rotX: 6, rotY: -22, rotZ: 0 } },
  { label: "Above", pose: { lift: 0.4, rotX: 32, rotY: 18, rotZ: -6 } },
  { label: "Desk", pose: { lift: 0.04, rotX: 0, rotY: 0, rotZ: -14 } },
  { label: "Float", pose: { lift: 0.9, rotX: 14, rotY: 34, rotZ: 10 } },
  { label: "Side", pose: { lift: 0.35, rotX: 0, rotY: -58, rotZ: 0 } },
];

const KINDS = new Set(MOCKUP_KINDS.map((k) => k.id));
const FINISHES = new Set<string>(Object.keys(FINISH_LABELS));
const BACKGROUNDS = new Set<string>(["color", "gradient", "picture", "clear"]);
const SHADOWS = new Set<string>(["none", "soft", "hard"]);
const REFLECTIONS = new Set<string>(["room", "studio"]);
const SURFACE_IDS = new Set<string>(SURFACES.map((x) => x.id));
const HEX = /^#[0-9a-f]{6}$/i;

const num = (v: unknown, fallback: number, min: number, max: number) =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v))
    : fallback;
const color = (v: unknown, fallback: string) =>
  typeof v === "string" && HEX.test(v) ? v : fallback;
const oneOf = <T extends string>(v: unknown, set: Set<string>, fallback: T) =>
  typeof v === "string" && set.has(v) ? (v as T) : fallback;

/**
 * Settings read back from a recipe (a JSON string or an object), every value
 * checked and anything missing or wrong taken from the defaults, so an old
 * or damaged recipe still opens.
 */
export const mockupSettingsFrom = (raw: unknown): MockupSettings => {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      value = null;
    }
  }
  const v = (value && typeof value === "object" ? value : {}) as Record<
    string,
    unknown
  >;
  const d = MOCKUP_DEFAULTS;
  const kind = oneOf<MockupKind>(v.kind, KINDS, d.kind);
  const finish = oneOf<MockupFinish>(v.finish, FINISHES, d.finish);
  return {
    ambient: num(v.ambient, d.ambient, 0, 2),
    background: oneOf<MockupBackground>(
      v.background,
      BACKGROUNDS,
      d.background
    ),
    bgColor: color(v.bgColor, d.bgColor),
    bgColor2: color(v.bgColor2, d.bgColor2),
    bgImage: typeof v.bgImage === "string" ? v.bgImage : "",
    color: color(v.color, d.color),
    finish: kindInfo(kind).finishes.includes(finish)
      ? finish
      : kindInfo(kind).finishes[0],
    fov: num(v.fov, d.fov, 8, 70),
    gloss: num(v.gloss, d.gloss, 0, 1),
    key: num(v.key, d.key, 0, 6),
    kind,
    lid: num(v.lid, d.lid, 60, 180),
    lift: num(v.lift, d.lift, 0, 2),
    lightAngle: num(v.lightAngle, d.lightAngle, 0, 360),
    reflections: oneOf<MockupReflections>(
      v.reflections,
      REFLECTIONS,
      d.reflections
    ),
    rotX: num(v.rotX, d.rotX, -90, 90),
    rotY: num(v.rotY, d.rotY, -180, 180),
    rotZ: num(v.rotZ, d.rotZ, -180, 180),
    shadow: oneOf<MockupShadow>(v.shadow, SHADOWS, d.shadow),
    shadowStrength: num(v.shadowStrength, d.shadowStrength, 0, 1),
    surface: oneOf<MockupSurface>(v.surface, SURFACE_IDS, d.surface),
    zoom: num(v.zoom, d.zoom, 0.3, 2.5),
  };
};

/** The settings for another object: its own first finish if the current one is not offered. */
export const withKind = (
  settings: MockupSettings,
  kind: MockupKind
): MockupSettings => {
  const { finishes } = kindInfo(kind);
  return {
    ...settings,
    finish: finishes.includes(settings.finish) ? settings.finish : finishes[0],
    kind,
  };
};
