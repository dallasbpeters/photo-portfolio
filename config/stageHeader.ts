import type { FramerComponent, FramerValue } from "./framerComponent.js";

/**
 * The Stage header section type: the site's logo and Menu button, and the
 * menu they open (side panel, links, footer links, the page shrinking and
 * tilting away, the sheet stack, motion). It runs the app's own copy of the
 * Stage Menu (public/modules/stage-menu/StageMenu.js), with every setting
 * kept on the section and edited as a field.
 */

/** Where the app hosts the Stage Menu module. */
export const STAGE_MODULE_PATH = "/modules/stage-menu/StageMenu.js";

/** One Stage header per page. */
export const STAGE_PLACEMENT = "stage";

/** The header's height on the canvas, where only the bar is drawn. */
export const STAGE_BAR_HEIGHT = 96;

/** The section's settings as the component the page runs. */
export const stageComponentOf = (
  props: Record<string, FramerValue>,
  origin: string
): FramerComponent => ({
  name: "Stage header",
  props,
  scope: "page",
  url: `${origin}${STAGE_MODULE_PATH}`,
});
