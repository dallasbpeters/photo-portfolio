import type { BrandComponent } from "../src/boards/components/model.js";
import { cleanProps } from "./canvasComponentProps.js";
import { cleanMotion } from "./componentMotion.js";
import { bounded } from "./conceptValues.js";
import { cleanFramerComponent } from "./framerComponent.js";
import { cleanKitShader } from "./kitShaders.js";
import type {
  ReviewConceptElement,
  ReviewConceptElementKind,
} from "./reviewConcept.js";

const KINDS = new Set(["text", "note", "reference", "photo", "drawing"]);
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
    raw.height > 100_000 ||
    !Array.isArray(raw.layers) ||
    raw.layers.length === 0 ||
    raw.layers.length > 120 ||
    !plainJson(raw.layers) ||
    JSON.stringify(raw.layers).length > 400_000
  ) {
    return null;
  }
  if (
    !raw.layers.every(
      (layer) =>
        layer &&
        typeof layer === "object" &&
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
  const motion = cleanMotion(raw.placement?.motion);
  return {
    height: raw.height,
    id: raw.id,
    kitId: typeof raw.kitId === "string" ? raw.kitId.slice(0, 64) : "",
    layers: raw.layers,
    name: raw.name,
    // Only its states: where it sat in its frame means nothing on a page.
    placement: motion ? { motion } : {},
    props: cleanProps(raw.props),
    updatedAt: "",
    width: raw.width,
  };
};

const MAX_VALUES = 48;

/**
 * The inspector values a page set on its copy of a component, by field id
 * (canvasComponentFields.ts): kept apart so they outlast an edit to the
 * component, which the copy otherwise follows (liveComponents.ts).
 */
const cleanCanvasValues = (
  value: unknown
): Record<string, string> | undefined => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return;
  }
  const entries = Object.entries(value)
    .filter(
      (entry): entry is [string, string] =>
        entry[0].length <= 160 &&
        typeof entry[1] === "string" &&
        entry[1].length <= 4000
    )
    .slice(0, MAX_VALUES);
  return Object.fromEntries(entries);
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
  const canvasValues = canvasComponent
    ? cleanCanvasValues(raw.canvasValues)
    : undefined;
  return {
    ...(canvasValues ? { canvasValues } : {}),
    ...(shader ? { shader } : {}),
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
