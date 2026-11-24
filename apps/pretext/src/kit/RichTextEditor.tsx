import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import Heading02Icon from "@hugeicons-pro/core-stroke-sharp/Heading02Icon";
import LeftToRightListBulletIcon from "@hugeicons-pro/core-stroke-sharp/LeftToRightListBulletIcon";
import LeftToRightListNumberIcon from "@hugeicons-pro/core-stroke-sharp/LeftToRightListNumberIcon";
import QuoteDownIcon from "@hugeicons-pro/core-stroke-sharp/QuoteDownIcon";
import RedoIcon from "@hugeicons-pro/core-stroke-sharp/RedoIcon";
import TextBoldIcon from "@hugeicons-pro/core-stroke-sharp/TextBoldIcon";
import TextItalicIcon from "@hugeicons-pro/core-stroke-sharp/TextItalicIcon";
import TextStrikethroughIcon from "@hugeicons-pro/core-stroke-sharp/TextStrikethroughIcon";
import UndoIcon from "@hugeicons-pro/core-stroke-sharp/UndoIcon";
import type { Editor } from "@tiptap/react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { type ReactNode, useEffect, useId } from "react";
import "./RichTextEditor.css";

/**
 * Rich text for manuscript prose: Tiptap with the same set-up as the CMS
 * page editor in the main app (StarterKit, headings at levels 2 and 3, a
 * toolbar read through useEditorState so its buttons light up). Saves HTML.
 * Plain text given as the value (text written before the editor existed)
 * opens as paragraphs.
 */

const HAS_TAGS = /<[a-z][\s\S]*>/i;
const PARAGRAPH_BREAK = /\n{2,}/;
const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};
const ESCAPABLE = /[&<>]/g;

/** HTML for the editor: as it is, or plain paragraphs made into <p>. */
export const toEditorHtml = (value: string): string => {
  if (!value.trim() || HAS_TAGS.test(value)) {
    return value;
  }
  return value
    .split(PARAGRAPH_BREAK)
    .map((p) => `<p>${p.trim().replace(ESCAPABLE, (c) => ESCAPES[c] ?? c)}</p>`)
    .join("");
};

interface ToolProps {
  active?: boolean;
  disabled?: boolean;
  icon: IconSvgElement;
  label: string;
  onRun: () => void;
}

function Tool({ active, disabled, icon, label, onRun }: ToolProps) {
  return (
    <button
      aria-label={label}
      aria-pressed={active}
      className="rich-text__tool"
      disabled={disabled}
      onClick={onRun}
      // Keep the editor's selection: a click would otherwise take focus.
      onMouseDown={(e) => e.preventDefault()}
      title={label}
      type="button"
    >
      <HugeiconsIcon aria-hidden="true" icon={icon} size={16} strokeWidth={2} />
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      canRedo: e.can().redo(),
      canUndo: e.can().undo(),
      isBlockquote: e.isActive("blockquote"),
      isBold: e.isActive("bold"),
      isBulletList: e.isActive("bulletList"),
      isHeading: e.isActive("heading", { level: 2 }),
      isItalic: e.isActive("italic"),
      isOrderedList: e.isActive("orderedList"),
      isStrike: e.isActive("strike"),
    }),
  });
  const chain = () => editor.chain().focus();
  return (
    <div aria-label="Formatting" className="rich-text__toolbar" role="toolbar">
      <Tool
        active={state.isBold}
        icon={TextBoldIcon}
        label="Bold"
        onRun={() => chain().toggleBold().run()}
      />
      <Tool
        active={state.isItalic}
        icon={TextItalicIcon}
        label="Italic"
        onRun={() => chain().toggleItalic().run()}
      />
      <Tool
        active={state.isStrike}
        icon={TextStrikethroughIcon}
        label="Strikethrough"
        onRun={() => chain().toggleStrike().run()}
      />
      <span aria-hidden="true" className="rich-text__divider" />
      <Tool
        active={state.isHeading}
        icon={Heading02Icon}
        label="Subheading"
        onRun={() => chain().toggleHeading({ level: 2 }).run()}
      />
      <Tool
        active={state.isBulletList}
        icon={LeftToRightListBulletIcon}
        label="Bulleted list"
        onRun={() => chain().toggleBulletList().run()}
      />
      <Tool
        active={state.isOrderedList}
        icon={LeftToRightListNumberIcon}
        label="Numbered list"
        onRun={() => chain().toggleOrderedList().run()}
      />
      <Tool
        active={state.isBlockquote}
        icon={QuoteDownIcon}
        label="Quote"
        onRun={() => chain().toggleBlockquote().run()}
      />
      <span aria-hidden="true" className="rich-text__divider" />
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

export interface RichTextEditorProps {
  className?: string;
  /** Shown under the field. */
  description?: ReactNode;
  /** Off: the text is shown formatted, with no toolbar and no caret. */
  editable?: boolean;
  /** Put on the editable area, so a caller can focus it by id. */
  id?: string;
  /** Accessible name; shown above the field with `showLabel`. */
  label: string;
  /** Called with the editor's HTML on every change. */
  onValueChange?: (html: string) => void;
  /** Shown while the field is empty. */
  placeholder?: string;
  showLabel?: boolean;
  /** HTML, or plain text with blank lines between paragraphs. */
  value: string;
}

export function RichTextEditor({
  className,
  description,
  editable = true,
  id,
  label,
  onValueChange,
  placeholder,
  showLabel = false,
  value,
}: RichTextEditorProps) {
  const labelId = useId();
  const editor = useEditor({
    content: toEditorHtml(value),
    editable,
    editorProps: {
      attributes: {
        "aria-label": label,
        "aria-multiline": "true",
        class: "rich-text__content",
        ...(id ? { id } : {}),
        role: "textbox",
      },
    },
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] } })],
    onUpdate: ({ editor: e }) => onValueChange?.(e.isEmpty ? "" : e.getHTML()),
  });

  // A change from outside (a proposal accepted, a section cleared, a version
  // restored) replaces the content. Typing doesn't come back through here:
  // the editor already holds what was typed.
  useEffect(() => {
    // A destroyed editor (React mounts twice in development) has no view.
    if (!editor || editor.isDestroyed) {
      return;
    }
    const next = toEditorHtml(value);
    const current = editor.isEmpty ? "" : editor.getHTML();
    if (next !== current) {
      editor.commands.setContent(next, { emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    if (editor && !editor.isDestroyed) {
      editor.setEditable(editable);
    }
  }, [editor, editable]);

  const empty = useEditorState({
    editor,
    selector: ({ editor: e }) => e?.isEmpty ?? true,
  });

  const classes = ["rich-text"];
  if (!editable) {
    classes.push("rich-text--readonly");
  }
  if (className) {
    classes.push(className);
  }
  if (!editor) {
    return null;
  }
  return (
    <div className={classes.join(" ")}>
      {showLabel ? (
        <span className="rich-text__label" id={labelId}>
          {label}
        </span>
      ) : null}
      <div className={editable ? "textarea rich-text__field" : undefined}>
        {editable ? <Toolbar editor={editor} /> : null}
        <div className="rich-text__body">
          {editable && empty && placeholder ? (
            <span aria-hidden="true" className="rich-text__placeholder">
              {placeholder}
            </span>
          ) : null}
          <EditorContent editor={editor} />
        </div>
      </div>
      {description ? (
        <span className="rich-text__description">{description}</span>
      ) : null}
    </div>
  );
}
