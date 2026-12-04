import { Agentation } from "agentation";
import "./BoardViewPage.css";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Toaster, toast } from "sonner";
import { frameForSlug, frameSlugs } from "../../config/frameSlug";
import { containedBy } from "../../config/graph";
import { nodeTypeFor } from "../../config/nodeTypes";
import { BoardCanvas } from "../boards/BoardCanvas";
import { layersOf } from "../boards/creative/creativeModel";
import { FrameOpenProvider, frameLink } from "../boards/FrameOpenContext";
import { FrameViewer } from "../boards/FrameViewer";
import { isDesignFrame } from "../boards/geometry/frameLock";
import { downloadableFrames } from "../boards/io/downloadableFrames";
import { downloadBlob, downloadNamed } from "../boards/io/downloadImage";
import { currentFrameRender, frameKeyOf } from "../boards/io/frameRenderKey";
import { currentImageUrl } from "../boards/itemOutput";
import { CommentDialog } from "../boards/panels/CommentDialog";
import { CommentsPanel } from "../boards/panels/CommentsPanel";
import { ShareButtons } from "../components/ShareButtons";
import { type BoardComment, commentsApi } from "../services/comments";
import { boardsApi } from "../services/portfolioService";
import { useSiteSettings } from "../theme/SiteSettingsProvider";
import type { Board, BoardItem, BoardWire } from "../types";
import { useFreshWhileEditing } from "./boardEdit/useFreshWhileEditing";
import { useVisitorEdit } from "./boardEdit/useVisitorEdit";
import { DownloadFramesMenu } from "./DownloadFramesMenu";

const NOT_SLUG = /[^a-z0-9]+/g;
const NO_WIRES: BoardWire[] = [];

/**
 * A designed frame as one picture, saved: drawn here as the editor draws it,
 * at twice its size, so type and shapes stay sharp (renderFrameAt). The
 * stored render is the frame's own size, made for the nodes it feeds.
 */
/**
 * The visitor's edit panel, fetched when it opens. It carries the board agent
 * (the AI SDK, its chat and markdown renderer), several hundred kilobytes a
 * visitor who only looks at the board never uses.
 */
const VisitorEditPanel = lazy(async () => ({
  default: (await import("./boardEdit/VisitorEditPanel")).VisitorEditPanel,
}));

/**
 * The frame renderer, on demand. It draws a frame offscreen at print size and
 * is the heaviest code a published board can reach, so it loads when a frame
 * is opened or downloaded rather than with the page. The board itself paints
 * from stored renders and never needs it.
 */
const loadFrameRender = () => import("../boards/io/frameRender");

const downloadFrame = async (frame: BoardItem, items: BoardItem[]) => {
  const name = frame.body?.trim() || "Frame";
  const id = toast.loading("Preparing the image…");
  try {
    const { renderFrameAt } = await loadFrameRender();
    downloadBlob(await renderFrameAt(frame, items), name);
    toast.dismiss(id);
  } catch {
    toast.error("Couldn't draw that frame. Try again in a moment.", { id });
  }
};

/** Every designed frame as one PDF, a page per frame, in reading order. */
const downloadFramesPdf = async (board: Board) => {
  const id = toast.loading("Preparing the PDF…");
  try {
    const { framesPdf } = await import("../boards/io/framesPdf");
    const { failed, pdf } = await framesPdf(board.items ?? [], (done, total) =>
      toast.loading(
        `Preparing page ${Math.min(done + 1, total)} of ${total}…`,
        {
          id,
        }
      )
    );
    if (!pdf) {
      toast.error("Couldn't draw the pages. Try again in a moment.", { id });
      return;
    }
    downloadNamed(pdf, `${slugOrTitle(board)}.pdf`);
    toast.success(
      failed.length > 0
        ? `Downloaded. Couldn't draw: ${failed.join(", ")}.`
        : "PDF downloaded",
      { id }
    );
  } catch {
    toast.error("Couldn't prepare the PDF. Try again in a moment.", { id });
  }
};

/** Every designed frame as PNG and SVG, in one zip, at `density` × size. */
const downloadAllFrames = async (board: Board, density: number) => {
  const items = board.items ?? [];
  const id = toast.loading("Preparing the frames…");
  try {
    const [{ frameFiles }, { zip }] = await Promise.all([
      import("../boards/io/downloadFrames"),
      import("../lib/zip"),
    ]);
    const { failed, files } = await frameFiles(
      items,
      (done, total) =>
        toast.loading(
          `Preparing frame ${Math.min(done + 1, total)} of ${total}…`,
          { id }
        ),
      downloadableFrames(items),
      density
    );
    if (files.length === 0) {
      toast.error("Couldn't draw the frames. Try again in a moment.", { id });
      return;
    }
    downloadNamed(zip(files), `${slugOrTitle(board)}-frames@${density}x.zip`);
    toast.success(
      failed.length > 0
        ? `Downloaded. Couldn't draw: ${failed.join(", ")}.`
        : "Frames downloaded",
      { id }
    );
  } catch {
    toast.error("Couldn't prepare the frames. Try again in a moment.", { id });
  }
};

