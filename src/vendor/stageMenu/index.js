// The Stage Menu, taken apart (README.md): one import for the app and for the published page.
// Plain JavaScript kept as it was written; lint skips src/vendor.
import { STAGE_MENU_CONTROLS } from "./controls.js";
import StageMenu from "./StageMenu.js";

// The page runtime (framerRuntime.ts) reads these, as it would a Framer module's.
StageMenu.propertyControls = STAGE_MENU_CONTROLS;

export { STAGE_MENU_CONTROLS, StageMenu };
export default StageMenu;
