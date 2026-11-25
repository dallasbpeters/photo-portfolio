import type { TextStyle } from "../../../config/textStyle";
import type { ComponentLayer, ComponentProp, PropField } from "./model";

/**
 * The fields of a component's layers that a property can set, and reading
 * and writing them: a layer's words, its picture, or one of its colours.
 */

const bag = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;

const PICTURE = { field: "image", label: "Picture", type: "image" } as const;

/** The fields each kind of layer can expose, with their property type. */
export const FIELDS_OF: Record<
  string,
  { field: PropField; label: string; type: ComponentProp["type"] }[]
> = {
  drawing: [
    { field: "fill", label: "Fill", type: "color" },
    { field: "stroke", label: "Outline", type: "color" },
  ],
  note: [
    { field: "body", label: "Text", type: "text" },
    { field: "color", label: "Text colour", type: "color" },
    { field: "background", label: "Box colour", type: "color" },
  ],
  // The picture itself (any of the brand's, an SVG included), or the
  // picture recoloured to one colour, its shape kept (imageAnchor.tintOf).
  photo: [PICTURE, { field: "tint", label: "Colour", type: "color" }],
  reference: [PICTURE, { field: "tint", label: "Colour", type: "color" }],
  text: [
    { field: "body", label: "Text", type: "text" },
    { field: "color", label: "Text colour", type: "color" },
    { field: "background", label: "Box colour", type: "color" },
  ],
};

type FieldHolder = Pick<
  ComponentLayer,
  "body" | "config" | "imageUrl" | "textStyle" | "thumbUrl"
>;

export const fieldValue = (
  layer: FieldHolder,
  field: PropField
): string | undefined => {
  if (field === "body" || field === "image") {
    return (field === "body" ? layer.body : layer.imageUrl) ?? undefined;
  }
  if (field === "color" || field === "background") {
    const v = layer.textStyle?.[field];
    return typeof v === "string" ? v : undefined;
  }
  const v = bag(layer.config)?.[field];
  return typeof v === "string" ? v : undefined;
};

export const withField = <T extends FieldHolder>(
  layer: T,
  field: PropField,
  value: string
): T => {
  if (field === "body") {
    return { ...layer, body: value };
  }
  if (field === "image") {
    return { ...layer, imageUrl: value, thumbUrl: value };
  }
  if (field === "color" || field === "background") {
    return {
      ...layer,
      textStyle: { ...(layer.textStyle ?? {}), [field]: value } as TextStyle,
    };
  }
  return { ...layer, config: { ...(layer.config ?? {}), [field]: value } };
};
