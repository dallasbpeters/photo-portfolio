import { Download, PenLine, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { type GuidePage, pageKey } from "../../../config/guidePages";
import { FrameSlide } from "../../boards/present/FrameSlide";
import type { BrandKit } from "../../services/brandKitService";
import { boardsApi } from "../../services/portfolioService";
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
    () => Promise.all(ids.map((id) => boardsApi.get(id))),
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

function MakePages({ kit, again }: { again: boolean; kit: BrandKit }) {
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
      className="guide-guidelines__pdf"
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

export function GuideGuidelines({ kit }: { kit: BrandKit }) {
  const pages = kit.resolvedDoc.guidelinePages;
  const { error, frames, loading } = useLiveFrames(pages);
  if (pages.length === 0) {
    return (
      <div className="guide-guidelines">
        <div className="guide-guidelines__bar">
          <p>
            No guideline pages yet. They are made as frames on a board of their
            own: a cover, the logo, colour, type, voice, two split pages, the
            business card and the letterhead, then the print files. Edit any of
            them there; this page shows them as they are.
          </p>
          <MakePages again={false} kit={kit} />
        </div>
      </div>
    );
  }
  const [first] = pages;
  return (
    <div className="guide-guidelines">
      <div className="guide-guidelines__bar">
        <p>
          {frames.length} pages, live from their board.{" "}
          {first ? (
            <Link to={`/admin/boards/${first.boardId}`}>
              <PenLine aria-hidden size={12} /> Edit them on the board
            </Link>
          ) : null}
        </p>
        <span className="guide-guidelines__actions">
          <MakePages again kit={kit} />
          <PdfButton frames={frames} kit={kit} />
        </span>
      </div>
      {loading ? <p role="status">Loading the pages…</p> : null}
      {error ? <p role="status">Couldn’t load the pages’ board.</p> : null}
      {frames.map((f) => (
        <figure className="guide-guidelines__page" key={pageKey(f)}>
          <div
            className="guide-guidelines__live"
            style={{ aspectRatio: `${f.frame.width} / ${f.frame.height}` }}
          >
            <FrameSlide frame={f.frame} layers={layersFor(f)} />
          </div>
          <figcaption className="guide-guidelines__caption">
            <span>{f.frame.body}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
