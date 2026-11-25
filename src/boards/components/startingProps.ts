import type { ComponentLayer, ComponentProp, Draft } from "./model";

/**
 * What a new component is called inside and what it starts able to change:
 * each text layer's words and each picture, so every copy can say and show
 * something different from the moment it's made.
 */

const SPACES = /\s+/;

/** A short label for a component layer: its first words, or its shape. */
export const layerLabel = (
  layer: Pick<ComponentLayer, "body" | "config" | "kind">
) => {
  if (layer.body?.trim()) {
    const words = layer.body.trim().split(SPACES).slice(0, 3).join(" ");
    return words.length > 24 ? `${words.slice(0, 24)}…` : words;
  }
  const tool = layer.config?.tool;
  if (layer.kind === "drawing") {
    return tool === "ellipse" ? "Ellipse" : "Shape";
  }
  return "Picture";
};

/**
 * The properties a new component starts with: each text layer's words, so
 * every copy can say something different from the moment it's made.
 */
export const startingProps = (draft: Draft): ComponentProp[] => [
  ...draft.layers
    .filter((l) => (l.kind === "text" || l.kind === "note") && l.body !== null)
    .map((l, k) => ({
      field: "body" as const,
      id: `text${k + 1}`,
      lid: l.lid,
      name: layerLabel(l),
      overridable: true,
      type: "text" as const,
    })),
  ...draft.layers
    .filter((l) => PICTURED.has(l.kind) && l.imageUrl)
    .map((l, k) => ({
      field: "image" as const,
      id: `image${k + 1}`,
      lid: l.lid,
      name: k > 0 ? `Picture ${k + 1}` : "Picture",
      overridable: true,
      type: "image" as const,
    })),
];

const PICTURED = new Set(["photo", "reference"]);
