import type { Box } from "../../../creative/creativeModel";
import type { ItemFilter } from "../../../filters/filterModel";

/** A run of colors as a picture of the box's own shape, so none is cut off. */
export const fadeUrl = (
  { height, width }: Box,
  stops: readonly string[],
  way: "across" | "down"
): string => {
  const end = way === "down" ? 'x2="0" y2="1"' : 'x2="1" y2="0"';
  const list = stops
    .map(
      (color, i) =>
        `<stop offset="${Math.round((i / Math.max(1, stops.length - 1)) * 1000) / 1000}" stop-color="${color}"/>`
    )
    .join("");
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(width)}" height="${Math.ceil(height)}" preserveAspectRatio="none" viewBox="0 0 1 1"><linearGradient id="f" ${end}>${list}</linearGradient><rect width="1" height="1" fill="url(#f)"/></svg>`
  )}`;
};

/**
 * A photo in one color of the brand's: its darks in one, its lights in
 * another. A filter on the layer (boards/filters), so the photo under it is
 * untouched and the filter comes off in the editor.
 */
export const oneColor = (deep: string, light: string): ItemFilter => ({
  custom: {
    blurb: "A photo in two of the brand's colors",
    controls: [
      {
        default: deep,
        group: "Color",
        key: "deep",
        label: "Darks",
        to: [[0, "colorA"]],
        type: "color",
      },
      {
        default: light,
        group: "Color",
        key: "light",
        label: "Lights",
        to: [[0, "colorB"]],
        type: "color",
      },
    ],
    effects: [{ name: "Duotone" }, { name: "Grayscale" }],
    id: "cover-one-color",
    name: "One color",
  },
  id: "cover-one-color",
  values: {},
});
