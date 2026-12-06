import "../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { PageEditor } from "../../../src/cms/PageEditor";
import { ConfirmProvider } from "../../../src/components/admin/ConfirmProvider";

/** A Markdown file pasted into a page becomes the page's own blocks. */

const NOTES = `---
title: Settings, not text
---
# Setup

Run **this** first:

- one
- two

\`\`\`bash
echo $HOME
\`\`\`

<script>alert(1)</script>
`;

it("turns a Markdown file into headings, lists and code", async () => {
  let doc: unknown = null;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => {
    root.render(
      <ConfirmProvider>
        <PageEditor
          onChange={(next) => {
            doc = next;
          }}
          value={{ content: [{ type: "paragraph" }], type: "doc" }}
        />
      </ConfirmProvider>
    );
  });
  const editor = await vi.waitFor(() => {
    const found = host.querySelector<HTMLElement>(".ProseMirror");
    expect(found).toBeTruthy();
    return found as HTMLElement;
  });
  editor.focus();
  const data = new DataTransfer();
  // No type, as a Mac often gives a .md file: found by its name.
  data.items.add(new File([NOTES], "notes.md", { type: "" }));
  editor.dispatchEvent(
    new ClipboardEvent("paste", { bubbles: true, clipboardData: data })
  );
  await vi.waitFor(() => expect(JSON.stringify(doc)).toContain("bulletList"));
  const text = JSON.stringify(doc);
  expect(text).toContain('"type":"heading"');
  expect(text).toContain('"type":"bold"');
  expect(text).toContain('"type":"codeBlock"');
  expect(text).toContain("echo $HOME");
  expect(text).not.toContain("Settings, not text");
  expect(text).not.toContain("alert(1)");
  await act(() => root.unmount());
  host.remove();
});
