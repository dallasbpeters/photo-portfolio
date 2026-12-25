import {
  createDataAttribute,
  enableVisualEditing,
} from "@sanity/visual-editing";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useParams } from "@/lib/nextRouterCompat";
import { PagePlayback } from "../../boards/pages/FramerPagePreview";
import type { PaletteEntry } from "../../config/brandKit";
import type { PageDesign } from "../../config/pageDesign";
import { paletteProperties } from "../../config/paletteBinding";
import type { SanitySource } from "../../config/sanityCms";
import type { SitePageDoc } from "../../config/sanityPage";
import { applySitePage } from "../../config/sanityPageApply";
import { apiBase } from "../../services/portfolioService";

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
  // A whole-page Framer component (Stage Menu) plays the page in its own
  // frame, as the live site does; the frame opens the component's fields.
  const [first] = doc.components ?? [];
  const playback = document.querySelector(".page-design__playback");
  if (playback && first) {
    playback.setAttribute(
      "data-sanity",
      attr(`components[_key=="${first._key}"]`)
    );
  }
  for (const section of page.sections ?? []) {
    document
      .getElementById(section.anchor)
      ?.setAttribute("data-sanity", attr(`sections[_key=="${section.id}"]`));
  }
};

export function SanityPreviewPage() {
  // A short address names the page by its slug (/sanity-preview/about);
  // the old one by its board and frame ids, which still works.
  const { frameId = "", slug = "" } = useParams();
  const boardId = frameId ? slug : "";
  const pageSlug = frameId ? "" : slug;
  const [pass] = useState(passFromUrl);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const query = new URLSearchParams(
      pageSlug
        ? { page: pageSlug, pass }
        : { board: boardId, frame: frameId, pass }
    );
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
  }, [boardId, frameId, pageSlug, pass]);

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

  // Kept the same object until the page reloads: the whole-page playback
  // draws again whenever it changes.
  const page = useMemo(
    () =>
      loaded?.doc && loaded.page
        ? applySitePage(loaded.page, loaded.doc, loaded.source)
        : loaded?.page,
    [loaded]
  );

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

  const paletteStyle = useMemo(
    () => paletteProperties(loaded?.palette) as CSSProperties,
    [loaded?.palette]
  );

  if (!(slug || (boardId && frameId))) {
    return <p role="status">Pick a Site page in Sanity to see it here.</p>;
  }
  if (error) {
    return <p role="status">{error}</p>;
  }
  if (!page) {
    return <p role="status">Loading the page…</p>;
  }
  return (
    <div data-board-palette style={paletteStyle}>
      {/* As the builder's Play draws it: a whole-page Framer component, such
          as Stage Menu, moves the page as on the live site. */}
      <PagePlayback page={page} paletteStyle={paletteStyle} />
    </div>
  );
}