const slugOrTitle = (board: Board): string =>
  board.slug ||
  board.title.toLowerCase().replace(NOT_SLUG, "-").slice(0, 60) ||
  "board";

const itemLabel = (item: BoardItem | undefined): string => {
  if (!item) {
    return "this item";
  }
  if (item.kind === "op") {
    return nodeTypeFor(item.nodeType)?.label ?? "this node";
  }
  return "this image";
};

/** The public page's actions: comment mode, the sidebar, and sharing. */
function PublishedActions({
  board,
  commentMode,
  commentCount,
  onEdit,
  onToggleCommentMode,
  onToggleComments,
}: {
  board: Board;
  commentMode: boolean;
  commentCount: number;
  /** Opens the visitor edit panel, when the board takes edits. */
  onEdit?: (() => void) | null;
  onToggleCommentMode: () => void;
  onToggleComments: () => void;
}) {
  const { settings } = useSiteSettings();
  const frameCount = downloadableFrames(board.items ?? []).length;
  return (
    <div className="row">
      {frameCount > 0 ? (
        <DownloadFramesMenu
          count={frameCount}
          onPdf={() => void downloadFramesPdf(board)}
          onPick={(density) => void downloadAllFrames(board, density)}
        />
      ) : null}
      {onEdit ? (
        <button
          className="board-view-page__action"
          onClick={onEdit}
          type="button"
        >
          Edit
        </button>
      ) : null}
      <button
        className={
          commentMode
            ? "board-view-page__action board-view-page__action--armed"
            : "board-view-page__action"
        }
        onClick={onToggleCommentMode}
        type="button"
      >
        {commentMode ? "Cancel comment" : "Leave a comment"}
      </button>
      <button
        className="board-view-page__action"
        onClick={onToggleComments}
        type="button"
      >
        Comments{commentCount > 0 ? ` (${commentCount})` : ""}
      </button>
      <Link
        className="board-view-page__action"
        to={`/board/${board.slug ?? ""}/present`}
      >
        Present
      </Link>
      <ShareButtons
        description={board.title}
        imageUrl={board.coverUrl ?? undefined}
        title={`${board.title} — ${settings.name}`}
        url={`/board/${board.slug ?? ""}`}
      />
    </div>
  );
}

/**
 * A published board, read-only, at its own address.
 *
 * No authentication: publishing is what makes a board readable, and the API
 * returns 404 for one that is not published rather than 403 — a private board
 * should not be discoverable by the difference between the two.
 *
 * Visitors can leave a comment on any item: clicking an item in comment mode
 * opens a small form, and the run of comments lives in the sidebar. Comments
 * are public; marking one resolved is not.
 */
/** A designed frame with its layers, for the viewer to draw live. */
const liveFrame = (frame: BoardItem | null, items: BoardItem[]) =>
  frame && isDesignFrame(frame, items)
    ? { frame, layers: layersOf(frame, items) }
    : null;

/** The pictures the frame viewer pages through for the open frame. */
const framedItems = (
  frame: BoardItem | null,
  items: BoardItem[],
  localRender: { frameId: string; key: string; url: string } | null
): BoardItem[] => {
  if (!frame) {
    return [];
  }
  if (isDesignFrame(frame, items)) {
    const local =
      localRender?.frameId === frame.id &&
      localRender.key === frameKeyOf(frame, items)
        ? localRender.url
        : null;
    const url = local ?? currentFrameRender(frame, items);
    if (url) {
      return [{ ...frame, imageUrl: url }];
    }
  }
  // Only what has a picture: a frame may also hold a note or a prompt node,
  // and paging onto one of those would look like the viewer breaking.
  return containedBy(frame, items).filter((item) =>
    Boolean(currentImageUrl(item))
  );
};

/** Download on a designed frame's own page: the frame, drawn as one picture. */
const frameDownloadFor = (frame: BoardItem | null, items: BoardItem[]) =>
  frame && liveFrame(frame, items)
    ? () => void downloadFrame(frame, items)
    : null;

/** The board's own address, for the links a frame shares. */
const boardUrlFor = (slug: string | undefined) =>
  slug ? `${window.location.origin}/board/${slug}` : null;

/** The item a comment is being written on, if there is one. */
const itemById = (items: BoardItem[], id: string | null) =>
  id ? items.find((item) => item.id === id) : undefined;

