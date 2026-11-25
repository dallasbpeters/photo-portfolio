import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

/**
 * A TipTap editor for plain words: paragraphs and line breaks, nothing
 * else. What comes out is plain text, a line per paragraph. Used where a
 * visitor writes: a board's exposed words (VisitorEditPanel) and a comment
 * (CommentDialog).
 */

const docOf = (text: string) => ({
  content: text.split("\n").map((line) => ({
    type: "paragraph",
    ...(line ? { content: [{ text: line, type: "text" }] } : {}),
  })),
  type: "doc",
});

export function PlainTextEditor({
  className,
  label,
  onChange,
  value,
}: {
  /** The editable area's class, for the surface it sits on. */
  className: string;
  label: string;
  onChange: (next: string) => void;
  value: string;
}) {
  const editor = useEditor({
    content: docOf(value),
    editorProps: {
      attributes: {
        "aria-label": label,
        "aria-multiline": "true",
        class: className,
        role: "textbox",
      },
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
        link: false,
        listItem: false,
        orderedList: false,
        strike: false,
        underline: false,
      }),
    ],
    onUpdate: ({ editor: e }) => onChange(e.getText({ blockSeparator: "\n" })),
  });
  return <EditorContent editor={editor} />;
}
