import { MessageSquare } from "lucide-react";
import {
  createContext,
  type FormEvent,
  type ReactNode,
  useContext,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { MAX_COMMENT_BODY } from "../../../config/comments.js";
import {
  type BrandKitComment,
  type BrandKitCommentAction,
  brandKitsApi,
} from "../../services/brandKitService";

/**
 * Comments on the brand guide. Each section's title has a quiet "Comment"
 * button beside it that opens a short form and the section's open comments;
 * every comment is also listed in the Comments section at the foot of the
 * guide, and each new one lands in the admin's notification bell.
 */

interface GuideCommentsValue {
  act: (action: BrandKitCommentAction) => Promise<boolean>;
  comments: BrandKitComment[];
}

const GuideCommentsContext = createContext<GuideCommentsValue | null>(null);

export function GuideCommentsProvider({
  children,
  kitId,
}: {
  children: ReactNode;
  kitId: string;
}) {
  const { data, mutate } = useSWR(
    ["kit-comments", kitId],
    () => brandKitsApi.comments(kitId),
    { refreshInterval: 15_000 }
  );
  const act = async (action: BrandKitCommentAction) => {
    try {
      await brandKitsApi.comment(kitId, action);
      await mutate();
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the comment");
      return false;
    }
  };
  return (
    <GuideCommentsContext.Provider value={{ act, comments: data ?? [] }}>
      {children}
    </GuideCommentsContext.Provider>
  );
}

const when = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });

function CommentItem({
  comment,
  showSection,
}: {
  comment: BrandKitComment;
  showSection?: boolean;
}) {
  const ctx = useContext(GuideCommentsContext);
  return (
    <li className="guide-comment">
      <p className="guide-comment__meta">
        <strong>{comment.author}</strong> · {when(comment.createdAt)}
        {showSection ? (
          <>
            {" · "}
            <a href={`#${comment.anchor}`}>{comment.section}</a>
          </>
        ) : null}
      </p>
      <p className="guide-comment__body">{comment.body}</p>
      <div className="guide-comment__actions">
        <button
          onClick={() =>
            void ctx?.act({
              comment: "resolve",
              id: comment.id,
              resolved: !comment.resolved,
            })
          }
          type="button"
        >
          {comment.resolved ? "Reopen" : "Resolve"}
        </button>
        <button
          onClick={() => void ctx?.act({ comment: "delete", id: comment.id })}
          type="button"
        >
          Delete
        </button>
      </div>
    </li>
  );
}

/** The button beside a section's title, and the form it opens. */
export function SectionComment({ section }: { section: string }) {
  const ctx = useContext(GuideCommentsContext);
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  if (!ctx) {
    return null;
  }
  const mine = ctx.comments.filter((c) => c.section === section && !c.resolved);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!body.trim()) {
      return;
    }
    setSaving(true);
    const anchor = ref.current?.closest("section[id]")?.id ?? "";
    const ok = await ctx.act({ anchor, body, comment: "add", section });
    setSaving(false);
    if (ok) {
      setBody("");
      toast.success("Comment posted");
    }
  };

  return (
    <div className="guide-sec__comments" ref={ref}>
      <button
        aria-expanded={open}
        aria-label={
          mine.length > 0
            ? `Comment on ${section}, ${mine.length} open`
            : `Comment on ${section}`
        }
        className="guide-sec__comment-toggle"
        onClick={() => setOpen((o) => !o)}
        title={`Comment on ${section}`}
        type="button"
      >
        <MessageSquare aria-hidden size={14} />
        {mine.length > 0 ? mine.length : "Comment"}
      </button>
      {open ? (
        <div className="guide-sec__comment-panel">
          {mine.length > 0 ? (
            <ol className="guide-comments">
              {mine.map((c) => (
                <CommentItem comment={c} key={c.id} />
              ))}
            </ol>
          ) : null}
          <form className="guide-comment-form" onSubmit={submit}>
            <textarea
              aria-label={`Comment on ${section}`}
              maxLength={MAX_COMMENT_BODY}
              onChange={(e) => setBody(e.target.value)}
              placeholder={`What should change in ${section}?`}
              rows={3}
              value={body}
            />
            <div className="guide-comment-form__actions">
              <button
                className="guide-btn guide-btn--fill"
                disabled={saving || !body.trim()}
                type="submit"
              >
                {saving ? "Posting…" : "Post comment"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

/** Every comment on the guide, open ones first, at the foot of the page. */
export function CommentsList() {
  const ctx = useContext(GuideCommentsContext);
  const comments = ctx?.comments ?? [];
  const open = comments.filter((c) => !c.resolved);
  const resolved = comments.filter((c) => c.resolved);
  return (
    <div className="guide-comments-all">
      {open.length > 0 ? (
        <ol className="guide-comments">
          {open.map((c) => (
            <CommentItem comment={c} key={c.id} showSection />
          ))}
        </ol>
      ) : (
        <p className="guide-empty">
          No open comments. Use Comment beside any section's title to add one.
        </p>
      )}
      {resolved.length > 0 ? (
        <details className="guide-comments-all__resolved">
          <summary>Resolved ({resolved.length})</summary>
          <ol className="guide-comments">
            {resolved.map((c) => (
              <CommentItem comment={c} key={c.id} showSection />
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}
