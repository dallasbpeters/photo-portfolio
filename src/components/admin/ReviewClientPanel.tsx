import { FileSpreadsheet, Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { numberPins } from "../../../config/review.js";
import {
  reviewExportName,
  reviewExportRows,
} from "../../../config/reviewExport.js";
import { type ReviewRecord, reviewsApi } from "../../services/reviewService";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

/**
 * The client's side of a review, in the editor: the password that guards it,
 * and what the client has said on it.
 *
 * The password is saved on its own, straight away, rather than with the
 * review's autosave: it never comes back from the server, so there's
 * nothing for the editor's draft to hold. The comments themselves are in
 * ReviewFeedbackPanel, at the top of the editor.
 */
export function ReviewClientPanel({
  onChange,
  review,
}: {
  onChange: (next: Partial<ReviewRecord>) => void;
  review: ReviewRecord;
}) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const savePassword = async (next: string) => {
    setBusy(true);
    try {
      const saved = await reviewsApi.update(review.slug, { password: next });
      onChange({ hasPassword: saved.hasPassword });
      setPassword("");
      if (saved.appPasswordSync === "failed") {
        toast.warning(
          "Password set on the review. The app's sign-in password did not change."
        );
      } else if (saved.appPasswordSync === "synced") {
        toast.success("Password set on the review and the app sign-in");
      } else {
        toast.success(next ? "Password set" : "Password taken off");
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't save the password"
      );
    } finally {
      setBusy(false);
    }
  };

  const numbered = numberPins(review.doc);
  const noteNumber = new Map(numbered.map(({ n, pin }) => [pin.id, n]));
  const decided = Object.entries(review.decisions).filter(([id]) =>
    noteNumber.has(id)
  );
  const accepted = decided.filter(([, d]) => d.status === "accepted").length;
  const notDoing = decided.length - accepted;

  const exportNotes = async () => {
    try {
      const { downloadBlob, reviewWorkbook } = await import(
        "../review/reviewWorkbook"
      );
      const rows = reviewExportRows({
        decisions: review.decisions,
        doc: review.doc,
        feedback: review.feedback,
        pageUrl: `${window.location.origin}/review/${review.slug}`,
      });
      downloadBlob(await reviewWorkbook(rows), reviewExportName(review.title));
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't make the file"
      );
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-1 text-sm text-white/60">
          <Lock size={14} />
          {review.hasPassword ? "Password on" : "Anyone with the link"}
        </span>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1 space-y-2">
          <Label htmlFor="review-password">
            {review.hasPassword ? "New password" : "Password"}
          </Label>
          <Input
            autoComplete="new-password"
            id="review-password"
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 4 characters"
            size="lg"
            type="password"
            value={password}
          />
        </div>
        <Button
          disabled={busy || password.length < 4}
          onClick={() => void savePassword(password)}
          type="button"
          variant="outline"
        >
          {review.hasPassword ? "Change password" : "Set password"}
        </Button>
        {review.hasPassword ? (
          <Button
            disabled={busy}
            onClick={() => void savePassword("")}
            type="button"
            variant="ghost"
          >
            Take it off
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-white/60">
          Notes: {accepted} accepted · {notDoing} not doing ·{" "}
          {numbered.length - decided.length} open
        </p>
        <Button
          disabled={numbered.length === 0}
          onClick={() => void exportNotes()}
          type="button"
          variant="outline"
        >
          <FileSpreadsheet size={14} />
          Download Excel
        </Button>
      </div>

      <p className="text-sm text-white/60">
        Client comments ({review.feedback.length}) are under Client feedback at
        the top of the editor.
      </p>
    </section>
  );
}
