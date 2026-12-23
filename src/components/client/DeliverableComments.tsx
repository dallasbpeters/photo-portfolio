import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { brandKitsApi } from "../../services/brandKitService";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { CommentBody } from "./CommentBody";
import { CommentEditor } from "./CommentEditor";
import "./DeliverableComments.css";

export function DeliverableComments({
  anchor,
  canReply = false,
  kitId,
}: {
  anchor: string;
  canReply?: boolean;
  kitId: string;
}) {
  const [draft, setDraft] = useState("");
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false);
  const { data: all = [], mutate } = useSWR(
    ["deliverable-comments", kitId],
    () => clientBrandsApi.deliverableComments(kitId)
  );
  const data = all.filter((comment) => comment.anchor === anchor);

  const post = async () => {
    if (!draft.trim()) {
      return;
    }
    try {
      await clientBrandsApi.commentOnDeliverable(kitId, anchor, draft);
      setDraft("");
      await mutate();
      toast.success("Comment sent");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not comment");
    }
  };

  const threads = data.filter((comment) => comment.parentId === null);
  let label = "Comment on this";
  if (canReply) {
    label = "No client comments yet";
  }
  if (data.length > 0) {
    label = `Comments · ${data.length}`;
  }
  const reply = async (id: string) => {
    const body = replies[id]?.trim() ?? "";
    if (!body) {
      return;
    }
    try {
      const result = await brandKitsApi.comment(kitId, {
        body,
        comment: "reply",
        id,
      });
      setReplies((current) => ({ ...current, [id]: "" }));
      await mutate();
      toast[result.emailed ? "success" : "error"](
        result.emailed
          ? "Reply sent and emailed to the client"
          : "Reply saved, but the email could not be sent"
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not reply");
    }
  };

  return (
    <section aria-label="Deliverable comments" className="deliverable-comments">
      <button
        aria-expanded={open}
        className="deliverable-comments__toggle"
        onClick={() => setOpen((was) => !was)}
        type="button"
      >
        {label}
      </button>
      {open ? (
        <div className="deliverable-comments__body">
          {threads.map((comment) => (
            <article className="deliverable-comments__entry" key={comment.id}>
              <p className="deliverable-comments__byline">
                {comment.author} ·{" "}
                {new Date(comment.createdAt).toLocaleDateString()}
              </p>
              <CommentBody
                body={comment.body}
                className="deliverable-comments__text"
              />
              {data
                .filter((item) => item.parentId === comment.id)
                .map((item) => (
                  <div className="deliverable-comments__reply" key={item.id}>
                    <p className="deliverable-comments__byline">
                      {item.author} ·{" "}
                      {new Date(item.createdAt).toLocaleDateString()}
                    </p>
                    <CommentBody
                      body={item.body}
                      className="deliverable-comments__text"
                    />
                  </div>
                ))}
              {canReply ? (
                <>
                  <div className="deliverable-comments__label">
                    Reply to the client
                    <CommentEditor
                      label={`Reply to ${comment.author}`}
                      onChange={(body) =>
                        setReplies((current) => ({
                          ...current,
                          [comment.id]: body,
                        }))
                      }
                      placeholder="Reply to the client…"
                      value={replies[comment.id] ?? ""}
                    />
                  </div>
                  <button
                    className="deliverable-comments__send"
                    disabled={!replies[comment.id]?.trim()}
                    onClick={() => void reply(comment.id)}
                    type="button"
                  >
                    Reply and email
                  </button>
                </>
              ) : null}
            </article>
          ))}
          {canReply ? null : (
            <>
              <div className="deliverable-comments__label">
                Add a comment
                <CommentEditor
                  label="Add a comment"
                  onChange={setDraft}
                  placeholder="Write a comment…"
                  value={draft}
                />
              </div>
              <button
                className="deliverable-comments__send"
                disabled={!draft.trim()}
                onClick={() => void post()}
                type="button"
              >
                Send comment
              </button>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
