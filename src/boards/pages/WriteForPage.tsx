import { useState } from "react";
import { Input } from "../../components/ui/input";
import { PageField } from "./PageFields";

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
  return (
    <>
      <PageField label="What it should say (optional)">
        <Input
          aria-label="What it should say (optional)"
          onChange={(e) => setNote(e.target.value)}
          placeholder="Like: three packages for wedding clients"
          size="sm"
          tone="board"
          value={note}
        />
      </PageField>
      <button
        className="page-builder__button"
        disabled={busy}
        onClick={() => onWrite(note.trim())}
        type="button"
      >
        {busy ? "Writing…" : "Write for this page"}
      </button>
    </>
  );
}
