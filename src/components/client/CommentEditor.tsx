import Image from "@tiptap/extension-image";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, ImagePlus, Italic, Link2, List } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  encodeRichComment,
  richCommentDocument,
} from "../../../config/richComment";
import { Button } from "../ui/button";
import "./CommentEditor.css";

export function CommentEditor({
  label,
  onChange,
  placeholder,
  value,
}: {
  label: string;
  onChange: (body: string) => void;
  placeholder?: string;
  value: string;
}) {
  const addressId = useId();
  const [linkOpen, setLinkOpen] = useState(false);
  const [imageOpen, setImageOpen] = useState(false);
  const [address, setAddress] = useState("");
  const selection = useRef<{ from: number; to: number } | null>(null);
  const editor = useEditor({
    content: value ? richCommentDocument(value) : undefined,
    editorProps: {
      attributes: {
        "aria-label": label,
        "aria-multiline": "true",
        class: "comment-editor__content",
        "data-placeholder": placeholder ?? "Write a comment…",
        role: "textbox",
      },
    },
    extensions: [
      StarterKit.configure({
        link: { autolink: true, openOnClick: false },
      }),
      Image.configure({ allowBase64: false }),
    ],
    immediatelyRender: false,
    onUpdate: ({ editor: current }) =>
      onChange(current.isEmpty ? "" : encodeRichComment(current.getJSON())),
  });

  useEffect(() => {
    if (!editor || editor.isDestroyed || editor.isFocused) {
      return;
    }
    const next = value
      ? richCommentDocument(value)
      : { content: [{ type: "paragraph" }], type: "doc" };
    if (JSON.stringify(editor.getJSON()) !== JSON.stringify(next)) {
      editor.commands.setContent(next, { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) {
    return null;
  }

  const addLink = () => {
    selection.current = {
      from: editor.state.selection.from,
      to: editor.state.selection.to,
    };
    setAddress("");
    setImageOpen(false);
    setLinkOpen((open) => !open);
  };

  const addImage = () => {
    selection.current = {
      from: editor.state.selection.from,
      to: editor.state.selection.to,
    };
    setAddress("");
    setLinkOpen(false);
    setImageOpen((open) => !open);
  };

  const insertLink = () => {
    const href = address.trim();
    if (!(href && selection.current)) {
      return;
    }
    editor
      .chain()
      .focus()
      .setTextSelection(selection.current)
      .extendMarkRange("link")
      .setLink({ href })
      .run();
    setLinkOpen(false);
  };

  const insertImage = () => {
    const src = address.trim();
    if (!(src && selection.current)) {
      return;
    }
    editor
      .chain()
      .focus()
      .setTextSelection(selection.current.from)
      .setImage({ alt: "Comment image", src })
      .run();
    setImageOpen(false);
  };

  return (
    <div className="comment-editor">
      <div
        aria-label="Comment formatting"
        className="comment-editor__toolbar"
        role="toolbar"
      >
        <Button
          aria-label="Bold"
          aria-pressed={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <Bold aria-hidden size={15} />
        </Button>
        <Button
          aria-label="Italic"
          aria-pressed={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <Italic aria-hidden size={15} />
        </Button>
        <Button
          aria-label="Bullet list"
          aria-pressed={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <List aria-hidden size={15} />
        </Button>
        <Button
          aria-label="Add link"
          onClick={addLink}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <Link2 aria-hidden size={15} />
        </Button>
        <Button
          aria-label="Add image"
          onClick={addImage}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <ImagePlus aria-hidden size={15} />
        </Button>
      </div>
      {linkOpen || imageOpen ? (
        <div className="comment-editor__address">
          <label htmlFor={addressId}>
            {linkOpen ? "Link address" : "Image address"}
          </label>
          <div className="comment-editor__address-row">
            <input
              autoFocus
              id={addressId}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="https://…"
              type="url"
              value={address}
            />
            <Button
              disabled={!address.trim()}
              onClick={linkOpen ? insertLink : insertImage}
              size="sm"
              type="button"
              variant="outline"
            >
              Insert
            </Button>
          </div>
        </div>
      ) : null}
      <EditorContent editor={editor} />
    </div>
  );
}
