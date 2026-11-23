import { useEffect, useState } from "react";
import { SvgEditor } from "./SvgEditor";
import { onOpenSvgEditor, type SvgEditorRequest } from "./svgEditorEvents";

/**
 * Where the SVG editor lives: once, beside the canvas, not inside it. Inside
 * the canvas's transformed layer it would pan and zoom with the board while
 * its own pointer maths assumed it did not. It opens over the item's place
 * on screen, measured when it opens, so it reads as editing in place.
 */
export function SvgEditorHost() {
  const [open, setOpen] = useState<
    (SvgEditorRequest & { rect: DOMRect }) | null
  >(null);

  useEffect(
    () =>
      onOpenSvgEditor((request) =>
        setOpen({ ...request, rect: request.anchor.getBoundingClientRect() })
      ),
    []
  );

  if (!open) {
    return null;
  }
  return (
    <SvgEditor
      itemId={open.itemId}
      key={open.itemId}
      onClose={() => setOpen(null)}
      rect={open.rect}
      url={open.url}
    />
  );
}
