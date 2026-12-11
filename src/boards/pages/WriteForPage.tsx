import { useState } from "react";
import { Input } from "../../components/ui/input";
import "./WriteForPage.css";

/**
 * Write for this page: Claude rewrites the section's words for the brand,
 * the page and the sections around it (useWriteForPage.ts). What to say is
 * optional; the brand and the page are always given.
 */
export function WriteForPage({
  busy,
  onWrite,
}: {
  busy: boolean;
  onWrite: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  // One row: what to say beside the button, not a field and a button of
  // their own at the head of every section.
  return (
    <div className="write-for-page">
      <Input
        aria-label="What it should say (optional)"
        onChange={(e) => setNote(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !busy) {
            onWrite(note.trim());
          }
        }}
        placeholder="Write for this page: what should it say?"
        size="sm"
        tone="board"
        value={note}
      />
      <button
        aria-label="Write for this page"
        className="page-builder__button"
        disabled={busy}
        onClick={() => onWrite(note.trim())}
        title="Write this section's words for the page, in the brand's voice"
        type="button"
      >
        {busy ? "Writing…" : "Write"}
      </button>
    </div>
  );
}
