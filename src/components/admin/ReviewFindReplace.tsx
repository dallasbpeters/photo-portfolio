import { Replace } from "lucide-react";
import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useCallback,
  useId,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import type { ReviewDoc } from "../../../config/review.js";
import { replaceInReview } from "../../../config/reviewReplace.js";
import type { ReviewRecord } from "../../services/reviewService";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import { Label } from "../ui/label";

const times = (count: number): string =>
  count === 1 ? "1 place" : `${count} places`;

/**
 * Replace-all for the review editor, with an undo.
 *
 * The text editors read their text once, when they open, so `textKey` goes
 * on what holds them: a new key opens them again on the replaced text.
 */
export const useReviewReplace = (
  latest: RefObject<ReviewRecord>,
  setDraft: Dispatch<SetStateAction<ReviewRecord>>
) => {
  const [textKey, setTextKey] = useState(0);
  const replaceText = useCallback(
    (doc: ReviewDoc, count: number) => {
      const before = latest.current.doc;
      const put = (next: ReviewDoc) => {
        setDraft((d) => ({ ...d, doc: next }));
        setTextKey((key) => key + 1);
      };
      put(doc);
      toast.success(`Replaced in ${times(count)}`, {
        action: { label: "Undo", onClick: () => put(before) },
      });
    },
    [latest, setDraft]
  );
  return { replaceText, textKey };
};

/** Find a phrase across the written review and replace every instance. */
export function ReviewFindReplace({
  doc,
  onReplace,
}: {
  doc: ReviewDoc;
  onReplace: (doc: ReviewDoc, count: number) => void;
}) {
  const id = useId();
  const [find, setFind] = useState("");
  const [replacement, setReplacement] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const result = useMemo(
    () => replaceInReview(doc, find, replacement, matchCase),
    [doc, find, replacement, matchCase]
  );

  return (
    <>
      <div className="editor-shell__field">
        <Label htmlFor={`${id}-find`}>Find</Label>
        <Input
          id={`${id}-find`}
          onChange={(e) => setFind(e.target.value)}
          placeholder="We recommend"
          size="lg"
          value={find}
        />
      </div>
      <div className="editor-shell__field">
        <Label htmlFor={`${id}-replace`}>Replace with</Label>
        <Input
          id={`${id}-replace`}
          onChange={(e) => setReplacement(e.target.value)}
          placeholder="I recommend"
          size="lg"
          value={replacement}
        />
      </div>
      <label
        className="flex items-center gap-2 text-micro-sm text-white/70"
        htmlFor={`${id}-case`}
      >
        <Checkbox
          checked={matchCase}
          id={`${id}-case`}
          onChange={(e) => setMatchCase(e.target.checked)}
        />
        Match case
      </label>
      <div className="editor-shell__buttons items-center">
        <Button
          disabled={result.count === 0}
          onClick={() => onReplace(result.doc, result.count)}
          type="button"
          variant="outline"
        >
          <Replace size={14} />
          Replace all
        </Button>
        <span aria-live="polite" className="text-micro-sm text-white/55">
          {find ? `Found in ${times(result.count)}` : ""}
        </span>
      </div>
    </>
  );
}
