import Comment01Icon from "@hugeicons-pro/core-stroke-standard/Comment01Icon";
import Delete02Icon from "@hugeicons-pro/core-stroke-standard/Delete02Icon";
import LinkSquare02Icon from "@hugeicons-pro/core-stroke-standard/LinkSquare02Icon";
import Tick02Icon from "@hugeicons-pro/core-stroke-standard/Tick02Icon";
import UndoIcon from "@hugeicons-pro/core-stroke-standard/UndoIcon";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useSearchParams } from "@/lib/nextRouterCompat";
import { LOGO_COMMENT_SECTION } from "../../config/brandLogoSelection";
import { adminGuidePath } from "../../config/kitSlug";
import {
  type BrandKitComment,
  type BrandKitCommentAction,
  brandKitsApi,
} from "../../services/brandKitService";
import { CommentBody } from "../client/CommentBody";
import { CommentEditor } from "../client/CommentEditor";
import { clientHref } from "../client/clientSections";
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
import { WebsiteFeedback } from "./WebsiteFeedback";

/**
 * The admin's Comments: everything left on a brand guide's sections, from
 * every kit, to read, answer, resolve and delete. Nothing here is shown on the
 * guide itself, which only has the quiet button to leave one. The Websites
 * tab holds feedback from clients' own websites (WebsiteFeedback.tsx).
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
      <CommentEditor
        label={`Reply to ${comment.author}`}
        onChange={setDraft}
        placeholder="Reply…"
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
    href = clientHref({ brand: comment.kitId, section: "logo-selection" });
    linkLabel = "Open the logo selection";
  } else if (isDeliverableComment) {
    href = clientHref({ brand: comment.kitId, section: "deliverables" });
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
          <CommentBody body={comment.body} className="text-sm" />
          {replies.map((r) => (
            <div className="border-white/10 border-l-2 pl-3" key={r.id}>
              <p className="text-white/60 text-xs">
                {r.author} · {when(r.createdAt)}
              </p>
              <CommentBody body={r.body} className="text-sm" />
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

type Tab = "guides" | "websites";

/** The two kinds of comment, a tab each: ?tab=websites opens the second. */
function CommentTabs({
  onPick,
  tab,
}: {
  onPick: (tab: Tab) => void;
  tab: Tab;
}) {
  const item = (value: Tab, label: string) => (
    <Button
      aria-pressed={tab === value}
      onClick={() => onPick(value)}
      size="sm"
      type="button"
      variant={tab === value ? "selected" : "ghost"}
    >
      {label}
    </Button>
  );
  return (
    <div className="flex gap-1">
      {item("guides", "Brand guides")}
      {item("websites", "Websites")}
    </div>
  );
}

export function CommentsPanel() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "websites" ? "websites" : "guides";
  const tabs = (
    <CommentTabs
      onPick={(next) =>
        setParams(next === "websites" ? { tab: next } : {}, { replace: true })
      }
      tab={tab}
    />
  );
  if (tab === "websites") {
    return (
      <AdminListPage action={tabs} icon={Comment01Icon} title="Comments">
        <WebsiteFeedback />
      </AdminListPage>
    );
  }
  return <GuideComments tabs={tabs} />;
}

function GuideComments({ tabs }: { tabs: ReactNode }) {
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
      <AdminListPage action={tabs} icon={Comment01Icon} title="Comments">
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
      action={tabs}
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
