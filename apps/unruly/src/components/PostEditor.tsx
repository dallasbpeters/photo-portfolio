"use client";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useEffect } from "react";
import { Button } from "@/components/kit/Button";

/**
 * The draft, edited as LinkedIn will take it: plain paragraphs and line
 * breaks, no bold or headings that LinkedIn would strip. "Next gap" selects
 * the next [bracket] left by the first draft, so typing fills it.
 */

const GAP = /\[[^\]]*\]/g;

const AMP = /&/g;
const LT = /</g;
const GT = />/g;
const PARAGRAPHS = /\n{2,}/;
const LINE = /\n/g;

const escapeHtml = (text: string) =>
  text.replace(AMP, "&amp;").replace(LT, "&lt;").replace(GT, "&gt;");

/** Plain text as the editor's paragraphs: blank lines split them. */
export const htmlOf = (text: string) =>
  text
    .split(PARAGRAPHS)
    .map((p) => `<p>${escapeHtml(p).replace(LINE, "<br>")}</p>`)
    .join("");

export function PostEditor({
  onChange,
  text,
}: {
  onChange: (text: string) => void;
  text: string;
}) {
  const editor = useEditor({
    content: htmlOf(text),
    editorProps: {
      attributes: { "aria-label": "Your post", class: "editor__page" },
    },
    extensions: [
      StarterKit.configure({
        blockquote: false,
        bold: false,
        bulletList: false,
        code: false,
        codeBlock: false,
        heading: false,
        horizontalRule: false,
        italic: false,
        listItem: false,
        orderedList: false,
        strike: false,
        underline: false,
      }),
    ],
    onUpdate: ({ editor: e }) =>
      onChange(e.getText({ blockSeparator: "\n\n" })),
  });

  // A new draft from outside (another angle) replaces what is shown.
  useEffect(() => {
    if (editor && editor.getText({ blockSeparator: "\n\n" }) !== text) {
      editor.commands.setContent(htmlOf(text), { emitUpdate: false });
    }
  }, [editor, text]);

  const nextGap = () => {
    if (!editor) {
      return;
    }
    const from = editor.state.selection.to;
    let first: { from: number; to: number } | null = null;
    let after: { from: number; to: number } | null = null;
    editor.state.doc.descendants((node, pos) => {
      if (!node.isText || after) {
        return;
      }
      for (const match of (node.text ?? "").matchAll(GAP)) {
        const range = {
          from: pos + (match.index ?? 0),
          to: pos + (match.index ?? 0) + match[0].length,
        };
        first ??= range;
        if (!after && range.from >= from) {
          after = range;
        }
      }
    });
    const target = after ?? first;
    if (target) {
      editor.chain().focus().setTextSelection(target).run();
    }
  };

  const gaps = text.match(GAP)?.length ?? 0;
  return (
    <div className="editor">
      <div aria-label="Editing" className="editor__tools" role="toolbar">
        <Button
          disabled={!editor?.can().undo()}
          onClick={() => editor?.chain().focus().undo().run()}
          type="button"
          variant="teritiary"
        >
          Undo
        </Button>
        <Button
          disabled={!editor?.can().redo()}
          onClick={() => editor?.chain().focus().redo().run()}
          type="button"
          variant="teritiary"
        >
          Redo
        </Button>
        <Button
          disabled={gaps === 0}
          onClick={nextGap}
          type="button"
          variant="teritiary"
        >
          Next gap{gaps ? ` (${gaps})` : ""}
        </Button>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
