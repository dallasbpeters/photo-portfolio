import type { StudioParam, StudioValues } from "../types";
import type { Layout, LayoutKit } from "./layoutTool";
import { photoArea } from "./photoArea";
import { raw, shifted } from "./tape";

/**
 * Photos picked for a layout that has no place for them (a numbered list, a
 * quote card). By default they get a panel of their own, beside the words:
 * along the top of a post, down the right of a banner. The layout then sets
 * itself in the room that is left, so every layout takes photos. The panel
 * is as big as the Layout section's photo size says, and with more than one
 * photo it is a grid (photoArea.ts).
 *
 * "Behind the words" fills the whole post with them instead, under a wash
 * of the ground's color so the words still read.
 */

/** How much of the ground lies over photos behind the words. */
const WASH = 0.72;
/** The panel's share of the post at a photo size of 100%. */
const PANEL = 0.42;
const PANEL_MIN = 0.2;
const PANEL_MAX = 0.72;

/** Whether the layout draws photos itself. */
export const hasPhotoPlace = (layout: Layout | undefined): boolean =>
  layout?.picture === "photo" || Boolean(layout?.usesPicture);

/** The photos the layout has no place for. */
const loosePhotos = (k: LayoutKit, layout: Layout | undefined) => {
  if (!layout || hasPhotoPlace(layout)) {
    return [];
  }
  // A logo layout's own picture is the logo: only the More photos are loose.
  return layout.picture === "logo"
    ? k.photos.filter((p) => p.slot > 0)
    : k.photos;
};

export const photoPlaceParam = (
  find: (v: StudioValues) => Layout | undefined
): StudioParam => ({
  default: "",
  key: "photoPlace",
  label: "Photos on a layout with no photo place",
  options: [
    { label: "Beside the words", value: "" },
    { label: "Behind the words", value: "behind" },
  ],
  section: "layout",
  type: "select",
  when: (v) => !hasPhotoPlace(find(v)),
});

const share = (k: LayoutKit) =>
  Math.min(PANEL_MAX, Math.max(PANEL_MIN, PANEL * k.picShare));

/**
 * The layout, with any photos it has no place for: in a panel beside it, or
 * behind it. `kitFor` measures the layout again for the room left.
 */
export const withLoosePhotos = (
  k: LayoutKit,
  layout: Layout | undefined,
  kitFor: (w: number, h: number) => LayoutKit,
  draw: (kit: LayoutKit) => string
): string => {
  const loose = loosePhotos(k, layout);
  if (loose.length === 0) {
    return draw(k);
  }
  const { W, H } = k;
  const all = { h: H, w: W, x: 0, y: 0 };
  if (k.v.photoPlace === "behind") {
    return (
      photoArea(k, all, k.c.ground, "rect", 0, "cover", loose) +
      raw(
        `<rect width="${W}" height="${H}" fill="${k.c.ground.slice(0, 7)}" fill-opacity="${WASH}"/>`
      ) +
      draw(k)
    );
  }
  if (k.wide) {
    const pw = W * share(k);
    return (
      photoArea(
        k,
        { h: H, w: pw, x: W - pw, y: 0 },
        k.c.muted,
        "rect",
        0,
        "cover",
        loose
      ) + draw(kitFor(W - pw, H))
    );
  }
  const ph = H * share(k);
  return (
    photoArea(
      k,
      { h: ph, w: W, x: 0, y: 0 },
      k.c.muted,
      "rect",
      0,
      "cover",
      loose
    ) + shifted(0, ph, () => draw(kitFor(W, H - ph)))
  );
};
