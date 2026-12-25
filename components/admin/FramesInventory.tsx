import { HugeiconsIcon } from "@hugeicons/react";
import FrameIcon from "@hugeicons-pro/core-stroke-standard/FrameIcon";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useNavigate } from "@/lib/nextRouterCompat";
import {
  FRAME_STATUS_LABELS,
  FRAME_STATUSES,
  type FrameStatus,
  type InventoryFrame,
  matchesQuery,
} from "../../config/frameInventory";
import { listAllFrames } from "../../services/framesApi";
import { OptionSelect } from "../ui/option-select";
import { AdminEmpty, AdminListNote, AdminListPage } from "./AdminList";
import "../../styles/adminChrome.css";
import "./BoardsPanel.css";
import "./FramesInventory.css";

type StatusFilter = FrameStatus | "all";

/**
 * Every frame on every board, in one place to find, filter and open them.
 *
 * Boards are where frames are made; this is where they are kept track of. A
 * frame's status and tags are set in the board's Frames panel and read here,
 * and opening one takes you to its board with that frame open to edit.
 */
export function FramesInventory() {
  const navigate = useNavigate();
  const [frames, setFrames] = useState<InventoryFrame[] | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [boardId, setBoardId] = useState("all");

  useEffect(() => {
    listAllFrames()
      .then(setFrames)
      .catch((err: unknown) => {
        setFrames([]);
        toast.error(
          err instanceof Error ? err.message : "Could not load frames"
        );
      });
  }, []);

  const boards = useMemo(() => {
    const seen = new Map<string, string>();
    for (const frame of frames ?? []) {
      seen.set(frame.boardId, frame.boardTitle);
    }
    return [...seen];
  }, [frames]);

  const shown = (frames ?? []).filter(
    (frame) =>
      (status === "all" || frame.status === status) &&
      (boardId === "all" || frame.boardId === boardId) &&
      (matchesQuery(frame, query) ||
        frame.boardTitle.toLowerCase().includes(query.trim().toLowerCase()))
  );

  const clear = () => {
    setQuery("");
    setStatus("all");
    setBoardId("all");
  };

  return (
    <AdminListPage icon={FrameIcon} title="Frames">
      {frames === null ? <AdminListNote>Loading…</AdminListNote> : null}

      {frames && frames.length === 0 ? (
        <AdminEmpty>
          No frames yet. Group items into a frame on any board and it shows up
          here, with its status and tags.
        </AdminEmpty>
      ) : null}

      {frames && frames.length > 0 ? (
        <div className="frames-inventory__filters">
          <input
            aria-label="Search frames"
            className="admin-field frames-inventory__search"
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, tag or board"
            type="search"
            value={query}
          />
          <OptionSelect
            aria-label="Filter by status"
            onValueChange={(next) => setStatus(next as StatusFilter)}
            options={[
              { label: "Any status", value: "all" },
              ...FRAME_STATUSES.map((s) => ({
                label: FRAME_STATUS_LABELS[s],
                value: s,
              })),
            ]}
            value={status}
            width="fit"
          />
          <OptionSelect
            aria-label="Filter by board"
            onValueChange={setBoardId}
            options={[
              { label: "All boards", value: "all" },
              ...boards.map(([id, title]) => ({ label: title, value: id })),
            ]}
            value={boardId}
            width="fit"
          />
          <span className="frames-inventory__count">
            {shown.length} of {frames.length}
          </span>
        </div>
      ) : null}

      {frames && frames.length > 0 && shown.length === 0 ? (
        <AdminEmpty>
          No frames match.{" "}
          <button
            className="frames-inventory__clear"
            onClick={clear}
            type="button"
          >
            Clear filters
          </button>
        </AdminEmpty>
      ) : null}

      <ul className="boards-panel__grid">
        {shown.map((frame) => (
          <li className="admin-tile boards-panel__tile" key={frame.id}>
            <button
              className="admin-tile__open"
              onClick={() =>
                navigate(
                  `/admin/boards/${frame.boardId}?frame=${encodeURIComponent(frame.id)}`
                )
              }
              type="button"
            >
              <div className="admin-tile__frame">
                {frame.thumb ? (
                  <img
                    alt=""
                    className="admin-fill"
                    height={300}
                    loading="lazy"
                    src={frame.thumb}
                    width={400}
                  />
                ) : (
                  <HugeiconsIcon
                    aria-hidden
                    className="admin-tile__placeholder"
                    icon={FrameIcon}
                    size={32}
                  />
                )}
              </div>
              <div className="admin-tile__caption stack stack--snug">
                <p className="admin-tile__name">{frame.name}</p>
                <p className="admin-tile__meta">
                  {frame.boardTitle} ·{" "}
                  {frame.print ?? `${frame.width} × ${frame.height}`}
                </p>
                <p className="frames-inventory__tags">
                  <span
                    className={`admin-chip frames-inventory__status frames-inventory__status--${frame.status}`}
                  >
                    {FRAME_STATUS_LABELS[frame.status]}
                  </span>
                  {frame.tags.map((tag) => (
                    <span className="admin-chip admin-chip--plain" key={tag}>
                      {tag}
                    </span>
                  ))}
                </p>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </AdminListPage>
  );
}
