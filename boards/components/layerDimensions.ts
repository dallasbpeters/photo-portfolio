import type { ComponentLayer } from "./model";

export const layerDimensions = [
  "x",
  "y",
  "width",
  "height",
  "rotation",
  "opacity",
] as const;
type Dimension = (typeof layerDimensions)[number];
export const dimensionOf = (layer: ComponentLayer, key: Dimension) => {
  if (key === "opacity") {
    return typeof layer.config?.opacity === "number" ? layer.config.opacity : 1;
  }
  return layer[key] ?? 0;
};
export const withDimension = (
  layer: ComponentLayer,
  key: Dimension,
  value: number
): ComponentLayer =>
  key === "opacity"
    ? { ...layer, config: { ...layer.config, opacity: value } }
    : { ...layer, [key]: value };
