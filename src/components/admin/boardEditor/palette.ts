import type { NodeTypeId } from "../../../../config/nodeTypes.js";
import type { InsertAction } from "../../../boards/panels/InsertPalette";

/** What the insert palette's choices do on the board. */
export interface PaletteHandlers {
  addFrame: () => void;
  addKitNode: (componentId: string) => unknown;
  addNode: (nodeType: NodeTypeId) => void;
  addShader: (name: string) => void;
  addWritable: (writable: "note" | "text") => void;
  /** Images need a source chosen, so the palette hands over to the picker. */
  openPicker: () => void;
  placeRecipe: (recipeId: string) => unknown;
}

/** Carries out one choice from the insert palette. */
export const choosePaletteAction = (
  action: InsertAction,
  handlers: PaletteHandlers
): void => {
  if (action.kind === "recipe") {
    void handlers.placeRecipe(action.recipeId);
  } else if (action.kind === "component") {
    void handlers.addKitNode(action.componentId);
  } else if (action.kind === "writable") {
    handlers.addWritable(action.writable);
  } else if (action.kind === "frame") {
    handlers.addFrame();
  } else if (action.kind === "node") {
    handlers.addNode(action.nodeType);
  } else if (action.kind === "shader") {
    handlers.addShader(action.name);
  } else {
    handlers.openPicker();
  }
};
