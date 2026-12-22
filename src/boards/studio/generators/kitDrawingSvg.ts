import type { KitDrawing } from "../../../../config/kitDrawings.js";
import { brandDrawingsTool } from "./brandDrawings";

/**
 * A drawing saved in a brand kit, drawn from its recipe at the size it was
 * made: the same SVG the Studio made, wherever the kit shows it.
 */
export const kitDrawingSvg = (drawing: KitDrawing): string =>
  brandDrawingsTool.render(
    { ...drawing.values, drawing: drawing.drawing },
    {
      height: drawing.size.h,
      image: null,
      palette: [],
      width: drawing.size.w,
    }
  );
