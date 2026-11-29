/**
 * Shaders kept in a brand kit: a named shader stack, saved from a board's
 * shader panel and placed on any board from the Brand panel.
 *
 * The stack is the board's own shape (src/boards/shaders/shaderConfig.ts):
 * layers, each a shader by name with the props changed from its defaults,
 * effects holding what they apply to. Kept dependency-free like the rest of
 * the kit document, so it is cleaned here rather than by the board's parser.
 */

export interface KitShaderLayer {
  children?: KitShaderLayer[];
  enabled?: boolean;
  id: string;
  name: string;
  props: Record<string, unknown>;
}

/**
 * A moving 3D piece from the 3D SVG Studio, kept with the kit's shaders: the
 * SVG and the settings it was made with (svg3d/settings.ts), drawn live and
 * turning wherever the kit's shaders are shown. It has no shader stack, so
 * the pickers that place a stack on a board leave it out (isKitModel).
 */
export interface KitModel {
  settings: Record<string, unknown>;
  svg: string;
}

export interface KitShader {
  id: string;
  imageFit?: "contain" | "cover";
  layers: KitShaderLayer[];
  /** Set on a 3D piece; its layers are then the shader played behind it, if any. */
  model?: KitModel;
  name: string;
}

/** A 3D piece, not a shader stack. */
export const isKitModel = (
  shader: KitShader
): shader is KitShader & { model: KitModel } => Boolean(shader.model);

/** The longest SVG a 3D piece may keep: a logo, not a drawing. */
const MAX_MODEL_SVG = 200_000;
const MAX_MODEL_SETTINGS = 4000;

export const MAX_KIT_SHADERS = 24;
const MAX_NAME = 80;
const MAX_DEPTH = 6;
const MAX_LAYERS = 48;
/** A layer's props as JSON: colors, numbers, a picture's address. */
const MAX_PROPS_CHARS = 6000;
const SHADER_NAME = /^[A-Za-z][A-Za-z0-9]{0,59}$/;
const LAYER_ID = /^[\w-]{1,40}$/;

const plainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** One layer, cleaned, or null when it is dropped; `index` is its place among the kept layers. */
const cleanLayer = (
  raw: unknown,
  depth: number,
  budget: { left: number },
  index: number
): KitShaderLayer | null => {
  const o = plainObject(raw) ? raw : {};
  const name = typeof o.name === "string" ? o.name : "";
  if (!SHADER_NAME.test(name)) {
    return null;
  }
  const props = plainObject(o.props) ? o.props : {};
  if (JSON.stringify(props).length > MAX_PROPS_CHARS) {
    return null;
  }
  budget.left -= 1;
  const children = Array.isArray(o.children)
    ? cleanLayers(o.children, depth + 1, budget)
    : undefined;
  return {
    ...(children ? { children } : {}),
    ...(o.enabled === false ? { enabled: false } : {}),
    id:
      typeof o.id === "string" && LAYER_ID.test(o.id)
        ? o.id
        : `l${index}-${depth}`,
    name,
    props,
  };
};

/** A stack's layers, cleaned; `budget` caps the layers across the whole tree. */
const cleanLayers = (
  value: unknown,
  depth: number,
  budget: { left: number }
): KitShaderLayer[] => {
  if (!Array.isArray(value) || depth > MAX_DEPTH) {
    return [];
  }
  const layers: KitShaderLayer[] = [];
  for (const raw of value) {
    if (budget.left <= 0) {
      break;
    }
    const layer = cleanLayer(raw, depth, budget, layers.length);
    if (layer) {
      layers.push(layer);
    }
  }
  return layers;
};

/** A 3D piece's SVG and settings, or null when either won't do. */
const cleanModel = (value: unknown): KitModel | null => {
  if (!plainObject(value)) {
    return null;
  }
  const svg = typeof value.svg === "string" ? value.svg : "";
  const settings = plainObject(value.settings) ? value.settings : null;
  if (
    !(svg.includes("<svg") && svg.length <= MAX_MODEL_SVG && settings) ||
    JSON.stringify(settings).length > MAX_MODEL_SETTINGS
  ) {
    return null;
  }
  return { settings, svg };
};

/** One kit shader, or null when it has no name, id, or layers or 3D piece. */
export const cleanKitShader = (value: unknown): KitShader | null => {
  if (!plainObject(value)) {
    return null;
  }
  const name = typeof value.name === "string" ? value.name.trim() : "";
  const id = typeof value.id === "string" ? value.id.trim() : "";
  const model = cleanModel(value.model);
  // A 3D piece's layers are the shader behind it, and may be none.
  const layers = cleanLayers(value.layers, 0, { left: MAX_LAYERS });
  if (!(name && LAYER_ID.test(id) && (model || layers.length > 0))) {
    return null;
  }
  return {
    id,
    ...(value.imageFit === "cover" || value.imageFit === "contain"
      ? { imageFit: value.imageFit }
      : {}),
    layers,
    ...(model ? { model } : {}),
    name: name.slice(0, MAX_NAME),
  };
};

export const cleanKitShaders = (value: unknown): KitShader[] =>
  (Array.isArray(value) ? value : [])
    .map(cleanKitShader)
    .filter((shader): shader is KitShader => shader !== null)
    .slice(0, MAX_KIT_SHADERS);
