import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { BoardItem } from "../../types";
import { Button } from "../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

/**
 * A post whose frame left its board: which board that was, and the frames
 * still on it to put the post on. The post keeps its caption, date and
 * platform; only the frame it shows changes.
 */
export function MissingFrame({
  boardId,
  boardTitle,
  canOpenBoard,
  items,
  onReconnect,
  taken,
}: {
  boardId: string;
  boardTitle: string;
  /** Absent on the client's page: they can't open boards. */
  canOpenBoard: boolean;
  items: readonly BoardItem[];
  onReconnect: (frameId: string) => Promise<void>;
  /** Frames another post on this platform already shows. */
  taken: readonly string[];
}) {
  const [picked, setPicked] = useState("");
  const [busy, setBusy] = useState(false);
  const frames = items
    .filter((i) => i.kind === "frame" && !taken.includes(i.id))
    .map((i, index) => ({
      label: i.body?.trim() || `Frame ${index + 1}`,
      value: i.id,
    }));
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
        Its frame was deleted from the board{" "}
        {canOpenBoard ? (
          <Link to={`/admin/boards/${boardId}`}>{name}</Link>
        ) : (
          <strong>{name}</strong>
        )}
        .{" "}
        {frames.length > 0
          ? "Pick a frame on that board to show in its place, or remove the post."
          : "That board has no other frame to use. Add a frame to it, then come back here."}
      </p>
      {frames.length > 0 ? (
        <div className="social-row__reconnect">
          <Select
            items={frames}
            onValueChange={(next) => setPicked(next ? String(next) : "")}
            value={picked}
          >
            <SelectTrigger aria-label="Frame to use" tone="board">
              <SelectValue placeholder="Choose a frame" />
            </SelectTrigger>
            <SelectContent>
              {frames.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            disabled={!picked || busy}
            onClick={() => void reconnect()}
            size="sm"
            variant="outline"
          >
            {busy ? "Reconnecting…" : "Use this frame"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
