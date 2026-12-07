import Download01Icon from "@hugeicons-pro/core-stroke-standard/Download01Icon";
import Rocket01Icon from "@hugeicons-pro/core-stroke-standard/Rocket01Icon";
import type { CSSProperties } from "react";
import { useState } from "react";
import { toast } from "sonner";
import { hasCmsLinks } from "../../../../config/cmsLinks.js";
import { kitTextFontRef } from "../../../../config/conceptDefaults.js";
import { slugify } from "../../../../config/pageRoute.js";
import { paletteProperties } from "../../../../config/paletteBinding.js";
import { useActiveBrand } from "../../../boards/brand/ActiveBrand";
import { downloadNamed } from "../../../boards/io/downloadImage";
import {
  apiBase,
  jsonHeaders,
  readPageError,
} from "../../../services/portfolioService";
import { siteCmsApi } from "../../../services/siteCmsService";
import {
  type RenderedPage,
  renderSite,
  sitePagesOf,
  siteZip,
} from "../../../sites/exportSite";
import type { Board, BoardItem } from "../../../types";
import { HeaderIcon } from "./HeaderIcon";

/**
 * The board's website, out of the board: downloaded as static HTML files in
 * a zip, or deployed to Vercel in one click (api/_lib/siteDeploy.ts). Both
 * draw the same pages the same way. Shown only once a frame is a site page.
 */

const deploy = async (
  boardId: string,
  pages: RenderedPage[]
): Promise<{ url: string }> => {
  const res = await fetch(`${apiBase()}/api/boards/${boardId}?part=deploy`, {
    body: JSON.stringify({
      files: pages.map((page) => ({ html: page.html, path: page.path })),
    }),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, "Couldn't deploy the site"));
  }
  return (await res.json()) as { url: string };
};

export function ExportSite({
  board,
  items,
}: {
  board: Board | null;
  items: BoardItem[];
}) {
  const brand = useActiveBrand();
  const [busy, setBusy] = useState<"export" | "deploy" | null>(null);
  const pages = sitePagesOf(items);
  if (!board || pages.length === 0) {
    return null;
  }
  const paletteOf = (kitId: string | null) =>
    paletteProperties(
      brand?.kits.find((kit) => kit.id === kitId)?.resolvedDoc.palette
    ) as CSSProperties;
  const render = async () => {
    // Only a site whose pages read the CMS asks for its content.
    const content = pages.some((page) => page.cms || hasCmsLinks(page))
      ? await siteCmsApi.load(board.id)
      : undefined;
    return await renderSite(pages, {
      content,
      paletteOf,
      siteName: board.title,
      style: { kind: "files" },
      stylesOf: (kitId) =>
        brand?.kits.find((kit) => kit.id === kitId)?.resolvedDoc
          .componentStyles ?? [],
      textFontOf: (kitId) =>
        kitTextFontRef(
          brand?.kits.find((kit) => kit.id === kitId)?.resolvedDoc
        ),
    });
  };
  const exportZip = async () => {
    setBusy("export");
    try {
      const rendered = await render();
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
      setBusy(null);
    }
  };
  const deployVercel = async () => {
    setBusy("deploy");
    const id = toast.loading("Drawing the pages…");
    try {
      const rendered = await render();
      toast.loading("Deploying to Vercel…", { id });
      const { url } = await deploy(board.id, rendered);
      toast.success("Deployed to Vercel", {
        action: { label: "Open", onClick: () => window.open(url, "_blank") },
        description: `${url} (live in a minute)`,
        duration: 30_000,
        id,
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Couldn't deploy the site",
        { id }
      );
    } finally {
      setBusy(null);
    }
  };
  return (
    <>
      <HeaderIcon
        disabled={busy !== null}
        icon={Download01Icon}
        label={
          busy === "export" ? "Exporting the site…" : "Export site as HTML"
        }
        onClick={() => void exportZip()}
      />
      <HeaderIcon
        disabled={busy !== null}
        icon={Rocket01Icon}
        label={busy === "deploy" ? "Deploying…" : "Deploy site to Vercel"}
        onClick={() => void deployVercel()}
      />
    </>
  );
}
