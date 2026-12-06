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

it("opens the / menu, filters it, and Enter puts the block in", async () => {
  let doc: { content?: { content?: { text?: string }[]; type: string }[] } = {
    content: [{ type: "paragraph" }],
  };
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(() => {
    root.render(
      <ConfirmProvider>
        <PageEditor
          onChange={(next) => {
            doc = next as typeof doc;
          }}
          value={{ content: [{ type: "paragraph" }], type: "doc" }}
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
  await userEvent.keyboard("/");
  expect(
    document.querySelector('[aria-label="Insert a block"]')
  ).not.toBeNull();
  await userEvent.keyboard("code");
  const options = [...document.querySelectorAll('[role="option"]')].map(
    (o) => o.textContent
  );
  expect(options).toContain("Code block");
  expect(options).not.toContain("Quote");
  await userEvent.keyboard("{Enter}");
  expect(doc.content?.[0]?.type).toBe("codeBlock");
  // The "/code" typed to find it is gone.
  expect(JSON.stringify(doc)).not.toContain("/code");
  expect(document.querySelector('[aria-label="Insert a block"]')).toBeNull();
  await act(() => root.unmount());
  host.remove();
});
