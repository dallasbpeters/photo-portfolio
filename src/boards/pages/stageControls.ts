import {
  type FramerControl,
  plainControls,
} from "../../../config/framerComponent.js";
import {
  STAGE_CARD_FIELDS,
  STAGE_SLOT_FIELDS,
} from "../../../config/stageHeader.js";
import { STAGE_MENU_CONTROLS } from "../../vendor/stageMenu/controls.js";

/**
 * The Stage header's fields, read from the menu's own settings list (no
 * running copy needed): every Stage Menu setting, each link's card, and the
 * opening card first, then the menu's four slots.
 */
export const stageControls = (): Record<string, FramerControl> => {
  const plain = plainControls(STAGE_MENU_CONTROLS);
  const cards = plainControls(STAGE_CARD_FIELDS);
  const links = (plain.links as FramerControl | undefined)?.control;
  if (links?.controls) {
    links.controls = { ...links.controls, ...cards };
  }
  return {
    frontCard: { controls: cards, title: "Opening card", type: "object" },
    ...plainControls(STAGE_SLOT_FIELDS),
    ...plain,
  };
};
