/**
 * The moodboard canvas, shared by the browser and the API.
 *
 * Item positions are stored in *canvas units* against this fixed space rather
 * than in pixels. The viewport scales to fit whatever screen is looking at it,
 * so a board arranged on a laptop is the same arrangement on a phone instead of
 * reflowing into a different picture.
 *
 * Both sides must agree on these numbers — the API clamps incoming geometry to
 * them and the canvas renders against them — so they live here rather than
 * being written down twice.
 *
 * Like config/sites.ts, this module stays dependency-free and free of browser
 * and Node globals so every layer can import it.
 */

/**
 * Roomy, because a graph grows sideways in a way a moodboard never did.
 *
 * A node is 380 units wide, so the original 4000 held about ten across before
 * the API's clamp started pulling them back inside — which showed up as nodes
 * quietly moving on the next load rather than as any error. This holds about
 * thirty across and as many rows.
 */
export const CANVAS_WIDTH = 12_000;
export const CANVAS_HEIGHT = 9000;

/**
 * How far from the origin an item may be stored, either way, and how big.
 *
 * Deliberately far past the canvas above. Saves used to clamp every item into
 * 12,000 × 9,000, and print frames (a 24×36 poster is 3600 × 5400 units)
 * outgrow that in a row of four: everything past the right edge was saved at
 * x = 12,000 and everything above the top at y = 0, so a reload flattened a
 * whole board. The board draws items wherever they are, so the bound is only
 * there to refuse nonsense, not to keep things on a sheet.
 */
export const MAX_COORD = 1_000_000;
export const MAX_ITEM_SIDE = 100_000;

/**
 * How much of that canvas an empty board opens on.
 *
 * Fitting the whole space would open a new board at nine percent zoom, where a
 * dropped note is a speck. The canvas is a place to spread out into, not the
 * thing you have to look at all of, so a new board starts on a screenful in the
 * middle and pans out from there.
 */
export const START_VIEW_WIDTH = 4000;
export const START_VIEW_HEIGHT = 3000;

/** Small enough to sit alongside others, large enough to still grab. */
export const MIN_ITEM_SIZE = 40;

/**
 * How small a drawn mark may be dragged on the board: a letter from an
 * ungrouped vector shape, a thin rule. MIN_ITEM_SIZE made a 20-unit letter
 * jump to 40 the moment it was touched.
 */
export const MIN_DRAWING_SIZE = 4;

/**
 * The smallest side a save keeps.
 *
 * Not MIN_ITEM_SIZE: that's how small a drag on the board may make something,
 * and the frame editor draws far finer layers (a 12-unit rule, a 20-unit bar
 * along a banner's foot). Saves once raised those to 40, which grew a bar
 * downwards on every reload until its centre left the frame: it then fell out
 * of the design, unclipped, and hung below it. This only refuses nonsense.
 */
export const MIN_STORED_SIDE = 1;

/** Zoom bounds. Below the floor items are unreadable; above it, unusable. */
export const MIN_SCALE = 0.05;
export const MAX_SCALE = 3;

/**
 * Items per board. A slide deck is the biggest board there is: a template's
 * slide is about twenty layers, so this holds some thirty slides.
 */
export const MAX_BOARD_ITEMS = 600;

/**
 * Connections per board.
 *
 * Most items carry one wire at most, a few fan out to several. Guards a
 * runaway client the way MAX_BOARD_ITEMS does — a board past this is already unreadable.
 */
export const MAX_WIRES = 600;

/**
 * Port handle radius, in screen pixels.
 *
 * Screen rather than canvas units, like SNAP_PX: a handle must stay the same
 * size to the hand at every zoom, or it becomes untappable zoomed out and
 * absurd zoomed in. The canvas divides by the current scale to hold it there.
 */
export const PORT_RADIUS_PX = 7;

/** The minimum on-screen hit target around a port, so a wire can land on one
 * without pixel-perfect aim — far larger than the visible dot. */
export const PORT_HIT_PX = 36;

/**
 * Wire thickness, and the wider invisible band that catches the pointer.
 *
 * Also screen pixels, and for the same reason the alignment guides are drawn at
 * `1 / scale`: a wire that scaled would be a hairline zoomed out and a ribbon
 * zoomed in. The hit band is deliberately far wider than the stroke — a 2px
 * curve is very hard to hit with a pointer and impossible with a thumb.
 */
export const WIRE_STROKE_PX = 2;
export const WIRE_HIT_PX = 14;

/** Radius of the remove button that appears on a hovered wire, in screen pixels. */
export const WIRE_BADGE_PX = 9;

/** Default size for a newly dropped image and note, in canvas units. */
export const DEFAULT_IMAGE_WIDTH = 480;
export const DEFAULT_IMAGE_HEIGHT = 320;
export const DEFAULT_NOTE_WIDTH = 300;
export const DEFAULT_NOTE_HEIGHT = 160;

/** Plain text has no card, so it starts wider and shallower than a note. */
export const DEFAULT_TEXT_WIDTH = 420;
export const DEFAULT_TEXT_HEIGHT = 90;

/**
 * An operation node starts taller than it is wide.
 *
 * It has to hold a prompt field, a result image and a run control at once, and
 * a node that arrives too small to show its own prompt has to be resized before
 * it can be used.
 */
export const DEFAULT_NODE_WIDTH = 380;
export const DEFAULT_NODE_HEIGHT = 460;

/**
 * A frame arrives big enough to drop several things into.
 *
 * One that has to be resized before anything fits inside is a frame you have
 * to think about before you can use it.
 */
/**
 * A shader arrives at a size worth looking at.
 *
 * Wider than tall because most of the library is backdrops and gradients,
 * which read as bands rather than as squares.
 */
export const DEFAULT_SHADER_WIDTH = 640;
export const DEFAULT_SHADER_HEIGHT = 400;

export const DEFAULT_FRAME_WIDTH = 1200;
export const DEFAULT_FRAME_HEIGHT = 900;

/**
 * Text size bounds, in canvas units.
 *
 * Generous at the top end. Print frames are laid out at 300 dpi, so a poster
 * is 5400 to 7200 units across and its display type runs to well over a
 * thousand; the old cap of 400 sent a 1400 headline back to 400 the moment
 * the board saved.
 */
export const MIN_FONT_SIZE = 8;
export const MAX_FONT_SIZE = 5000;

/** Defaults when an item has no explicit size. */
export const DEFAULT_NOTE_FONT_SIZE = 15;
export const DEFAULT_TEXT_FONT_SIZE = 22;

export const clampScale = (scale: number): number =>
  Math.min(Math.max(scale, MIN_SCALE), MAX_SCALE);
