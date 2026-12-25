import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Link } from "@/lib/nextRouterCompat";
import { renderFrameAt } from "../../boards/io/frameRender";
import { kitSocialApi } from "../../services/socialPostService";
import type { BoardItem, BoardWire } from "../../types";
import { Button } from "../ui/button";

/** How wide a frame is drawn for its small picture, in pixels. */
const THUMB_WIDTH = 240;
const VIDEO = /\.(mp4|mov|webm)(\?|$)/i;

/** One frame of the board as a small picture, drawn as the board shows it. */
function FramePicture({
  frame,
  items,
  wires,
}: {
  frame: BoardItem;
  items: readonly BoardItem[];
  wires: readonly BoardWire[];
}) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let url: string | null = null;
    let gone = false;
    const density = THUMB_WIDTH / Math.max(1, frame.width);
    renderFrameAt(frame, [...items], density, [...wires])
      .then((png) => {
        if (gone) {
          return;
        }
        url = URL.createObjectURL(png);
        setSrc(url);
      })
      // No picture: the frame's name alone still tells it apart.
      .catch(() => setSrc(null));
    return () => {
      gone = true;
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [frame, items, wires]);
  return (
    <span className="social-row__frame-view">
      {src ? (
        <img alt="" height={THUMB_WIDTH} src={src} width={THUMB_WIDTH} />
      ) : null}
    </span>
  );
}

/** The file the post last sent to a network: what it looked like. */
function LostPicture({
  boardId,
  frameId,
  kitId,
}: {
  boardId: string;
  frameId: string;
  kitId: string;
}) {
  // The same key as the post's own sent list, so it loads once.
  const { data } = useSWR(["kit-posts", kitId], () =>
    kitSocialApi.posts(kitId)
  );
  const [last] = (data ?? [])
    .filter((p) => p.boardId === boardId && p.frameId === frameId && p.imageUrl)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (!last) {
    return (
      <p className="social-row__missing-note">
        This post was never sent, so no picture of it was kept. Its caption
        below is what is left of it.
      </p>
    );
  }
  return (
    <figure className="social-row__lost">
      {VIDEO.test(last.imageUrl) ? (
        <video controls muted src={last.imageUrl} />
      ) : (
        <img
          alt="The post as it was last sent"
          height={THUMB_WIDTH}
          src={last.imageUrl}
          width={THUMB_WIDTH}
        />
      )}
      <figcaption>
        What it looked like when it was last sent, on{" "}
        {new Date(last.createdAt).toLocaleDateString()}.
      </figcaption>
    </figure>
  );
}

/**
 * A post whose frame left its board: which board that was, what the post
 * looked like, and the frames still on the board, as pictures, to put it
 * on. The post keeps its caption, date and platform; only the frame it
 * shows changes.
 */
export function MissingFrame({
  boardId,
  boardTitle,
  canOpenBoard,
  items,
  kitId,
  lostFrameId,
  onReconnect,
  taken,
  wires = [],
}: {
  boardId: string;
  boardTitle: string;
  /** Absent on the client's page: they can't open boards. */
  canOpenBoard: boolean;
  items: readonly BoardItem[];
  kitId: string;
  lostFrameId: string;
  onReconnect: (frameId: string) => Promise<void>;
  /** Frames another post on this platform already shows. */
  taken: readonly string[];
  wires?: readonly BoardWire[];
}) {
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState(false);
  const frames = items.filter(
    (i) => i.kind === "frame" && !taken.includes(i.id)
  );
  const name = boardTitle.trim() || "Untitled board";

  const reconnect = async () => {
    setBusy(true);
    try {
      await onReconnect(picked);
      toast.success("Reconnected");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't reconnect it");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="social-row__missing" role="status">
      <p className="social-row__missing-text">
        The frame this post showed was deleted from the board{" "}
        {canOpenBoard ? (
          <Link to={`/admin/boards/${boardId}`}>{name}</Link>
        ) : (
          <strong>{name}</strong>
        )}
        .
      </p>
      <LostPicture boardId={boardId} frameId={lostFrameId} kitId={kitId} />
      {frames.length > 0 ? (
        <>
          <p className="social-row__label">
            Choose the frame to show in its place
          </p>
          <ul className="social-row__frames">
            {frames.map((frame, index) => (
              <li key={frame.id}>
                <button
                  aria-pressed={picked === frame.id}
                  className="social-row__frame"
                  onClick={() => setPicked(frame.id)}
                  type="button"
                >
                  <FramePicture frame={frame} items={items} wires={wires} />
                  <span className="social-row__frame-name">
                    {frame.body?.trim() || `Frame ${index + 1}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div className="social-row__reconnect">
            <Button
              disabled={!picked || busy}
              onClick={() => void reconnect()}
              size="sm"
              variant="outline"
            >
              {busy ? "Reconnecting…" : "Use this frame"}
            </Button>
          </div>
        </>
      ) : (
        <p className="social-row__missing-note">
          That board has no other frame to use. Add a frame to it, then come
          back here.
        </p>
      )}
    </div>
  );
}
