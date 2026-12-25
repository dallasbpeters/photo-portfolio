import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { BoardItem } from "../../types";
import { frameTitleOf } from "./frameTitle";
import { SvgEditor } from "./SvgEditor";
import { onOpenSvgEditor, type SvgEditorRequest } from "./svgEditorEvents";

/**
 * Where the SVG editor lives: once, beside the canvas, not inside it, and
 * rendered at the top of the page. It opens full screen over the board.
 */
export function SvgEditorHost({ items }: { items: readonly BoardItem[] }) {
  const [open, setOpen] = useState<
    (SvgEditorRequest & { rect?: DOMRect }) | null
  >(null);

  useEffect(
    () =>
      onOpenSvgEditor((request) =>
        setOpen({ ...request, rect: request.anchor?.getBoundingClientRect() })
      ),
    []
  );

  if (!open) {
    return null;
  }
  // At the top of the page, not in the board's own layers, so nothing of
  // the board (its name, its panels, its wires) can sit over the editor.
  return createPortal(
    <SvgEditor
      defaultTitle={frameTitleOf(open.itemId, items)}
      itemId={open.itemId}
      key={open.itemId}
      onClose={() => setOpen(null)}
      rect={open.rect}
      url={open.url}
    />,
    document.body
  );
}
