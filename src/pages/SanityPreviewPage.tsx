import {
  createDataAttribute,
  enableVisualEditing,
} from "@sanity/visual-editing";
import { type CSSProperties, useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import type { PaletteEntry } from "../../config/brandKit.js";
import type { PageDesign } from "../../config/pageDesign.js";
import { paletteProperties } from "../../config/paletteBinding.js";
import type { SanitySource } from "../../config/sanityCms.js";
import type { SitePageDoc } from "../../config/sanityPage.js";
import { applySitePage } from "../../config/sanityPageApply.js";
import { PageDesignView } from "../boards/pages/PageDesignView";
import { apiBase } from "../services/portfolioService";

/**
 * A site page as Sanity Presentation shows it: the page from the builder with
 * the Sanity document's values, drafts included, written in. It redraws as
 * the document changes, and each section and Framer component opens its
 * fields in the Studio when clicked.
 *
 * Opened by Presentation through /api/sanity-preview, which hands it a pass
 * in the address; the pass is kept for the tab, since links inside the page
 * drop it.
 */

interface Loaded {
  doc: SitePageDoc | null;
  page: PageDesign;
  palette: PaletteEntry[];
  source: Pick<SanitySource, "dataset" | "projectId">;
}

const PASS_KEY = "sanity-preview:pass";

const passFromUrl = (): string => {
  const pass = new URLSearchParams(window.location.search).get("pass") ?? "";
  try {
    if (pass) {
      sessionStorage.setItem(PASS_KEY, pass);
      return pass;
    }
    return sessionStorage.getItem(PASS_KEY) ?? "";
  } catch {
    return pass;
  }
};

/** Marks what Presentation can open: each section, each Framer layer. */
const markEditable = (doc: SitePageDoc, page: PageDesign) => {
  const attr = (path: string) =>
    createDataAttribute({ id: doc._id, path, type: doc._type }).toString();
  for (const component of doc.components ?? []) {
    const el = document.querySelector(
      `[data-page-layer="${CSS.escape(component._key)}"]`
    );
    el?.setAttribute(
      "data-sanity",
      attr(`components[_key=="${component._key}"]`)
    );
  }
  for (const section of page.sections ?? []) {
    document
      .getElementById(section.anchor)
      ?.setAttribute("data-sanity", attr(`sections[_key=="${section.id}"]`));
  }
};

export function SanityPreviewPage() {
  const { boardId = "", frameId = "" } = useParams();
  const [pass] = useState(passFromUrl);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const query = new URLSearchParams({
      board: boardId,
      frame: frameId,
      pass,
    });
    const res = await fetch(`${apiBase()}/api/sanity-preview?${query}`);
    const body = (await res.json().catch(() => ({}))) as Partial<Loaded> & {
      error?: string;
    };
    if (!(res.ok && body.page)) {
      setError(body.error ?? "Couldn't load the preview");
      return;
    }
    setError("");
    setLoaded(body as Loaded);
  }, [boardId, frameId, pass]);

  useEffect(() => {
    load();
  }, [load]);

  // Presentation talks to the page only when the page is inside it.
  useEffect(
    () =>
      window.self === window.top
        ? undefined
        : enableVisualEditing({ refresh: () => load(), zIndex: 1000 }),
    [load]
  );

  const page =
    loaded?.doc && loaded.page
      ? applySitePage(loaded.page, loaded.doc, loaded.source)
      : loaded?.page;

  useEffect(() => {
    if (!(loaded && page)) {
      return;
    }
    const { doc } = loaded;
    if (!doc) {
      return;
    }
    // After the layers are drawn; again shortly after, for late layers.
    const frame = requestAnimationFrame(() => markEditable(doc, page));
    const later = window.setTimeout(() => markEditable(doc, page), 500);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(later);
    };
  }, [loaded, page]);

  if (!(boardId && frameId)) {
    return <p role="status">Pick a Site page in Sanity to see it here.</p>;
  }
  if (error) {
    return <p role="status">{error}</p>;
  }
  if (!page) {
    return <p role="status">Loading the page…</p>;
  }
  return (
    <div
      data-board-palette
      style={paletteProperties(loaded?.palette) as CSSProperties}
    >
      <PageDesignView page={page} />
    </div>
  );
}
