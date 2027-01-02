/**
 * How each theme draws a picture: a way of drawing of its own, and its own way
 * of looking at the subject. What is in the picture stays what was asked for,
 * so the same few words come out as sixteen different covers.
 *
 * None of them names an object: whatever is named here is drawn every time.
 * Soft runs of color are for Slices and Nested alone.
 */
export interface ThemeLook {
  /** In a word or two, under the theme's name. */
  draws: string;
  /** How many colors it is drawn in, for one that takes only so many. */
  inks?: 1 | 2;
  look: string;
}

export const THEME_LOOKS = {
  almanac: {
    draws: "Engraving",
    inks: 1,
    look: "A wood engraving, as in an old encyclopedia. Light and dark are made only of fine parallel cut lines and cross-hatching in one ink, swelling and thinning around each form, on one flat color. No flat fills, no gray, no outline drawn round anything. Seen straight on, still and formal. People are of today, in plain modern clothes.",
  },
  blocks: {
    draws: "Little cubes",
    look: "A model built entirely of small equal cubes, like a sculpture made of toy bricks, seen from above at an isometric angle. Every cube shows a light top and two darker sides in flat color with a thin dark edge. The subject is chunky and stepped, with no curve or fine line anywhere, and still easy to recognize.",
  },
  crossing: {
    draws: "Poster print",
    inks: 2,
    look: "A two-color silkscreen poster. The subject is a huge, cropped, hard-edged shape: solid areas of light and of shadow and nothing between them, like a stencil cut from a photo in harsh side light. The two inks sit slightly out of line with each other. Very close, running off at least two edges.",
  },
  headliner: {
    draws: "Cut paper",
    look: "A cut-out collage. The subject is made of ten or so large pieces of solid colored card, cut by hand with straight, slightly uneven scissor edges and laid one over another. Each piece is one flat color. Faces and details are left to a few simple shapes. No outline, shading or texture. Bold, simple and a little playful.",
  },
  "line-study": {
    draws: "Fine line",
    inks: 1,
    look: "A fine pen drawing in one even hairline, one color on a plain flat ground. Only contours: no fill, no shading, no hatching. Precise and delicate, with a lot of open space, a few parts drawn in full detail and the rest left to single lines.",
  },
  nested: {
    draws: "Echoes of color",
    look: "The subject is one simple solid silhouette in the middle, and its own outline repeats around it, band after band, each a step larger, out to all four edges. Each band has a smooth run of color from light at the top to deep at the foot. No detail inside the silhouette. Still and hypnotic.",
  },
  "one-line": {
    draws: "One brush line",
    inks: 1,
    look: "One thick brush line that never lifts: a single stroke of even width that starts at one side, loops and crosses itself to make the subject, and runs off at the other. Nothing is closed off or drawn twice, and much is left out. One color on a plain flat ground, with no second line, fill, shading or detail. Loose, warm and quick.",
  },
  panel: {
    draws: "Studio photo",
    look: "A studio photograph. One hard light from the side, deep clean shadows, and behind the subject a seamless wall of one solid brand color. Close: the subject fills most of the frame and is cropped by it. True skin and materials, very sharp, with a calm, direct presence.",
  },
  plain: {
    draws: "Natural photo",
    look: "A documentary photograph in soft window light, taken from a few steps back in a real, uncluttered room. The subject is caught in the middle of something, not posed, and sits to one side with quiet empty space on the other. Natural skin and materials, fine film grain, muted color.",
  },
  planes: {
    draws: "See-through layers",
    look: "Built from large overlapping sheets of see-through color, like layers of tinted film. Each sheet is one flat color with a clean edge, and where two cross a third, deeper color appears. The subject comes out of the overlaps alone. No outline, line or texture. Light, airy and abstract, in profile or from the side.",
  },
  report: {
    draws: "Technical drawing",
    look: "An exact architect's drawing seen from high above at one fixed angle with no perspective. Thin even dark lines, pale flat tints, and one part in a strong color. The subject is small and whole, with every part drawn to scale, and people are shown from head to foot, standing. Plenty of empty ground around it. Calm and precise.",
  },
  slices: {
    draws: "Ribbed glass",
    look: "The subject seen through a sheet of upright ribbed glass: cut into about a dozen tall, equal strips, each showing a slightly shifted piece of it. Inside every strip the colors run smoothly into one another. Large soft shapes and glowing color, with no line or small detail, and the subject still readable as a whole.",
  },
  steps: {
    draws: "Simple geometry",
    look: "An early modernist poster. The subject is put together from a handful of plain rectangles, right triangles and quarter rounds on a strict square grid, each one solid color. Shapes meet edge to edge with no gap, outline or shading. Large, flat and balanced, seen exactly from the side.",
  },
  studies: {
    draws: "Stencil",
    inks: 1,
    look: "A cut stencil in one solid color on a plain ground. The subject is a single bold silhouette, and everything inside it is told by narrow, sharp gaps where the ground shows through. One color only, with no second tone, outline or texture. Strong enough to read from across a street.",
  },
  window: {
    draws: "Mosaic",
    look: "A mosaic of small square tiles on a strict, even grid, about sixty tiles across. Every tile is one solid color, and the subject appears only through the change of color from tile to tile. Hard square steps along every edge, with no smooth curve, outline or tile cut in part. Seen close and straight on.",
  },
  woven: {
    draws: "Swelling lines",
    inks: 1,
    look: "Made only of even, level lines from edge to edge in one color on a flat ground. The lines never break or cross: they swell where the subject is dark and thin to a hair where it is light, so it seems to rise out of them. No outline or fill. Very close, filling the whole frame.",
  },
} as const satisfies Record<string, ThemeLook>;
