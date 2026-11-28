/**
 * The 3D SVG Studio's settings: how deep the shape is pushed, what it is
 * made of, how it is lit and turned, and what is behind it. Plain data, so a
 * picture made here keeps them on its recipe and opens again as it was.
 */

export type Svg3dBackground = "transparent" | "color" | "picture" | "shader";

/** The solid alone, its mesh as lines alone, or the lines over the solid. */
export type Svg3dWire = "off" | "wire" | "both";

/** Every triangle of the mesh, or only the outline and sharp creases. */
export type Svg3dWireStyle = "mesh" | "edges";

export interface Svg3dSettings {
  /** Ambient light, 0–4. */
  ambient: number;
  autoRotate: boolean;
  background: Svg3dBackground;
  /** The bevel on the front and back edges, as a part of the shape's size. */
  bevel: number;
  bgColor: string;
  /**
   * The picture behind, when it has an address that lasts (a board or
   * collection picture). Glass bends it, which is most of what glass is.
   */
  bgImage: string;
  /** The brand kit shader played behind it, by id, when the background is one. */
  bgShader: string;
  clearcoat: number;
  clearcoatRoughness: number;
  color: string;
  /** How deep the shape is pushed, as a part of its width or height. */
  depth: number;
  /** The key light, 0–10. */
  directional: number;
  /** Color split in glass, 0–10. */
  dispersion: number;
  /** How much the room reflects in the surface, 0–3. */
  envIntensity: number;
  ior: number;
  iridescence: number;
  metalness: number;
  /** Degrees. */
  rotX: number;
  rotY: number;
  rotZ: number;
  roughness: number;
  /** Turns per ten seconds, when it spins. */
  spin: number;
  thickness: number;
  /** 0 is solid, 1 is clear glass. */
  transmission: number;
  wireColor: string;
  /** The mesh drawn as lines: off, alone, or over the solid. */
  wireframe: Svg3dWire;
  wireStyle: Svg3dWireStyle;
  /** The lines' width, in thousandths of the shape's size. */
  wireWidth: number;
  /** 1 fills the picture; smaller sits further back. */
  zoom: number;
}

export const SVG3D_DEFAULTS: Svg3dSettings = {
  ambient: 0.6,
  autoRotate: true,
  background: "color",
  bevel: 0.015,
  bgColor: "#f2f1ec",
  bgImage: "",
  bgShader: "",
  clearcoat: 0.5,
  clearcoatRoughness: 0.05,
  color: "#ffffff",
  depth: 0.12,
  directional: 3,
  dispersion: 3,
  envIntensity: 1.3,
  ior: 1.8,
  iridescence: 0.4,
  metalness: 0,
  rotX: -12,
  rotY: 24,
  rotZ: 0,
  roughness: 0.05,
  spin: 1,
  thickness: 0.4,
  transmission: 1,
  wireColor: "#1e3dff",
  wireframe: "off",
  wireStyle: "mesh",
  wireWidth: 10,
  zoom: 0.85,
};

/** Starting points: the material, the rest left as it is. */
export const SVG3D_LOOKS: { name: string; settings: Partial<Svg3dSettings> }[] =
  [
    {
      name: "Glass",
      settings: {
        clearcoat: 0.5,
        color: "#ffffff",
        dispersion: 3,
        iridescence: 0.4,
        metalness: 0,
        roughness: 0.05,
        transmission: 1,
        wireframe: "off",
      },
    },
    {
      name: "Chrome",
      settings: {
        clearcoat: 0,
        color: "#e8e8ea",
        dispersion: 0,
        iridescence: 0,
        metalness: 1,
        roughness: 0.08,
        transmission: 0,
        wireframe: "off",
      },
    },
    {
      name: "Gold",
      settings: {
        clearcoat: 0.2,
        color: "#e2b65c",
        dispersion: 0,
        iridescence: 0,
        metalness: 1,
        roughness: 0.22,
        transmission: 0,
        wireframe: "off",
      },
    },
    {
      name: "Clay",
      settings: {
        clearcoat: 0,
        color: "#d9d4c7",
        dispersion: 0,
        iridescence: 0,
        metalness: 0,
        roughness: 0.85,
        transmission: 0,
        wireframe: "off",
      },
    },
    {
      name: "Gloss",
      settings: {
        clearcoat: 1,
        color: "#1e3dff",
        dispersion: 0,
        iridescence: 0,
        metalness: 0,
        roughness: 0.3,
        transmission: 0,
        wireframe: "off",
      },
    },
    {
      name: "Oil slick",
      settings: {
        clearcoat: 0.6,
        color: "#20232a",
        dispersion: 0,
        iridescence: 1,
        metalness: 0.9,
        roughness: 0.15,
        transmission: 0,
        wireframe: "off",
      },
    },
    {
      name: "Wireframe",
      settings: {
        wireColor: "#1e3dff",
        wireframe: "wire",
        wireStyle: "mesh",
        wireWidth: 10,
      },
    },
    {
      name: "Wire on clay",
      settings: {
        clearcoat: 0,
        color: "#d9d4c7",
        dispersion: 0,
        iridescence: 0,
        metalness: 0,
        roughness: 0.85,
        transmission: 0,
        wireColor: "#1b1b1f",
        wireframe: "both",
        wireStyle: "mesh",
        wireWidth: 10,
      },
    },
  ];

const HEX = /^#[\da-f]{6}$/i;
const HTTPS = /^https:\/\//;
const SHADER_ID = /^[\w-]{1,40}$/;

/**
 * Settings read back off a recipe. Anything missing or the wrong type takes
 * the default, so a picture made before a setting existed still opens.
 */
const parseRaw = (raw: unknown): Record<string, unknown> => {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
  }
  return parsed && typeof parsed === "object"
    ? (parsed as Record<string, unknown>)
    : {};
};

const settingValue = (
  key: string,
  fallback: unknown,
  value: unknown
): unknown => {
  if (typeof fallback === "number" && typeof value === "number") {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof fallback === "boolean" && typeof value === "boolean") {
    return value;
  }
  return stringSettingValue(key, fallback, value);
};

/** The settings that take one of a few words, each with what it falls back to. */
const CHOICES: Record<string, { allowed: string[]; fallback: string }> = {
  background: {
    allowed: ["color", "picture", "shader", "transparent"],
    fallback: "color",
  },
  wireframe: { allowed: ["off", "wire", "both"], fallback: "off" },
  wireStyle: { allowed: ["mesh", "edges"], fallback: "mesh" },
};

/** The settings that take an address or an id, each its own pattern. */
const PATTERNS: Record<string, RegExp> = {
  bgImage: HTTPS,
  bgShader: SHADER_ID,
};

const stringSettingValue = (
  key: string,
  fallback: unknown,
  value: unknown
): unknown => {
  const choice = CHOICES[key];
  if (choice) {
    return typeof value === "string" && choice.allowed.includes(value)
      ? value
      : choice.fallback;
  }
  const pattern = PATTERNS[key];
  if (pattern) {
    return typeof value === "string" && pattern.test(value) ? value : "";
  }
  if (typeof value === "string" && HEX.test(value)) {
    return value;
  }
  return fallback;
};

export const settingsFrom = (raw: unknown): Svg3dSettings => {
  const given = parseRaw(raw);
  const out: Record<string, unknown> = { ...SVG3D_DEFAULTS };
  for (const [key, fallback] of Object.entries(SVG3D_DEFAULTS)) {
    out[key] = settingValue(key, fallback, given[key]);
  }
  return out as unknown as Svg3dSettings;
};
