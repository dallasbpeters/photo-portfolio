import Clock01Icon from "@hugeicons-pro/core-stroke-standard/Clock01Icon";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  type BoardVersion,
  boardHistoryApi,
} from "../../../services/boardHistory";
import { Button } from "../../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../ui/dialog";
import { Input } from "../../ui/input";
import { Label } from "../../ui/label";
import { HeaderIcon } from "./HeaderIcon";
import "./BoardHistory.css";

/**
 * "History" in the board header: who changed the board and when (your saves,
 * visitors' edits, restores), with Restore on each, and the password that lets
 * visitors to the published board edit what its frames expose
 * (api/boards/[id]/history.ts).
 *
 * A restore changes the board under this editor, so the page reloads after
 * one: an editor kept open on the old items would be refused its next save.
 */

const SOURCE_LABEL: Record<BoardVersion["source"], string> = {
  owner: "Your edits",
  restore: "Restored",
  visitor: "Visitor edit",
};

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    year: "numeric",
  });

function EditPassword({
  boardId,
  editable,
  onChange,
}: {
  boardId: string;
  editable: boolean;
  onChange: (editable: boolean) => void;
}) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const set = async (next: string | null) => {
    setBusy(true);
    try {
      const out = await boardHistoryApi.setPassword(boardId, next);
      onChange(out.editable);
      setPassword("");
      toast.success(
        out.editable ? "Visitors with the password can edit" : "Editing is off"
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't set it");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      className="board-history__access"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void set(password);
      }}
    >
      <Label htmlFor="board-edit-password">
        {editable ? "New edit password" : "Edit password"}
      </Label>
      <div className="board-history__access-row">
        <Input
          autoComplete="new-password"
          id="board-edit-password"
          onChange={(e) => setPassword(e.target.value)}
          placeholder="At least 4 characters"
          type="password"
          value={password}
        />
        <Button disabled={busy || password.length < 4} type="submit">
          {editable ? "Change" : "Turn on"}
        </Button>
        {editable ? (
          <Button
            disabled={busy}
            onClick={() => void set(null)}
            type="button"
            variant="ghost"
          >
            Turn off
          </Button>
        ) : null}
      </div>
    </form>
  );
}

export function BoardHistory({ boardId }: { boardId: string | null }) {
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState<BoardVersion[] | null>(null);
  const [editable, setEditable] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!boardId) {
      return;
    }
    boardHistoryApi
      .versions(boardId)
      .then((out) => {
        setVersions(out.versions);
        setEditable(out.editable);
      })
      .catch(() => setVersions([]));
  }, [boardId]);

  useEffect(() => {
    if (open) {
      load();
    }
  }, [open, load]);

  if (!boardId) {
    return null;
  }

  const restore = async (version: BoardVersion) => {
    setBusy(version.id);
    try {
      await boardHistoryApi.restore(boardId, version.id);
      toast.success(`Restored the version of ${when(version.createdAt)}`);
      window.location.reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't restore it");
      setBusy(null);
    }
  };

  return (
    <>
      <HeaderIcon
        icon={Clock01Icon}
        label="History and visitor edits"
        onClick={() => setOpen(true)}
        pressed={open}
      />
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>History</DialogTitle>
            <DialogDescription>
              Every change, who made it and when. Restore puts the board back;
              what is there now is kept first, so a restore can be undone.
            </DialogDescription>
          </DialogHeader>
          <EditPassword
            boardId={boardId}
            editable={editable}
            onChange={setEditable}
          />
          {versions === null ? (
            <p className="board-history__note">Loading…</p>
          ) : null}
          {versions?.length === 0 ? (
            <p className="board-history__note">
              Nothing kept yet. Your next save starts the history.
            </p>
          ) : null}
          {versions && versions.length > 0 ? (
            <ol className="board-history__list">
              {versions.map((v, i) => (
                <li className="board-history__version" key={v.id}>
                  <div className="board-history__what">
                    <span className="board-history__when">
                      {when(v.updatedAt)}
                    </span>
                    <span className="board-history__who">
                      {SOURCE_LABEL[v.source]} · {v.author}
                    </span>
                    {v.note ? (
                      <span className="board-history__detail">{v.note}</span>
                    ) : null}
                  </div>
                  {i === 0 ? (
                    <span className="board-history__current">Now</span>
                  ) : (
                    <Button
                      disabled={busy !== null}
                      onClick={() => void restore(v)}
                      type="button"
                      variant="ghost"
                    >
                      {busy === v.id ? "Restoring…" : "Restore"}
                    </Button>
                  )}
                </li>
              ))}
            </ol>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
