import {
  type Editor,
  EditorContent,
  useEditor,
  useEditorState,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Code,
  Eraser,
  Italic,
  Link2,
  List,
  ListOrdered,
  type LucideIcon,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";

/**
 * A CMS rich text field: a TipTap editor that keeps the field's HTML, with
 * a toolbar for the text style, inline marks, lists, quotes, links and a
 * divider, and undo and redo. The words count under it.
 */

const SAFE_LINK = /^(https?:|mailto:|tel:|\/)/i;
const WORDS = /\S+/g;

const STYLES = [
  { label: "Text", value: "p" },
  { label: "Heading", value: "h2" },
  { label: "Subheading", value: "h3" },
] as const;

function Tool({
  active,
  disabled,
  icon: Icon,
  label,
  onRun,
  shortcut,
}: {
  active?: boolean;
  disabled?: boolean;
  icon: LucideIcon;
  label: string;
  onRun: () => void;
  shortcut?: string;
}) {
  return (
    <button
      aria-label={label}
      aria-pressed={active}
      className="cms-rich__tool"
      disabled={disabled}
      onClick={onRun}
      // Keeps the editor's selection: a press would otherwise take focus.
      onMouseDown={(e) => e.preventDefault()}
      title={shortcut ? `${label} (${shortcut})` : label}
      type="button"
    >
      <Icon aria-hidden size={15} strokeWidth={2} />
    </button>
  );
}

function Divider() {
  return <span aria-hidden className="cms-rich__divider" />;
}

const styleOf = (editor: Editor) => {
  if (editor.isActive("heading", { level: 2 })) {
    return "h2";
  }
  if (editor.isActive("heading", { level: 3 })) {
    return "h3";
  }
  return "p";
};

/** The link box: an address for the selected words, or none to remove it. */
function LinkForm({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const [href, setHref] = useState(
    () => (editor.getAttributes("link").href as string | undefined) ?? ""
  );
  const apply = (e: FormEvent) => {
    e.preventDefault();
    const url = href.trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    if (!url) {
      chain.unsetLink().run();
    } else if (SAFE_LINK.test(url)) {
      chain.setLink({ href: url }).run();
    }
    onDone();
  };
  return (
    <form className="cms-rich__link" onSubmit={apply}>
      <input
        aria-label="Link address"
        autoFocus
        onChange={(e) => setHref(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            onDone();
          }
        }}
        placeholder="https:// or /page"
        value={href}
      />
      <button type="submit">Apply</button>
    </form>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const [linking, setLinking] = useState(false);
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      bullet: e.isActive("bulletList"),
      canRedo: e.can().redo(),
      canUndo: e.can().undo(),
      code: e.isActive("code"),
      italic: e.isActive("italic"),
      link: e.isActive("link"),
      number: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      strike: e.isActive("strike"),
      style: styleOf(e),
      underline: e.isActive("underline"),
    }),
  });
  const chain = () => editor.chain().focus();
  const setStyle = (value: string) => {
    if (value === "p") {
      chain().setParagraph().run();
    } else {
      chain()
        .setHeading({ level: value === "h2" ? 2 : 3 })
        .run();
    }
  };
  return (
    <div className="cms-rich__bar">
      <div aria-label="Formatting" className="cms-rich__toolbar" role="toolbar">
        <select
          aria-label="Text style"
          className="cms-rich__style"
          onChange={(e) => setStyle(e.target.value)}
          value={state.style}
        >
          {STYLES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <Divider />
        <Tool
          active={state.bold}
          icon={Bold}
          label="Bold"
          onRun={() => chain().toggleBold().run()}
          shortcut="⌘B"
        />
        <Tool
          active={state.italic}
          icon={Italic}
          label="Italic"
          onRun={() => chain().toggleItalic().run()}
          shortcut="⌘I"
        />
        <Tool
          active={state.underline}
          icon={Underline}
          label="Underline"
          onRun={() => chain().toggleUnderline().run()}
          shortcut="⌘U"
        />
        <Tool
          active={state.strike}
          icon={Strikethrough}
          label="Strikethrough"
          onRun={() => chain().toggleStrike().run()}
        />
        <Tool
          active={state.code}
          icon={Code}
          label="Code"
          onRun={() => chain().toggleCode().run()}
        />
        <Divider />
        <Tool
          active={state.bullet}
          icon={List}
          label="Bulleted list"
          onRun={() => chain().toggleBulletList().run()}
        />
        <Tool
          active={state.number}
          icon={ListOrdered}
          label="Numbered list"
          onRun={() => chain().toggleOrderedList().run()}
        />
        <Tool
          active={state.quote}
          icon={Quote}
          label="Quote"
          onRun={() => chain().toggleBlockquote().run()}
        />
        <Tool
          icon={Minus}
          label="Divider"
          onRun={() => chain().setHorizontalRule().run()}
        />
        <Divider />
        <Tool
          active={state.link || linking}
          icon={Link2}
          label="Link"
          onRun={() => setLinking((was) => !was)}
        />
        <Tool
          icon={Eraser}
          label="Clear formatting"
          onRun={() => chain().unsetAllMarks().clearNodes().run()}
        />
        <span className="cms-rich__spacer" />
        <Tool
          disabled={!state.canUndo}
          icon={Undo2}
          label="Undo"
          onRun={() => chain().undo().run()}
          shortcut="⌘Z"
        />
        <Tool
          disabled={!state.canRedo}
          icon={Redo2}
          label="Redo"
          onRun={() => chain().redo().run()}
          shortcut="⇧⌘Z"
        />
      </div>
      {linking ? (
        <LinkForm editor={editor} onDone={() => setLinking(false)} />
      ) : null}
    </div>
  );
}

/** The count under the editor: words, then characters. */
function Count({ editor }: { editor: Editor }) {
  const text = useEditorState({
    editor,
    selector: ({ editor: e }) => e.getText(),
  });
  const words = text.match(WORDS)?.length ?? 0;
  return (
    <p aria-live="polite" className="cms-rich__count">
      {words} {words === 1 ? "word" : "words"} · {text.length} characters
    </p>
  );
}

export function CmsRichEditor({
  label,
  onChange,
  value,
}: {
  label: string;
  /** The field's HTML, or null when it is empty. */
  onChange: (html: string | null) => void;
  value: string;
}) {
  const editor = useEditor({
    content: value,
    editorProps: {
      attributes: {
        "aria-label": label,
        "aria-multiline": "true",
        class: "cms-rich__content",
        role: "textbox",
      },
    },
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { autolink: true, openOnClick: false },
      }),
    ],
    immediatelyRender: true,
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? null : e.getHTML()),
  });
  // A new item, or one saved elsewhere, replaces what is shown.
  useEffect(() => {
    if (editor && !editor.isFocused && value !== editor.getHTML()) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);
  if (!editor) {
    return null;
  }
  return (
    <div className="cms-rich">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
      <Count editor={editor} />
    </div>
  );
}
