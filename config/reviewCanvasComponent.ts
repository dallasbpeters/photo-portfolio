import type { BrandComponent } from "../src/boards/components/model.js";
import { cleanProps } from "./canvasComponentProps.js";
import { cleanMotion } from "./componentMotion.js";
import { bounded } from "./conceptValues.js";
import { cleanFramerComponent } from "./framerComponent.js";
import { cleanKitShader, type KitShader } from "./kitShaders.js";
import type {
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "./reviewConcept.js";
import { cleanSectionFont, type SectionFont } from "./sectionFont.js";

export interface ShaderLayerFields {
  sectionFont?: SectionFont;
  sectionText?: string;
  shader?: KitShader;
}

const KINDS = new Set(["text", "note", "reference", "photo", "drawing"]);
const FIELD_KEY =
  /^[a-zA-Z0-9_-]{1,64}:(body|image|color|align|direction|background|fill|stroke|tint|x|y|height|width|opacity|rotation)$/;
const ID = /^[a-zA-Z0-9_-]{1,64}$/;

const plainJson = (value: unknown, depth = 0): boolean => {
  if (depth > 8) {
    return false;
  }
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (typeof value === "number") {
    return Number.isFinite(value);
  }
  if (Array.isArray(value)) {
    return value.every((item) => plainJson(item, depth + 1));
  }
  return (
    typeof value === "object" &&
    Object.values(value).every((item) => plainJson(item, depth + 1))
  );
};

/** Artwork uses the same shape in the kit and in saved page snapshots. */
export const cleanComponentLayers = (
  raw: unknown
): BrandComponent["layers"] | null => {
  if (
    !(Array.isArray(raw) && raw.length) ||
    raw.length > 120 ||
    !plainJson(raw) ||
    JSON.stringify(raw).length > 400_000
  ) {
    return null;
  }
  const layers = (raw as BrandComponent["layers"]).map((layer) => ({
    ...layer,
    body: layer?.body ?? null,
    config: layer?.config ?? null,
    fontSize: layer?.fontSize ?? null,
    imageUrl: layer?.imageUrl ?? null,
    thumbUrl: layer?.thumbUrl ?? null,
  }));
  if (
    !layers.every(
      (layer) =>
        typeof layer.lid === "string" &&
        ID.test(layer.lid) &&
        KINDS.has(layer.kind) &&
        [layer.x, layer.y, layer.width, layer.height].every(Number.isFinite) &&
        (layer.imageUrl === null || typeof layer.imageUrl === "string") &&
        (layer.thumbUrl === null || typeof layer.thumbUrl === "string") &&
        (layer.body === null || typeof layer.body === "string") &&
        (layer.fontSize === null ||
          (typeof layer.fontSize === "number" &&
            Number.isFinite(layer.fontSize))) &&
        (layer.config === null ||
          (typeof layer.config === "object" && !Array.isArray(layer.config))) &&
        layer.width > 0 &&
        layer.height > 0
    )
  ) {
    return null;
  }
  return layers;
};

/** A bounded, self-contained copy of a canvas component for a review. */
export const cleanReviewCanvasComponent = (
  value: unknown
): BrandComponent | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const raw = value as Partial<BrandComponent>;
  if (
    typeof raw.id !== "string" ||
    !ID.test(raw.id) ||
    typeof raw.name !== "string" ||
    raw.name.length > 120 ||
    typeof raw.width !== "number" ||
    !Number.isFinite(raw.width) ||
    raw.width <= 0 ||
    raw.width > 100_000 ||
    typeof raw.height !== "number" ||
    !Number.isFinite(raw.height) ||
    raw.height <= 0 ||
    raw.height > 100_000
  ) {
    return null;
  }
  const layers = cleanComponentLayers(raw.layers);
  if (!layers) {
    return null;
  }
  const motion = cleanMotion(
    raw.placement?.motion,
    new Set(layers.map((layer) => layer.lid))
  );
  return {
    height: raw.height,
    id: raw.id,
    kitId: typeof raw.kitId === "string" ? raw.kitId.slice(0, 64) : "",
    layers,
    ...(Array.isArray(raw.pageFields)
      ? {
          pageFields: raw.pageFields
            .filter((key) => typeof key === "string" && FIELD_KEY.test(key))
            .slice(0, 1560),
        }
      : {}),
    name: raw.name,
    // Only its states: where it sat in its frame means nothing on a page.
    placement: motion ? { motion } : {},
    props: cleanProps(raw.props),
    updatedAt: "",
    width: raw.width,
  };
};

export const cleanCanvas = (
  raw: Partial<ReviewConceptElement>,
  kind: ReviewConceptElementKind
) => {
  const canvasComponent =
    kind === "canvas" ? cleanReviewCanvasComponent(raw.canvasComponent) : null;
  if (kind !== "canvas" && kind !== "shader" && kind !== "framer") {
    return {};
  }
  const shader = kind === "shader" ? cleanKitShader(raw.shader) : null;
  const framer = kind === "framer" ? cleanFramerComponent(raw.framer) : null;
  const size = raw.canvasSize;
  return {
    ...(shader
      ? {
          shader,
          ...(typeof raw.sectionText === "string" && raw.sectionText
            ? { sectionText: raw.sectionText.slice(0, 12_000) }
            : {}),
          ...(raw.sectionFont
            ? { sectionFont: cleanSectionFont(raw.sectionFont) }
            : {}),
        }
      : {}),
    ...(framer ? { framer } : {}),
    ...(canvasComponent ? { canvasComponent } : {}),
    ...(size && Number.isFinite(size.width) && Number.isFinite(size.height)
      ? {
          canvasSize: {
            height: bounded(size.height, 1, 100_000, 1),
            width: bounded(size.width, 1, 100_000, 1),
          },
        }
      : {}),
  };
};
