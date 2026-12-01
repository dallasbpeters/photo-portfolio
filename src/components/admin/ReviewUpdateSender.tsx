import { Send } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { isEmptyUpdate, reviewUpdate } from "../../../config/reviewUpdate.js";
import { type ReviewRecord, reviewsApi } from "../../services/reviewService";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { proposalTextareaClass } from "./proposalStyles";

/**
 * "Send update": emails the client what changed on their comments since the
 * last email (your replies, what you resolved), with an optional note and
 * the link back (api/_lib/reviewEmail.ts, reviewUpdateEmail).
 */
export function ReviewUpdateSender({
  onChange,
  review,
}: {
  onChange: (next: Partial<ReviewRecord>) => void;
  review: ReviewRecord;
}) {
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const since = review.sent?.at ?? null;
  const update = useMemo(
    () => reviewUpdate({ doc: review.doc, feedback: review.feedback, since }),
    [review.doc, review.feedback, since]
  );
  const email = review.clientEmail?.trim() ?? "";
  let reason = "";
  if (review.status !== "published") {
    reason = "Publish the review first";
  } else if (!email) {
    reason = "Add the client's email in Settings";
  } else if (isEmptyUpdate(update) && !note.trim()) {
    reason = "Reply to or resolve a comment, or write a note";
  }

  const send = async () => {
    setSending(true);
    try {
      const next = await reviewsApi.send(review.slug, {
        kind: "update",
        note,
      });
      onChange({ sent: next.sent });
      setNote("");
      toast.success(`Update sent to ${email}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-2 rounded-md border border-white/10 p-3">
      <Label htmlFor="review-update-note">
        Email {review.clientName || "the client"} an update
      </Label>
      <p className="text-sm text-white/60">
        Since {since ? new Date(since).toLocaleString() : "the start"}:{" "}
        {update.replies.length}{" "}
        {update.replies.length === 1 ? "reply" : "replies"} ·{" "}
        {update.resolved.length} resolved. Each is listed in the email with
        their comment quoted.
      </p>
      <textarea
        className={proposalTextareaClass}
        id="review-update-note"
        onChange={(e) => setNote(e.target.value)}
        placeholder="Optional note at the top: thanks for the notes, here's where things stand…"
        value={note}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          disabled={sending || Boolean(reason)}
          onClick={() => void send()}
          title={reason || undefined}
          type="button"
          variant="outline"
        >
          <Send size={14} />
          {sending ? "Sending…" : `Send update${email ? ` to ${email}` : ""}`}
        </Button>
        {reason ? (
          <span className="text-sm text-white/50">{reason}</span>
        ) : null}
      </div>
    </div>
  );
}
