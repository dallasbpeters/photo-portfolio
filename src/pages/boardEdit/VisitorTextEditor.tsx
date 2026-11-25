import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

/**
 * A TipTap editor for one of a board's words: paragraphs and line breaks,
 * nothing else, since the words are drawn by the frame in its own type. What
 * comes out is plain text, a line per paragraph, as the component stores it.
 */

const docOf = (text: string) => ({
  content: text.split("\n").map((line) => ({
    type: "paragraph",
    ...(line ? { content: [{ text: line, type: "text" }] } : {}),
  })),
  type: "doc",
});

export function VisitorTextEditor({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (next: string) => void;
  value: string;
}) {
  const editor = useEditor({
    content: docOf(value),
    editorProps: {
      attributes: { "aria-label": label, class: "visitor-edit__text" },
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
