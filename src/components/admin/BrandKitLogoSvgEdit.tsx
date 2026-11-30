import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { LogoEntry } from "../../../config/brandKit.js";
import { onSvgEdit } from "../../boards/io/svgEditEvents";
import { SvgEditor } from "../../boards/svgEditor/SvgEditor";
import { portfolioService } from "../../services/portfolioService";

/**
 * A kit logo opened in the SVG editor, from the kit itself.
 *
 * Saving uploads the drawing as a new file and puts it in the same row of
 * the kit, in the same place, with the same label. So every place that reads
 * the kit's logo (the guide, proofs, the docs, the Pretext app and the
 * animated viaskai logo) picks up the edit, instead of a second logo called
 * "edit" being added beside the first.
 */
export function LogoSvgEdit({
  logo,
  onClose,
  onSaved,
}: {
  logo: LogoEntry;
  onClose: () => void;
  /** The uploaded drawing's url, for the row that was edited. */
  onSaved: (url: string) => void;
}) {
  // One id per open editor, so this listener answers only for its own save.
  const itemId = useRef(`kit-logo-${crypto.randomUUID()}`).current;
  const saved = useRef(onSaved);
  saved.current = onSaved;

  useEffect(
    () =>
      onSvgEdit(
        async (_id, svg) => {
          const name = logo.label.trim() || "logo";
          const { url } = await portfolioService.uploadImageFile(
            new File([svg], `${name}.svg`, { type: "image/svg+xml" }),
            undefined,
            "brand-kits/logos"
          );
          saved.current(url);
        },
        (id) => id === itemId
      ),
    [itemId, logo.label]
  );

  return createPortal(
    <SvgEditor
      defaultTitle={logo.label}
      itemId={itemId}
      onClose={onClose}
      url={logo.url}
    />,
    document.body
  );
}
