import { Check, MessageSquarePlus, RotateCcw, Trash2 } from "lucide-react";
import { type MouseEvent, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { AssetComment } from "../../../config/assetComment";
import type { LibraryAsset } from "../../../config/assetLibrary";
import { assetLibraryApi } from "../../services/assetLibraryApi";
import { CommentBody } from "../client/CommentBody";
import { CommentEditor } from "../client/CommentEditor";
import { optimizedImageSrc } from "../OptimizedImage";
import { Button } from "../ui/button";
import "./AssetComments.css";

interface Pin {
  at?: number | null;
  x?: number | null;
  y?: number | null;
}

/**
 * The calls the comments make: the admin's (assetLibraryApi), or a client's
 * in the portal (clientPortalApi), who may not delete.
 */
export interface CommentsApi {
  addComment: (typeof assetLibraryApi)["addComment"];
  comments: (url: string) => Promise<AssetComment[]>;
  deleteComment?: (id: string) => Promise<void>;
  resolveComment: (id: string, resolved: boolean) => Promise<void>;
}

const clock = (seconds: number) => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** A thread's first comment and its replies, oldest first. */
const threadsOf = (all: AssetComment[]) =>
  all
    .filter((c) => c.parentId === null)
    .map((top) => ({
      replies: all.filter((c) => c.parentId === top.id),
      top,
    }));

/**
 * Feedback on one asset: click the picture to pin a comment to a point, or
 * pin one to a moment in a clip; reply under it, and resolve the thread when
 * it is dealt with. Numbered pins on the picture match the threads below.
 */
export function AssetComments({
  api = assetLibraryApi,
  asset,
  onOpenCount,
}: {
  api?: CommentsApi;
  asset: Pick<LibraryAsset, "alt" | "height" | "kind" | "url" | "width">;
  /** How many threads are still open, as they change. */
  onOpenCount: (open: number) => void;
}) {
  const [comments, setComments] = useState<AssetComment[] | null>(null);
  const [pin, setPin] = useState<Pin | null>(null);
  const [draft, setDraft] = useState("");
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [showResolved, setShowResolved] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const report = useRef(onOpenCount);
  report.current = onOpenCount;

  useEffect(() => {
    let live = true;
    api
      .comments(asset.url)
      .then((list) => live && setComments(list))
      .catch(() => live && setComments([]));
    return () => {
      live = false;
    };
  }, [api, asset.url]);

  const threads = threadsOf(comments ?? []);
  const open = threads.filter((t) => !t.top.resolved).length;
  useEffect(() => {
    if (comments) {
      report.current(open);
    }
  }, [comments, open]);

  const add = async (body: string, extra: { parentId?: string } & Pin) => {
    try {
      const made = await api.addComment({
        body,
        url: asset.url,
        ...extra,
      });
      setComments((list) => [...(list ?? []), made]);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
      return false;
    }
  };

  const post = async () => {
    if (draft.trim() && (await add(draft, pin ?? {}))) {
      setDraft("");
      setPin(null);
    }
  };

  const pinAt = (event: MouseEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    setPin({
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
    });
  };

  const resolve = async (comment: AssetComment) => {
    const next = !comment.resolved;
    setComments((list) =>
      (list ?? []).map((c) =>
        c.id === comment.id ? { ...c, resolved: next } : c
      )
    );
    try {
      await api.resolveComment(comment.id, next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save");
    }
  };

  const remove = async (comment: AssetComment) => {
    if (!api.deleteComment) {
      return;
    }
    const before = comments;
    setComments((list) =>
      (list ?? []).filter(
        (c) => c.id !== comment.id && c.parentId !== comment.id
      )
    );
    try {
      await api.deleteComment(comment.id);
    } catch (err) {
      setComments(before);
      toast.error(err instanceof Error ? err.message : "Could not delete");
    }
  };

  const reply = async (comment: AssetComment) => {
    const body = replies[comment.id] ?? "";
    if (body.trim() && (await add(body, { parentId: comment.id }))) {
      setReplies((current) => ({ ...current, [comment.id]: "" }));
    }
  };

  const shown = threads.filter((t) => showResolved || !t.top.resolved);
  const numbered = threads.filter((t) => t.top.x !== null);
  return (
    <section aria-label="Comments" className="asset-comments">
      <div className="asset-comments__stage">
        {asset.kind === "video" ? (
          <video
            className="asset-comments__media"
            controls
            muted
            preload="metadata"
            ref={video}
            src={asset.url}
          />
        ) : (
          <button
            aria-label="Click the picture to pin a comment there"
            className="asset-comments__pinboard"
            onClick={pinAt}
            type="button"
          >
            <img
              alt={asset.alt ?? ""}
              className="asset-comments__media"
              height={asset.height ?? undefined}
              src={optimizedImageSrc(asset.url, 828)}
              width={asset.width ?? undefined}
            />
          </button>
        )}
        {numbered.map(({ top }) =>
          top.resolved && !showResolved ? null : (
            <span
              className="asset-comments__pin"
              data-resolved={top.resolved || undefined}
              key={top.id}
              style={{
                left: `${(top.x ?? 0) * 100}%`,
                top: `${(top.y ?? 0) * 100}%`,
              }}
            >
              {threads.indexOf(
                threads.find((t) => t.top.id === top.id) ?? threads[0]
              ) + 1}
            </span>
          )
        )}
        {typeof pin?.x === "number" && typeof pin.y === "number" ? (
          <span
            className="asset-comments__pin asset-comments__pin--new"
            style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }}
          >
            +
          </span>
        ) : null}
      </div>
      <a
        className="asset-comments__file"
        href={asset.url}
        rel="noreferrer"
        target="_blank"
      >
        Open the file
      </a>

      <div className="asset-comments__compose">
        <p className="asset-comments__hint">
          {asset.kind === "video"
            ? "Pause where you want, then pin a comment to that moment."
            : "Click the picture to pin a comment to a spot, or just write one."}
        </p>
        {asset.kind === "video" ? (
          <Button
            onClick={() => {
              const at = video.current?.currentTime ?? 0;
              video.current?.pause();
              setPin({ at });
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            <MessageSquarePlus size={14} /> Comment at{" "}
            {clock(pin?.at ?? video.current?.currentTime ?? 0)}
          </Button>
        ) : null}
        <CommentEditor
          label="New comment"
          onChange={setDraft}
          placeholder={pin ? "Comment on this spot…" : "Write a comment…"}
          value={draft}
        />
        <div className="asset-comments__row">
          <Button
            disabled={!draft.trim()}
            onClick={() => void post()}
            size="sm"
            type="button"
          >
            {pin ? "Pin comment" : "Comment"}
          </Button>
          {pin ? (
            <Button
              onClick={() => setPin(null)}
              size="sm"
              type="button"
              variant="ghost"
            >
              Unpin
            </Button>
          ) : null}
        </div>
      </div>

      <div className="asset-comments__head">
        <span>
          {open} open {open === 1 ? "thread" : "threads"}
        </span>
        <Button
          onClick={() => setShowResolved((v) => !v)}
          size="sm"
          type="button"
          variant="ghost"
        >
          {showResolved ? "Hide resolved" : "Show resolved"}
        </Button>
      </div>
      {comments === null ? (
        <p className="asset-comments__hint">Loading…</p>
      ) : null}
      <ol className="asset-comments__threads">
        {shown.map(({ replies: answers, top }) => (
          <li
            className="asset-comments__thread"
            data-resolved={top.resolved || undefined}
            key={top.id}
          >
            <div className="asset-comments__meta">
              <span className="asset-comments__n">
                {threads.findIndex((t) => t.top.id === top.id) + 1}
              </span>
              <strong>{top.author}</strong>
              {top.at === null ? null : <span>at {clock(top.at)}</span>}
              <span className="asset-comments__actions">
                <Button
                  aria-label={top.resolved ? "Open again" : "Resolve"}
                  onClick={() => void resolve(top)}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                >
                  {top.resolved ? <RotateCcw size={14} /> : <Check size={14} />}
                </Button>
                {api.deleteComment ? (
                  <Button
                    aria-label="Delete thread"
                    onClick={() => void remove(top)}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <Trash2 size={14} />
                  </Button>
                ) : null}
              </span>
            </div>
            <CommentBody body={top.body} className="asset-comments__body" />
            {answers.map((answer) => (
              <div className="asset-comments__reply" key={answer.id}>
                <strong>{answer.author}</strong>
                <CommentBody body={answer.body} />
              </div>
            ))}
            <div className="asset-comments__reply-compose">
              <CommentEditor
                label={`Reply to ${top.author}`}
                onChange={(body) =>
                  setReplies((current) => ({ ...current, [top.id]: body }))
                }
                placeholder="Reply…"
                value={replies[top.id] ?? ""}
              />
              <Button
                disabled={!replies[top.id]?.trim()}
                onClick={() => void reply(top)}
                size="sm"
                type="button"
              >
                Reply
              </Button>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
