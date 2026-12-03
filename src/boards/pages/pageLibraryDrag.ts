import type { DragEvent } from "react";
import type { GridCell } from "../../../config/pageFrameGrid.js";

export const GRID_LAYER_TYPE = "application/x-page-grid-layer";
const COMPONENT_TYPE = "application/x-page-library-component";

export interface LibraryPlacement {
  cell?: GridCell;
  x: number;
  y: number;
}

export function libraryDrag(value: string) {
  return {
    draggable: true,
    onDragStart: (event: DragEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      event.dataTransfer.effectAllowed = "copy";
      event.dataTransfer.setData(COMPONENT_TYPE, value);
    },
  };
}

// Computed grid tracks are in unscaled CSS pixels, including implicit rows.
function trackAt(tracks: string, gap: number, offset: number) {
  const sizes = tracks.split(" ").map(Number.parseFloat);
  let end = 0;
  for (const [index, size] of sizes.entries()) {
    end += size;
    if (offset <= end + gap / 2) {
      return index + 1;
    }
    end += gap;
  }
  return sizes.length;
}

export function libraryDrop(
  grid: boolean,
  insert: (value: string, placement: LibraryPlacement) => void,
  move?: (id: string, cell: GridCell) => void
) {
  return {
    onDragOver: (event: DragEvent) => {
      const moving = grid && event.dataTransfer.types.includes(GRID_LAYER_TYPE);
      if (
        (moving || event.dataTransfer.types.includes(COMPONENT_TYPE)) &&
        event.target instanceof Element &&
        event.target.closest(".page-design__sheet")
      ) {
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = moving ? "move" : "copy";
      }
    },
    onDrop: (event: DragEvent) => {
      const value = event.dataTransfer.getData(COMPONENT_TYPE);
      const moved = grid && event.dataTransfer.getData(GRID_LAYER_TYPE);
      if (!(value || moved)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      const sheet =
        event.target instanceof Element &&
        event.target.closest<HTMLElement>(".page-design__sheet");
      if (!sheet) {
        return;
      }
      const rect = sheet.getBoundingClientRect();
      const scale = rect.width / sheet.offsetWidth;
      const x = Math.round((event.clientX - rect.left) / scale);
      const y = Math.round((event.clientY - rect.top) / scale);
      const placement: LibraryPlacement = { x, y };
      if (grid) {
        const style = getComputedStyle(sheet);
        placement.cell = {
          column: trackAt(
            style.gridTemplateColumns,
            Number.parseFloat(style.columnGap),
            x
          ),
          columnSpan: 1,
          row: trackAt(
            style.gridTemplateRows,
            Number.parseFloat(style.rowGap),
            y
          ),
          rowSpan: 1,
        };
      }
      if (moved && placement.cell) {
        move?.(moved, placement.cell);
      } else if (value) {
        insert(value, placement);
      }
    },
  };
}
