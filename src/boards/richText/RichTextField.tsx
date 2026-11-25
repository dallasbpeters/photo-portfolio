import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import LeftToRightListBulletIcon from "@hugeicons-pro/core-stroke-standard/LeftToRightListBulletIcon";
import LeftToRightListNumberIcon from "@hugeicons-pro/core-stroke-standard/LeftToRightListNumberIcon";
import Link01Icon from "@hugeicons-pro/core-stroke-standard/Link01Icon";
import RedoIcon from "@hugeicons-pro/core-stroke-standard/RedoIcon";
import TextBoldIcon from "@hugeicons-pro/core-stroke-standard/TextBoldIcon";
import TextItalicIcon from "@hugeicons-pro/core-stroke-standard/TextItalicIcon";
import UndoIcon from "@hugeicons-pro/core-stroke-standard/UndoIcon";
import {
  type Editor,
  EditorContent,
  useEditor,
  useEditorState,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { type CSSProperties, type FormEvent, useRef, useState } from "react";
import { type DocNode, docOf, textOfDoc } from "./richDoc";
import "./RichText.css";

/**
 * A TipTap editor for a text layer's words, with its toolbar: bold, italic,
 * bulleted and numbered lists, a link, undo and redo. What it hands back is
 * the layer's stored text (config/richText.ts), so a field edited here and a
 * layer typed on the board are the same thing.
 *
 * Two places: a panel field (the visitor Edit panel), toolbar on top; and
 * inline on the layer itself, the toolbar floating over the box.
 */

const SAFE = /^(https?:|mailto:|tel:)/i;

function Tool({
  active,
  disabled,
  icon,
  label,
  onRun,
}: {
  active?: boolean;
  disabled?: boolean;
  icon: IconSvgElement;
  label: string;
  onRun: () => void;
}) {
  return (
    <button
      aria-label={label}
      aria-pressed={active}
      className="rich-field__tool"
      disabled={disabled}
      onClick={onRun}
      // Keeps the editor's selection: a press would otherwise take focus.
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={(e) => e.stopPropagation()}
      title={label}
      type="button"
    >
      <HugeiconsIcon aria-hidden icon={icon} size={15} strokeWidth={2} />
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const [linking, setLinking] = useState(false);
  const [href, setHref] = useState("");
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      bullet: e.isActive("bulletList"),
      canRedo: e.can().redo(),
      canUndo: e.can().undo(),
      italic: e.isActive("italic"),
      link: e.isActive("link"),
      number: e.isActive("orderedList"),
    }),
  });
  const chain = () => editor.chain().focus();
  const addLink = (e: FormEvent) => {
    e.preventDefault();
    const url = href.trim();
    if (SAFE.test(url)) {
      chain().extendMarkRange("link").setLink({ href: url }).run();
    }
    setLinking(false);
    setHref("");
  };
  return (
    <div aria-label="Formatting" className="rich-field__toolbar" role="toolbar">
      <Tool
        active={state.bold}
        icon={TextBoldIcon}
        label="Bold"
        onRun={() => chain().toggleBold().run()}
      />
      <Tool
        active={state.italic}
        icon={TextItalicIcon}
        label="Italic"
        onRun={() => chain().toggleItalic().run()}
      />
      <span aria-hidden className="rich-field__divider" />
      <Tool
        active={state.bullet}
        icon={LeftToRightListBulletIcon}
        label="Bulleted list"
        onRun={() => chain().toggleBulletList().run()}
      />
      <Tool
        active={state.number}
        icon={LeftToRightListNumberIcon}
        label="Numbered list"
        onRun={() => chain().toggleOrderedList().run()}
      />
      <Tool
        active={state.link}
        icon={Link01Icon}
        label={state.link ? "Remove link" : "Link"}
        onRun={() => {
          if (state.link) {
            chain().extendMarkRange("link").unsetLink().run();
          } else {
            setLinking((was) => !was);
          }
        }}
      />
      {linking ? (
        <form className="rich-field__link" onSubmit={addLink}>
          <input
            aria-label="Link address"
            onChange={(e) => setHref(e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
            placeholder="https://"
            value={href}
          />
        </form>
      ) : null}
      <span aria-hidden className="rich-field__divider" />
      <Tool
        disabled={!state.canUndo}
        icon={UndoIcon}
        label="Undo"
        onRun={() => chain().undo().run()}
      />
      <Tool
        disabled={!state.canRedo}
        icon={RedoIcon}
        label="Redo"
        onRun={() => chain().redo().run()}
      />
    </div>
  );
}

export function RichTextField({
  autoFocus = false,
  className,
  inline = false,
  label,
  onChange,
  onDone,
  style,
  value,
}: {
  autoFocus?: boolean;
  /** The editable area's class, for the surface it sits on. */
  className: string;
  /** On the layer itself: fills the box, toolbar floating above it. */
  inline?: boolean;
  label: string;
  onChange: (next: string) => void;
  /** Leaving the field (a press elsewhere, or Escape). */
  onDone?: () => void;
  /** The layer's own type, inline, so the words look as they will. */
  style?: CSSProperties;
  value: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const editor = useEditor({
    autofocus: autoFocus ? "all" : false,
    content: docOf(value),
    editorProps: {
      attributes: {
        "aria-label": label,
        "aria-multiline": "true",
        class: `rich-field__content ${className}`,
        role: "textbox",
      },
      handleKeyDown: (_view, e) => {
        if (e.key === "Escape") {
          onDone?.();
          return true;
        }
        return false;
      },
    },
    extensions: [
      StarterKit.configure({
        blockquote: false,
        code: false,
        codeBlock: false,
        heading: false,
        horizontalRule: false,
        link: { autolink: true, openOnClick: false },
        strike: false,
        underline: false,
      }),
    ],
    onBlur: ({ event }) => {
      // Into the toolbar (the link field) is still editing.
      const to = event.relatedTarget as Node | null;
      if (!(to && root.current?.contains(to))) {
        onDone?.();
      }
    },
    onUpdate: ({ editor: e }) => onChange(textOfDoc(e.getJSON() as DocNode)),
  });
  return (
    <div
      className={inline ? "rich-field rich-field--inline" : "rich-field"}
      // The presses are the editor's: placing the caret, selecting words.
      onPointerDown={(e) => e.stopPropagation()}
      ref={root}
      style={style}
    >
      {editor ? <Toolbar editor={editor} /> : null}
      <EditorContent editor={editor} />
    </div>
  );
}
