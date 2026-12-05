import { Download, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { type GuidePage, pageKey } from "../../../config/guidePages";
import { FrameSlide } from "../../boards/present/FrameSlide";
import type { BrandKit } from "../../services/brandKitService";
import { readPostBoard } from "../../services/socialPostService";
import { PageLoader } from "../ui/PageLoader";
import { guidePdf, type LiveFrame, layersFor } from "./guidePages";
import { makeGuidePages } from "./makeGuidePages";
import "./GuideGuidelines.css";

/**
 * The brand's guideline pages, live: each is a frame on a board, drawn here
 * as HTML from that frame's own layers (the present view's FrameSlide), so
 * an edit on the board is what the guide shows. Until they exist, a button
 * makes them from the Studio's Brand Guidelines layouts. One button takes
 * them all as a PDF.
 */

const NOT_FILE = /[^\w.-]+/g;

const fileName = (kit: BrandKit, rest: string) =>
  `${kit.name.replace(NOT_FILE, "-")}-${rest}`;

const save = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

/** The boards the pages are on, read once each, kept fresh. */
const useLiveFrames = (pages: GuidePage[]) => {
  const ids = [...new Set(pages.map((p) => p.boardId))];
  const { data, error } = useSWR(
    ids.length ? ["guide-pages", ...ids] : null,
    () => Promise.all(ids.map((id) => readPostBoard(id))),
    { refreshInterval: 10_000, revalidateOnFocus: true }
  );
  const frames = pages.flatMap((page): (LiveFrame & GuidePage)[] => {
    const board = data?.find((b) => b.id === page.boardId);
    const items = board?.items ?? [];
    const frame = items.find((i) => i.id === page.frameId);
    return frame ? [{ ...page, frame, items }] : [];
  });
  return { error, frames, loading: !(data || error) && ids.length > 0 };
};

/**
 * Makes the guideline pages on a board of their own. Shown in the guide's
 * bar while there are none, since the section itself is left out until then.
 */
export function MakePages({
  again,
  className = "guide-guidelines__pdf",
  kit,
}: {
  again: boolean;
  className?: string;
  kit: BrandKit;
}) {
  const { mutate } = useSWRConfig();
  const [progress, setProgress] = useState<string | null>(null);
  const make = async () => {
    setProgress("Starting…");
    try {
      await makeGuidePages(kit, (done, total) =>
        setProgress(`Making page ${Math.min(done + 1, total)} of ${total}…`)
      );
      await mutate(["kit", kit.id]);
      toast.success("Guideline pages made: edit them on their board");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the pages");
    } finally {
      setProgress(null);
    }
  };
  return (
    <button
      className={className}
      disabled={progress !== null}
      onClick={() => void make()}
      title={
        again
          ? "Makes a fresh set on a new board; the current board is kept"
          : undefined
      }
      type="button"
    >
      <RefreshCw aria-hidden size={14} />
      {progress ?? (again ? "Make new pages" : "Make the guideline pages")}
    </button>
  );
}

function PdfButton({ frames, kit }: { frames: LiveFrame[]; kit: BrandKit }) {
  const [busy, setBusy] = useState<string | null>(null);
  const download = async () => {
    setBusy("Making the PDF…");
    try {
      const pdf = await guidePdf(frames, (done, total) =>
        setBusy(`Page ${done + 1} of ${total}…`)
      );
      save(pdf, fileName(kit, "brand-guidelines.pdf"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the PDF");
    } finally {
      setBusy(null);
    }
  };
  return (
    <button
      className="guide-guidelines__pdf"
      disabled={busy !== null || frames.length === 0}
      onClick={() => void download()}
      type="button"
    >
      <Download aria-hidden size={14} />
      {busy ?? "Download all as PDF"}
    </button>
  );
}

/**
 * Whether the kit has guideline pages to show: pages it lists whose frames
 * are still on their board. A page whose frame was deleted, or whose board
 * is gone, doesn't count, so the section and its menu entry go with it.
 * While the boards load, the pages listed count.
 */
export const useHasGuidelinePages = (kit: BrandKit | null | undefined) => {
  const pages = kit?.resolvedDoc.guidelinePages ?? [];
  const { frames, loading } = useLiveFrames(pages);
  return loading ? pages.length > 0 : frames.length > 0;
};

export function GuideGuidelines({ kit }: { kit: BrandKit }) {
  const pages = kit.resolvedDoc.guidelinePages;
  const { error, frames, loading } = useLiveFrames(pages);
  // No pages, no section: the guide's bar offers to make them (MakePages).
  if (pages.length === 0 || !(loading || error || frames.length > 0)) {
    return null;
  }

  return (
    <div className="guide-guidelines">
      <div className="guide-guidelines__bar">
        <span className="guide-guidelines__actions">
          <PdfButton frames={frames} kit={kit} />
        </span>
      </div>
      {loading ? <PageLoader label="Loading the guideline pages" /> : null}
      {error ? <p role="status">Couldn’t load the pages’ board.</p> : null}
      {frames.map((f) => (
        <figure className="guide-guidelines__page" key={pageKey(f)}>
          <div
            className="guide-guidelines__live"
            style={{ aspectRatio: `${f.frame.width} / ${f.frame.height}` }}
          >
            <FrameSlide frame={f.frame} layers={layersFor(f)} />
          </div>
        </figure>
      ))}
    </div>
  );
}
