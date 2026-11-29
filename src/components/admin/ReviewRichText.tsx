import { memo, useCallback, useMemo, useRef } from "react";
import type { ReviewDoc, RichText } from "../../../config/review.js";
import { PageEditor } from "../../cms/PageEditor";
import { toEditorDoc } from "./reviewEditing";

export const ReviewRichText = memo(function RichTextBody({
  field,
  onChange,
  value,
}: {
  field: "intro" | "summary" | "closing";
  onChange: (patch: Partial<ReviewDoc>) => void;
  value: RichText;
}) {
  const doc = useMemo(() => toEditorDoc(value), [value]);
  const change = useCallback(
    (next: unknown) => onChange({ [field]: next as RichText }),
    [field, onChange]
  );
  return <PageEditor onChange={change} value={doc} />;
});

/**
 * A screen's or a note's rich text, redrawn only when its words change.
 * The callers pass a fresh handler each render (it closes over the pin), so
 * the handler is read through a ref and left out of the comparison: typing in
 * one field no longer redraws every other editor on the screen.
 */
export const ReviewRichField = memo(
  function RichFieldBody({
    ariaLabel,
    compact,
    onChange,
    value,
  }: {
    ariaLabel?: string;
    compact?: boolean;
    onChange: (next: RichText) => void;
    value: RichText;
  }) {
    const latest = useRef(onChange);
    latest.current = onChange;
    const doc = useMemo(() => toEditorDoc(value), [value]);
    const change = useCallback(
      (next: unknown) => latest.current(next as RichText),
      []
    );
    return (
      <PageEditor
        ariaLabel={ariaLabel}
        compact={compact}
        onChange={change}
        value={doc}
      />
    );
  },
  (a, b) =>
    a.value === b.value &&
    a.ariaLabel === b.ariaLabel &&
    a.compact === b.compact
);
