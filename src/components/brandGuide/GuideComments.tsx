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
import { MAX_COMMENT_BODY } from "../../../config/comments.js";
import { brandKitsApi } from "../../services/brandKitService";

/**
 * Commenting on the brand guide. Each section's title has a quiet "Comment"
 * button beside it that opens a short form. What is posted is never shown on
 * the guide: it goes to the admin's Comments page and the notification bell,
 * where it is answered and resolved (CommentsPanel.tsx).
 */

const GuideKitContext = createContext<string | null>(null);

export function GuideCommentsProvider({
  children,
  kitId,
}: {
  children: ReactNode;
  kitId: string;
}) {
  return (
    <GuideKitContext.Provider value={kitId}>
      {children}
    </GuideKitContext.Provider>
  );
}

/** The button beside a section's title, and the form it opens. */
export function SectionComment({ section }: { section: string }) {
  const kitId = useContext(GuideKitContext);
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  if (!kitId) {
    return null;
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!body.trim()) {
      return;
    }
    setSaving(true);
    try {
      await brandKitsApi.comment(kitId, {
        anchor: ref.current?.closest("section[id]")?.id ?? "",
        body,
        comment: "add",
        section,
      });
      setBody("");
      setOpen(false);
      toast.success("Comment sent. It's in Comments in the admin.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the comment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="guide-sec__comments" ref={ref}>
      <button
        aria-expanded={open}
        aria-label={`Comment on ${section}`}
        className="guide-sec__comment-toggle"
        onClick={() => setOpen((o) => !o)}
        title={`Comment on ${section}`}
        type="button"
      >
        <MessageSquare aria-hidden size={14} />
        Comment
      </button>
      {open ? (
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
              {saving ? "Sending…" : "Send comment"}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
