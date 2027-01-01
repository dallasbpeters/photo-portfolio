import { rng } from "../rng";
import type { ImageTool } from "../types";
import { numOr } from "./cellField";
import { inkParam, inksOf } from "./coverInks";
import { COVER_TYPES, coverType } from "./coverTypes";

/**
 * Cover Pattern: a flat picture with no subject, for the top of a how-to or a
 * list. Free to make as many as it takes: it is drawn here, from a number, and
 * the same number always gives the same picture. Its kinds are in
 * coverTypes.ts.
 */

const render: ImageTool["render"] = (v, { height, palette, width }) =>
  coverType(v).draw({
    h: height,
    inks: inksOf(v, palette),
    random: rng((Number(v.seed) || 1) * 7919),
    scale: Math.min(300, Math.max(30, numOr(v.scale, 100))) / 100,
    w: width,
  });

export const coverPatternTool: ImageTool = {
  blurb:
    "Flat patterns in the brand's colors, for the top of a how-to or a list: pages, lines, grids, blocks, dots and rays. Shuffle until one looks right. Free, and it goes in as an SVG.",
  // Its own group, so a client's area isn't offered it with the picture tools.
  group: "Covers",
  id: "cover-pattern",
  kind: "image",
  looks: COVER_TYPES.map(({ id, name }) => ({ name, values: { type: id } })),
  name: "Cover Pattern",
  params: [
    {
      default: COVER_TYPES[0]?.id ?? "",
      key: "type",
      label: "Type",
      options: COVER_TYPES.map(({ id, name }) => ({ label: name, value: id })),
      type: "select",
    },
    {
      default: "ground",
      key: "on",
      label: "Ground",
      options: [
        { label: "Dark", value: "ground" },
        { label: "Main color", value: "main" },
        { label: "Second color", value: "second" },
        { label: "Paper", value: "paper" },
      ],
      type: "select",
    },
    {
      default: 100,
      key: "scale",
      label: "Size, %",
      max: 200,
      min: 50,
      step: 10,
      type: "range",
    },
    inkParam("main", "Main"),
    inkParam("second", "Second"),
    inkParam("accent", "Accent"),
    inkParam("paper", "Paper"),
    inkParam("ground", "Dark"),
    { key: "seed", label: "Arrangement", type: "seed" },
  ],
  render,
  // Flat shapes through and through, so it stays vector and prints sharp.
  vector: true,
};
