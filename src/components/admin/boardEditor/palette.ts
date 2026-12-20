import type { NodeTypeId } from "../../../../config/nodeTypes.js";
import {
  type BrandComponent,
  newInstance,
} from "../../../boards/components/model";
import type { InsertAction } from "../../../boards/panels/InsertPalette";
import type { BoardItem } from "../../../types";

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

type DropPoint = (
  list: BoardItem[],
  width: number,
  height: number
) => { x: number; y: number };

/** A new instance of a brand component, placed where the board drops things. */
export const placeComponent = (
  component: BrandComponent,
  items: BoardItem[],
  dropPoint: DropPoint
): BoardItem =>
  newInstance(
    component,
    dropPoint(items, component.width, component.height),
    items
  );
