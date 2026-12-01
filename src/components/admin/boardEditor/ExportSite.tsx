import Download01Icon from "@hugeicons-pro/core-stroke-standard/Download01Icon";
import type { CSSProperties } from "react";
import { useState } from "react";
import { toast } from "sonner";
import { slugify } from "../../../../config/pageRoute.js";
import { paletteProperties } from "../../../../config/paletteBinding.js";
import { useActiveBrand } from "../../../boards/brand/ActiveBrand";
import { downloadNamed } from "../../../boards/io/downloadImage";
import { siteCmsApi } from "../../../services/siteCmsService";
import { renderSite, sitePagesOf, siteZip } from "../../../sites/exportSite";
import type { Board, BoardItem } from "../../../types";
import { HeaderIcon } from "./HeaderIcon";

/**
 * Downloads the board's website: every page frame marked as a site page,
 * as static HTML files in a zip. Shown only once a frame is a site page.
 */
export function ExportSite({
  board,
  items,
}: {
  board: Board | null;
  items: BoardItem[];
}) {
  const brand = useActiveBrand();
  const [busy, setBusy] = useState(false);
  const pages = sitePagesOf(items);
  if (!board || pages.length === 0) {
    return null;
  }
  const paletteOf = (kitId: string | null) =>
    paletteProperties(
      brand?.kits.find((kit) => kit.id === kitId)?.resolvedDoc.palette
    ) as CSSProperties;
  const run = async () => {
    setBusy(true);
    try {
      // Only a site whose pages read the CMS asks for its content.
      const content = pages.some((page) => page.cms)
        ? await siteCmsApi.load(board.id)
        : undefined;
      const rendered = await renderSite(pages, {
        content,
        paletteOf,
        siteName: board.title,
        style: { kind: "files" },
      });
      downloadNamed(
        siteZip(rendered),
        `${slugify(board.title) || "site"}-site.zip`
      );
      toast.success(
        `Exported ${rendered.length} page${rendered.length === 1 ? "" : "s"}`
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Couldn't export the site"
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <HeaderIcon
      disabled={busy}
      icon={Download01Icon}
      label={busy ? "Exporting the site…" : "Export site as HTML"}
      onClick={() => void run()}
    />
  );
}