const findOpenFrame = (frames: BoardItem[], frameSlug: string | undefined) =>
  frameSlug
    ? (frameForSlug(
        frames.map((frame) => ({ id: frame.id, name: frame.body })),
        frameSlug
      ) ?? null)
    : null;

const frameById = (frames: BoardItem[], id: string | undefined) =>
  id ? (frames.find((frame) => frame.id === id) ?? null) : null;

const frameKeyFor = (frame: BoardItem | null, items: BoardItem[]) =>
  frame ? frameKeyOf(frame, items) : null;

export function BoardViewPage() {
  const { frameSlug, slug } = useParams<{ frameSlug?: string; slug: string }>();
  const navigate = useNavigate();
  const { settings } = useSiteSettings();
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [comments, setComments] = useState<BoardComment[]>([]);
  const [showComments, setShowComments] = useState(false);
  const visitorEdit = useVisitorEdit(slug);
  const reloadBoard = useCallback(() => {
    if (slug) {
      boardsApi.get(slug).then(setBoard, () => undefined);
    }
  }, [slug]);
  useFreshWhileEditing(visitorEdit.open, reloadBoard);
  const [commentMode, setCommentMode] = useState(false);
  const [commentTarget, setCommentTarget] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /*
   * Which picture in the open frame is being looked at.
   *
   * Not in the URL. The frame is the thing worth sharing — "look at the deck
   * mockups" — and putting the index there too would mean every arrow press
   * pushed a history entry, so leaving the viewer took eleven Backs.
   */
  const [shownIndex, setShownIndex] = useState(0);
  const [localFrameRender, setLocalFrameRender] = useState<{
    frameId: string;
    key: string;
    url: string;
  } | null>(null);

  useEffect(() => {
    if (!slug) {
      return;
    }
    let cancelled = false;
    void (async () => {
      let loaded: Board;
      try {
        loaded = await boardsApi.get(slug);
      } catch {
        if (!cancelled) {
          setError("This board is not available.");
        }
        return;
      }
      if (cancelled) {
        return;
      }
      setBoard(loaded);

      /*
       * The comments are fetched on their own, and are allowed to fail.
       *
       * They used to share the board's try, so a comments endpoint that answered
       * 502 threw out a board that had already loaded perfectly and put "this
       * board is not available" in front of a visitor looking at a live public
       * board. The two requests are not one operation: the board is the page,
       * and the comments are an annotation on it.
       *
       * Silent, because there is nothing a visitor can do about it and the
       * sidebar showing none is the truthful state — the alternative is an error
       * over a board they can otherwise read and share.
       */
      try {
        const list = await commentsApi.list(loaded.id);
        if (!cancelled) {
          setComments(list);
        }
      } catch {
        // Left empty; the board stands on its own.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const createComment = useCallback(
    async (name: string, body: string) => {
      if (!(board && commentTarget)) {
        return;
      }
      setSubmitting(true);
      try {
        const created = await commentsApi.create({
          authorName: name,
          boardId: board.id,
          body,
          itemId: commentTarget,
        });
        setComments((current) => [...current, created]);
        setCommentTarget(null);
        toast.success("Comment posted");
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Could not post the comment"
        );
      } finally {
        setSubmitting(false);
      }
    },
    [board, commentTarget]
  );

  /*
   * Which frame the address names, and what is in it.
   *
   * Memoised on the items rather than recomputed per render: `containedBy` walks
   * every item against every nested frame, and this runs on a board that is also
   * panning and zooming under the pointer.
   */
  const items = board?.items ?? [];
  const frames = useMemo(
    () => items.filter((item) => item.kind === "frame"),
    [items]
  );
  const openFrame = useMemo(
    () => findOpenFrame(frames, frameSlug),
    [frames, frameSlug]
  );
  const selectedFrame = frameById(frames, openFrame?.id);
  const selectedFrameKey = frameKeyFor(selectedFrame, items);
  // Drawn here at twice the frame's size, so it is sharp on any screen; the
  // stored render (the frame's own size) shows until it is ready.
  useEffect(() => {
    if (!(selectedFrame && isDesignFrame(selectedFrame, items))) {
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    void loadFrameRender()
      .then(({ renderFrameAt }) => renderFrameAt(selectedFrame, items))
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (cancelled) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        setLocalFrameRender({
          frameId: selectedFrame.id,
          key: selectedFrameKey ?? "",
          url: objectUrl,
        });
      })
      .catch(() => {
        // The existing picture list remains available if a layer cannot export.
      });
    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [items, selectedFrame, selectedFrameKey]);

  const framed = useMemo(
    () => framedItems(selectedFrame, items, localFrameRender),
    [items, localFrameRender, selectedFrame]
  );

  const openFrameSlug = useCallback(
    (frameId: string) => {
      const slugs = frameSlugs(
        frames.map((frame) => ({ id: frame.id, name: frame.body }))
      );
      const named = slugs.get(frameId);
      if (named && slug) {
        setShownIndex(0);
        navigate(`/board/${slug}/${named}`);
      }
    },
    [frames, navigate, slug]
  );

  // Back to the board. `navigate` rather than a history pop so closing works
  // the same whether the frame was opened here or arrived at by a shared link.
  const closeFrame = useCallback(() => {
    if (slug) {
      navigate(`/board/${slug}`);
    }
  }, [navigate, slug]);

  if (error) {
    return (
      <div className="page board-view-page__error">
        <p className="board-view-page__error-note">{error}</p>
      </div>
    );
  }

  const targetItem = itemById(items, commentTarget);
  const boardUrl = boardUrlFor(slug);

  return (
    // `board-fixed` pins the canvas to the dark board palette. A published board
    // is front end: it belongs to the branded site, so a visitor sees it the way
    // it was shared whatever their machine prefers. The light/dark switch is for
    // the editor, which is a surface you work on rather than a page you are sent.
    <div className="board-fixed board-view-page">
      {/* A download takes a while and can fail: a visitor sees both. */}
      <Toaster position="top-center" theme="dark" />
      <header className="row board-view-page__bar row--between row--wrap">
        <div className="board-view-page__identity">
          <h1 className="board-view-page__title">{board?.title ?? "Board"}</h1>
          <p className="board-view-page__site">{settings.name}</p>
        </div>
        <div className="row">
          {board ? (
            <PublishedActions
              board={board}
              commentCount={comments.length}
              commentMode={commentMode}
              onEdit={visitorEdit.editable ? visitorEdit.toggle : null}
              onToggleCommentMode={() => setCommentMode((mode) => !mode)}
              onToggleComments={() => setShowComments((open) => !open)}
            />
          ) : null}
        </div>
      </header>

      <div className="board-view-page__canvas">
        {/* Frames on a published board open as their own view; the provider is
            what tells them so. See FrameOpenContext. */}
        <FrameOpenProvider
          downloadFor={(frameId) =>
            frameDownloadFor(items.find((i) => i.id === frameId) ?? null, items)
          }
          linkFor={(frameId) => frameLink(boardUrl, items, frameId)}
          onOpenFrame={openFrameSlug}
        >
          <BoardCanvas
            // A visitor runs no tools, so there is no result to write back.
            boardId={null}
            commentMode={commentMode}
            comments={comments}
            items={board?.items ?? []}
            keyOf={(item: BoardItem) => item.id}
            // Nothing here can change the board; the setter exists only because
            // the canvas is shared with the editor.
            onChange={() => undefined}
            onCommentItem={(itemId) => {
              setCommentTarget(itemId);
              setCommentMode(false);
            }}
            readOnly
            // No connection lines on the published page, for anyone: a visitor
            // sees the pictures, not the machinery that made them. The API
            // sends none to a stranger; this also hides them from the owner
            // and anyone signed in, so the page looks the same to everybody.
            wires={NO_WIRES}
          />
        </FrameOpenProvider>

        {openFrame ? (
          <FrameViewer
            index={Math.min(shownIndex, Math.max(framed.length - 1, 0))}
            items={framed}
            link={frameLink(boardUrl, items, openFrame.id)}
            live={liveFrame(selectedFrame, items)}
            name={openFrame.name?.trim() || "Frame"}
            onClose={closeFrame}
            onDownload={frameDownloadFor(selectedFrame, items)}
            onIndex={setShownIndex}
          />
        ) : null}

        {visitorEdit.open && board && slug ? (
          <Suspense fallback={null}>
            <VisitorEditPanel
              board={slug}
              colors={board.colorVars ?? []}
              components={board.components ?? []}
              items={board.items ?? []}
              onClose={visitorEdit.close}
              onSaved={async () => setBoard(await boardsApi.get(slug))}
              openToAll={visitorEdit.openToAll}
            />
          </Suspense>
        ) : null}

        {showComments && board ? (
          <CommentsPanel
            comments={comments}
            items={board.items ?? []}
            onClose={() => setShowComments(false)}
          />
        ) : null}

        {commentTarget && board ? (
          <CommentDialog
            itemLabel={itemLabel(targetItem)}
            onCancel={() => setCommentTarget(null)}
            onCreate={(name, body) => void createComment(name, body)}
            submitting={submitting}
          />
        ) : null}
      </div>
      <Agentation endpoint="http://localhost:4747" />
    </div>
  );
}
