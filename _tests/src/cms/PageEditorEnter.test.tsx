import "../../../src/index.css";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { userEvent } from "vitest/browser";
import { PageEditor } from "../../../src/cms/PageEditor";
import { ConfirmProvider } from "../../../src/components/admin/ConfirmProvider";

/**
 * Enter makes a new line. Two copies of the editor's document model once
 * loaded together (a Tiptap package a version ahead of the rest), and Enter
 * then did nothing at all.
 */

interface Doc {
  content?: { type: string }[];
}

it("adds a new paragraph on Enter, and a code block takes code", async () => {
  let doc: Doc = {
    content: [
      {
        content: [{ text: "First line", type: "text" }],
        type: "paragraph",
      } as never,
    ],
    type: "doc",
  } as Doc;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => {
    root.render(
      <ConfirmProvider>
        <PageEditor
          onChange={(next) => {
            doc = next as Doc;
          }}
          value={doc}
        />
      </ConfirmProvider>
    );
  });
  const editor = await new Promise<HTMLElement>((done) => {
    const look = () => {
      const found = host.querySelector<HTMLElement>(".ProseMirror");
      if (found) {
        done(found);
      } else {
        setTimeout(look, 20);
      }
    };
    look();
  });
  await userEvent.click(editor);
  await userEvent.keyboard("{End}{Enter}Second line");
  expect(doc.content?.filter((n) => n.type === "paragraph").length).toBe(2);
  await userEvent.click(
    host.querySelector('[aria-label="Code block"]') as HTMLElement
  );
  expect(doc.content?.some((n) => n.type === "codeBlock")).toBe(true);
  await act(async () => root.unmount());
  host.remove();
});
