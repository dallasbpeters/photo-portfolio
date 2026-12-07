import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { PageDesign } from "../../../../config/pageDesign.js";
import type { SanitySource } from "../../../../config/sanityCms.js";
import {
  controlsFromDoc,
  pageMutations,
  type SitePageDoc,
  sitePageDoc,
} from "../../../../config/sanityPage.js";
import { applySitePage } from "../../../../config/sanityPageApply.js";
import {
  framerControlsOf,
  useFramerReports,
} from "../../../components/review/FramerFrame";
import { sanityPageApi } from "../../../services/sanityPageService";
import { useCmsBoardId } from "./SiteCms";

/** Long enough that typing a word sends it once. */
const SEND_AFTER_MS = 1500;

export type SanitySyncStatus =
  | "off"
  | "loading"
  | "synced"
  | "sending"
  | "error";

interface Agreed {
  /** The last state of the page that the builder and Sanity both hold. */
  doc: SitePageDoc | null;
  source: Pick<SanitySource, "dataset" | "projectId">;
}

const errorMessage = (error: unknown, fallback: string): string =>
  error instanceof Error ? error.message : fallback;

/** The page with Sanity's values written onto it, or the page itself. */
const pageWithSanity = (current: PageDesign, agreed: Agreed): PageDesign =>
  agreed.doc ? applySitePage(current, agreed.doc, agreed.source) : current;

/**
 * Keeps a site page and its Sanity document in step (config/sanityPage.ts):
 *
 * - on opening the page, and whenever the window comes back into focus (from
 *   the Studio, say), Sanity's values are written onto the page;
 * - after each edit here, what changed is sent to Sanity: a new section, a
 *   pasted Framer component and its props, a changed value.
 *
 * Off when the site has no Sanity write token, for frames that aren't pages
 * of the site, and for pages not switched on for Sanity (PageRoute.sanity).
 */
export const useSanityPageSync = (
  frameId: string,
  page: PageDesign,
  write: (page: PageDesign) => void
): SanitySyncStatus => {
  const boardId = useCmsBoardId();
  // Only a page switched on for Sanity (PageRoute.sanity) reads or writes it.
  const site = page.route?.sanity === true;
  const reports = useFramerReports();
  const [status, setStatus] = useState<SanitySyncStatus>("off");
  // Counts finished pulls: sending waits for the first, then follows each.
  const [pulls, setPulls] = useState(0);
  const agreed = useRef<Agreed | null>(null);
  const latest = useRef({ page, write });
  latest.current = { page, write };

  useEffect(() => {
    if (!(boardId && site)) {
      return;
    }
    let live = true;
    const pull = async () => {
      setStatus((s) => (s === "off" ? "loading" : s));
      try {
        const loaded = await sanityPageApi.load(boardId, frameId);
        if (!live) {
          return;
        }
        if (!loaded.configured) {
          agreed.current = null;
          setStatus("off");
          return;
        }
        agreed.current = { doc: loaded.doc, source: loaded.source };
        const current = latest.current.page;
        const applied = pageWithSanity(current, agreed.current);
        if (applied !== current) {
          latest.current.write(applied);
        }
        setStatus("synced");
        setPulls((n) => n + 1);
      } catch (error) {
        if (live) {
          setStatus("error");
          toast.error(errorMessage(error, "Couldn't read Sanity"));
        }
      }
    };
    pull();
    window.addEventListener("focus", pull);
    return () => {
      live = false;
      window.removeEventListener("focus", pull);
    };
  }, [boardId, frameId, site]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: sends after every page edit and every Framer report
  useEffect(() => {
    const ready = agreed.current;
    if (!(boardId && site && ready && pulls > 0)) {
      return;
    }
    const timer = window.setTimeout(async () => {
      const stored = new Map(
        (ready.doc?.components ?? []).map((c) => [c._key, c])
      );
      const next = sitePageDoc(
        boardId,
        frameId,
        latest.current.page,
        (id) =>
          framerControlsOf(id) ?? controlsFromDoc(stored.get(id), ready.source),
        window.location.origin
      );
      const mutations = pageMutations(ready.doc, next, ready.source);
      if (mutations.length === 0) {
        return;
      }
      setStatus("sending");
      try {
        await sanityPageApi.send(boardId, frameId, mutations);
        if (agreed.current === ready) {
          agreed.current = { ...ready, doc: next };
        }
        setStatus("synced");
      } catch (error) {
        setStatus("error");
        toast.error(errorMessage(error, "Couldn't update Sanity"));
      }
    }, SEND_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [boardId, frameId, page, pulls, reports, site]);

  return status;
};
