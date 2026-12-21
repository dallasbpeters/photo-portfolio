import Comment01Icon from "@hugeicons-pro/core-stroke-standard/Comment01Icon";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import LinkSquare02Icon from "@hugeicons-pro/core-stroke-standard/LinkSquare02Icon";
import Tick02Icon from "@hugeicons-pro/core-stroke-standard/Tick02Icon";
import UndoIcon from "@hugeicons-pro/core-stroke-standard/UndoIcon";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { LOGO_COMMENT_SECTION } from "../../../config/brandLogoSelection";
import { MAX_COMMENT_BODY } from "../../../config/comments.js";
import { adminGuidePath } from "../../../config/kitSlug";
import {
  type BrandKitComment,
  type BrandKitCommentAction,
  brandKitsApi,
} from "../../services/brandKitService";
import { Button } from "../ui/button";
import {
  AdminEmpty,
  AdminList,
  AdminListHeading,
  AdminListNote,
  AdminListPage,
  AdminListRow,
  AdminRowAction,
  AdminStatus,
} from "./AdminList";
import { useConfirm } from "./ConfirmProvider";

/**
 * The admin's Comments: everything left on a brand guide's sections, from
 * every kit, to read, answer, resolve and delete. Nothing here is shown on the
 * guide itself, which only has the quiet button to leave one.
 */

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
  });

const REFRESH_MS = 30_000;

type Act = (kitId: string, action: BrandKitCommentAction) => Promise<boolean>;

function ReplyForm({ act, comment }: { act: Act; comment: BrandKitComment }) {
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const send = async () => {
    setPosting(true);
    const ok = await act(comment.kitId, {
      body: draft,
      comment: "reply",
      id: comment.id,
    });
    setPosting(false);
    if (ok) {
      setDraft("");
    }
  };
  return (
    <div className="flex items-start gap-2">
      <textarea
        aria-label={`Reply to ${comment.author}`}
        className="min-h-9 flex-1 rounded-md border border-white/10 bg-transparent px-3 py-2 text-sm"
        maxLength={MAX_COMMENT_BODY}
        onChange={(e) => setDraft(e.target.value)}
        placeholder="Reply…"
        rows={1}
        value={draft}
      />
      <Button
        disabled={posting || !draft.trim()}
        onClick={() => void send()}
        size="sm"
        type="button"
        variant="outline"
      >
        {posting ? "Posting…" : "Reply"}
      </Button>
    </div>
  );
}

function CommentRow({
  act,
  comment,
  onDelete,
  replies,
}: {
  act: Act;
  comment: BrandKitComment;
  onDelete: (comment: BrandKitComment) => void;
  replies: BrandKitComment[];
}) {
  // A logo comment's anchor is an option's id, not a place in the guide.
  const isLogoComment = comment.section === LOGO_COMMENT_SECTION;
  const isDeliverableComment = comment.section === "deliverable";
  let href = `${adminGuidePath(comment.kitId)}#${comment.anchor}`;
  let linkLabel = "Open the section in the guide";
  if (isLogoComment) {
    href = `/shared?kit=${encodeURIComponent(comment.kitId)}&section=logo-selection`;
    linkLabel = "Open the logo selection";
  } else if (isDeliverableComment) {
    href = `/shared?kit=${encodeURIComponent(comment.kitId)}&section=deliverables`;
    linkLabel = "Open the deliverables";
  }
  return (
    <AdminListRow
      actions={
        <>
          <AdminRowAction
            href={href}
            icon={LinkSquare02Icon}
            label={linkLabel}
          />
          <AdminRowAction
            icon={comment.resolved ? UndoIcon : Tick02Icon}
            label={comment.resolved ? "Reopen" : "Resolve"}
            onClick={() =>
              void act(comment.kitId, {
                comment: "resolve",
                id: comment.id,
                resolved: !comment.resolved,
              })
            }
          />
          <AdminRowAction
            danger
            icon={Delete02Icon}
            label="Delete"
            onClick={() => onDelete(comment)}
          />
        </>
      }
      below={
        <div className="space-y-3">
          <p className="whitespace-pre-wrap text-sm">{comment.body}</p>
          {replies.map((r) => (
            <div className="border-white/10 border-l-2 pl-3" key={r.id}>
              <p className="text-white/60 text-xs">
                {r.author} · {when(r.createdAt)}
              </p>
              <p className="whitespace-pre-wrap text-sm">{r.body}</p>
            </div>
          ))}
          {comment.resolved ? null : <ReplyForm act={act} comment={comment} />}
        </div>
      }
      meta={
        <>
          <span>{comment.author}</span>
          <span>{when(comment.createdAt)}</span>
        </>
      }
      status={
        comment.resolved ? (
          <AdminStatus tone="done">Resolved</AdminStatus>
        ) : null
      }
      title={`${comment.kitName} · ${comment.section}`}
    />
  );
}

export function CommentsPanel() {
  const { confirm } = useConfirm();
  const [comments, setComments] = useState<BrandKitComment[] | null>(null);

  const load = useCallback(async () => {
    try {
      setComments(await brandKitsApi.comments());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't load comments");
      setComments([]);
    }
  }, []);

  // Refreshed while open, so comments left meanwhile turn up.
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [load]);

  const act: Act = async (kitId, action) => {
    try {
      const result = await brandKitsApi.comment(kitId, action);
      await load();
      if (action.comment === "reply" && result.emailed === false) {
        toast.error("Reply saved, but the email could not be sent");
      }
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save that");
      return false;
    }
  };

  const remove = async (comment: BrandKitComment) => {
    if (
      await confirm({
        confirmLabel: "Delete",
        description: "The comment and its replies are removed for good.",
        title: "Delete this comment?",
      })
    ) {
      await act(comment.kitId, { comment: "delete", id: comment.id });
    }
  };

  if (comments === null) {
    return (
      <AdminListPage icon={Comment01Icon} title="Comments">
        <AdminListNote>Loading…</AdminListNote>
      </AdminListPage>
    );
  }

  const threads = comments.filter((c) => c.parentId === null).reverse();
  const repliesTo = (id: string) => comments.filter((c) => c.parentId === id);
  const open = threads.filter((c) => !c.resolved);
  const resolved = threads.filter((c) => c.resolved);
  const rows = (list: BrandKitComment[]) => (
    <AdminList>
      {list.map((c) => (
        <CommentRow
          act={act}
          comment={c}
          key={c.id}
          onDelete={(target) => void remove(target)}
          replies={repliesTo(c.id)}
        />
      ))}
    </AdminList>
  );

  return (
    <AdminListPage
      aside={
        open.length > 0 ? (
          <AdminStatus tone="pending">{open.length} open</AdminStatus>
        ) : null
      }
      icon={Comment01Icon}
      title="Comments"
    >
      <AdminListNote>
        Client comments on brand guide sections and deliverables. Reply here;
        replies are emailed to the client and shown beside the design.
      </AdminListNote>
      {open.length > 0 ? (
        rows(open)
      ) : (
        <AdminEmpty>No open comments.</AdminEmpty>
      )}
      {resolved.length > 0 ? (
        <>
          <AdminListHeading>Resolved</AdminListHeading>
          {rows(resolved)}
        </>
      ) : null}
    </AdminListPage>
  );
}
