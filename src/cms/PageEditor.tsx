import { HugeiconsIcon } from "@hugeicons/react";
import Album02Icon from "@hugeicons-pro/core-stroke-standard/Album02Icon";
import DashboardSquareAddIcon from "@hugeicons-pro/core-stroke-standard/DashboardSquareAddIcon";
import LeftToRightListBulletIcon from "@hugeicons-pro/core-stroke-standard/LeftToRightListBulletIcon";
import LeftToRightListNumberIcon from "@hugeicons-pro/core-stroke-standard/LeftToRightListNumberIcon";
import Link01Icon from "@hugeicons-pro/core-stroke-standard/Link01Icon";
import QuoteDownIcon from "@hugeicons-pro/core-stroke-standard/QuoteDownIcon";
import RedoIcon from "@hugeicons-pro/core-stroke-standard/RedoIcon";
import SourceCodeIcon from "@hugeicons-pro/core-stroke-standard/SourceCodeIcon";
import TextAlignCenterIcon from "@hugeicons-pro/core-stroke-standard/TextAlignCenterIcon";
import TextAlignLeftIcon from "@hugeicons-pro/core-stroke-standard/TextAlignLeftIcon";
import TextAlignRightIcon from "@hugeicons-pro/core-stroke-standard/TextAlignRightIcon";
import TextBoldIcon from "@hugeicons-pro/core-stroke-standard/TextBoldIcon";
import TextIcon from "@hugeicons-pro/core-stroke-standard/TextIcon";
import TextItalicIcon from "@hugeicons-pro/core-stroke-standard/TextItalicIcon";
import TextStrikethroughIcon from "@hugeicons-pro/core-stroke-standard/TextStrikethroughIcon";
import UndoIcon from "@hugeicons-pro/core-stroke-standard/UndoIcon";
import Upload01Icon from "@hugeicons-pro/core-stroke-standard/Upload01Icon";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Link from "@tiptap/extension-link";
import TextAlign from "@tiptap/extension-text-align";
import { TextSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import {
  isVideoUploadType,
  UPLOAD_ACCEPT,
  uploadTypeOf,
} from "../../config/uploads.js";
import { uploadClip } from "../boards/io/uploadClip";
import { useConfirm } from "../components/admin/ConfirmProvider";
import { portfolioService } from "../services/portfolioService";
import { AssetPicker } from "./AssetPicker";
import { lowlight } from "./codeHighlight";
import { FramePicker } from "./FramePicker";
import type { ImageAlign } from "./imageAttributes";
import { FormattedImage } from "./imageAttributes";
import { MediaToolbar } from "./MediaToolbar";
import {
  insertMarkdownFile,
  isMarkdownFile,
  MARKDOWN_ACCEPT,
  takePageFiles,
} from "./markdownFile";
import { SlashMenu } from "./SlashMenu";
import { useFrameFollow } from "./useFrameFollow";
import { PageVideo } from "./videoNode";
import "./PageContent.css";

interface PageEditorProps {
  ariaLabel?: string;
  compact?: boolean;
  onChange: (doc: unknown) => void;
  /** TipTap document. */
  value: unknown;
}

const EMPTY_DOC = { content: [{ type: "paragraph" }], type: "doc" };

/**
 * Rich text editing for CMS pages.
 *
 * Images are uploaded through the same /api/upload the portfolio uses, so page
 * media lands in Blob storage and the document stores only a public URL — no
 * base64 payloads bloating the row.
 */
export function PageEditor({
  ariaLabel,
  compact = false,
  value,
  onChange,
}: PageEditorProps) {
  const { prompt } = useConfirm();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [isFraming, setIsFraming] = useState(false);
  // The editor's drop and paste handlers are fixed when it is made: they
  // reach the latest upload through this.
  const uploadRef = useRef<(file: File) => Promise<void>>(() =>
    Promise.resolve()
  );
  /** Files dropped or pasted that this editor can take: pictures and clips. */
  const uploadAll = (files: File[]) =>
    files.reduce<Promise<void>>(
      (before, file) => before.then(() => uploadRef.current(file)),
      Promise.resolve()
    );

  const editor = useEditor({
    content: (value as object | null | undefined) ?? EMPTY_DOC,
    editorProps: {
      attributes: {
        class:
          // max-w-2xl to match ContentPage's column. Authoring at the panel's
          // full width made every image look enormous and every line of text
          // twice as long as it publishes, so the width buttons were being
          // judged against a measure the reader never sees.
          `prose-invert mx-auto max-w-2xl ${compact ? "min-h-40" : "min-h-[320px]"} px-5 py-4 focus:outline-none text-white/85 leading-relaxed`,
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
      },
      // A picture, clip or Markdown file dropped goes in where it was dropped.
      handleDrop: (view, event, _slice, moved) => {
        const files = takePageFiles(event.dataTransfer?.files);
        if (moved || files.length === 0) {
          return false;
        }
        event.preventDefault();
        const at = view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        });
        if (at) {
          view.dispatch(
            view.state.tr.setSelection(
              TextSelection.near(view.state.doc.resolve(at.pos))
            )
          );
        }
        void uploadAll(files);
        return true;
      },
      // A picture pasted (a screenshot, say) goes in at the caret.
      handlePaste: (_view, event) => {
        const files = takePageFiles(event.clipboardData?.files);
        if (files.length === 0) {
          return false;
        }
        event.preventDefault();
        void uploadAll(files);
        return true;
      },
    },
    extensions: [
      StarterKit.configure({
        // The highlighted code block below replaces StarterKit's plain one,
        // and the Link below (with its own settings) replaces StarterKit's:
        // loaded twice, Tiptap warns and the two fight over the same marks.
        codeBlock: false,
        heading: { levels: [2, 3] },
        link: false,
        // The page renders its own title: an H1 in the body would compete.
      }),
      // Every setting the extension has (tiptap.dev, code-block-lowlight):
      // highlighted by lowlight's common languages, guessed when none is
      // named ("```css" names one), Tab indents by two spaces inside a block,
      // and the block carries the classes the published page styles too.
      CodeBlockLowlight.configure({
        defaultLanguage: null,
        enableTabIndentation: true,
        HTMLAttributes: {
          class: "hljs page-content__code-block",
          spellcheck: "false",
          translate: "no",
        },
        languageClassPrefix: "language-",
        lowlight,
        tabSize: 2,
      }),
      FormattedImage.configure({
        HTMLAttributes: { class: "rounded-control max-w-full h-auto" },
      }),
      // Its own node: TipTap's image renders an <img>, and an mp4 in one is a
      // broken icon for an asset that works. See src/cms/videoNode.ts.
      PageVideo.configure({
        HTMLAttributes: { class: "rounded-control max-w-full h-auto" },
      }),
      Link.configure({
        autolink: true,
        HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        openOnClick: false,
      }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    onUpdate: ({ editor: e }) => onChange(e.getJSON()),
  });
  useFrameFollow(editor);

  /**
   * Everything the toolbar renders from, recomputed on each editor transaction.
   *
   * `useEditor` does not re-render this component when the editor changes —
   * moving the caret is a transaction, not a React state update — so reading
   * `editor.isActive(…)` straight in the markup gave whatever was true on the
   * first render and never changed. That is why clicking an image never
   * revealed its controls, and why no toolbar button ever lit up.
   *
   * `useEditorState` subscribes properly and compares the selected values, so
   * this re-renders when one of them actually changes rather than on every
   * keystroke. It has to be called before the loading branch below, since a
   * hook cannot run conditionally; the selector handles the null editor.
   */
  const toolbar = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) {
        return null;
      }
      // Only meaningful when an image is selected, and read together with
      // isImage so the width and alignment buttons agree with what is shown.
      const image = e.getAttributes("image");
      const video = e.getAttributes("pageVideo");

      return {
        imageAlign: (image.align ?? null) as ImageAlign | null,
        imageAlt: typeof image.alt === "string" ? image.alt : "",
        imageWidth: (image.width ?? null) as number | null,
        isBlockquote: e.isActive("blockquote"),
        isBold: e.isActive("bold"),
        isBulletList: e.isActive("bulletList"),
        isCodeBlock: e.isActive("codeBlock"),
        isHeading: e.isActive("heading", { level: 2 }),
        isImage: e.isActive("image"),
        isItalic: e.isActive("italic"),
        isLink: e.isActive("link"),
        isOrderedList: e.isActive("orderedList"),
        isStrike: e.isActive("strike"),
        isVideo: e.isActive("pageVideo"),
        textAlign:
          (["left", "center", "right"] as const).find((align) =>
            e.isActive({ textAlign: align })
          ) ?? null,
        videoAlign: (video.align ?? null) as ImageAlign | null,
        // Absent means on, matching the node's default and what every clip
        // written before the setting existed already does.
        videoControls: video.controls !== false,
        videoWidth: (video.width ?? null) as number | null,
      };
    },
  });

  const uploadImage = useCallback(
    async (file: File) => {
      if (!editor) {
        return;
      }
      if (isMarkdownFile(file)) {
        await insertMarkdownFile(editor, file);
        return;
      }
      const clip = isVideoUploadType(uploadTypeOf(file));
      const toastId = toast.loading(
        clip ? "Uploading clip…" : "Uploading image…"
      );
      try {
        if (clip) {
          // A clip is a video node, as one chosen from the library is.
          const { url: src } = await uploadClip(file, undefined, "pages/clips");
          editor
            .chain()
            .focus()
            .insertContent({ attrs: { src }, type: "pageVideo" })
            .run();
          toast.success("Clip added", { id: toastId });
          return;
        }
        const { url } = await portfolioService.uploadImageFile(file);
        // No alt by default. It used to be the filename, which the page then
        // printed under the photograph as a caption — "DSC_4821.jpg" in the
        // middle of an essay, with nowhere to change it.
        editor.chain().focus().setImage({ src: url }).run();
        toast.success("Image added", { id: toastId });
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Upload failed", {
          id: toastId,
        });
      }
    },
    [editor]
  );

  uploadRef.current = uploadImage;

  if (!(editor && toolbar)) {
    return (
      <div className="min-h-95 rounded-surface border border-white/10 bg-black/40 p-5 text-sm text-white/80 uppercase">
        Loading editor…
      </div>
    );
  }

  const setLink = async () => {
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = await prompt({
      confirmLabel: "Apply link",
      defaultValue: previous ?? "https://",
      placeholder: "https://example.com",
      title: previous ? "Edit link" : "Add link",
    });
    if (url === null) {
      return;
    }
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  return (
    <div className="overflow-clip rounded-surface border border-white/10 bg-black/40">
      <div className="flex flex-wrap items-center gap-px border-white/[0.07] border-b bg-white/3 p-1">
        <ToolButton
          editor={editor}
          isActive={toolbar.isHeading}
          label="Heading"
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
        >
          <HugeiconsIcon icon={TextIcon} size={14} />
        </ToolButton>
        <ToolButton
          editor={editor}
          isActive={toolbar.isBold}
          label="Bold"
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <HugeiconsIcon icon={TextBoldIcon} size={14} />
        </ToolButton>
        <ToolButton
          editor={editor}
          isActive={toolbar.isItalic}
          label="Italic"
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <HugeiconsIcon icon={TextItalicIcon} size={14} />
        </ToolButton>
        <ToolButton
          editor={editor}
          isActive={toolbar.isStrike}
          label="Strikethrough"
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <HugeiconsIcon icon={TextStrikethroughIcon} size={14} />
        </ToolButton>

        <Divider />

        <ToolButton
          editor={editor}
          isActive={toolbar.isBulletList}
          label="Bulleted list"
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <HugeiconsIcon icon={LeftToRightListBulletIcon} size={14} />
        </ToolButton>
        <ToolButton
          editor={editor}
          isActive={toolbar.isOrderedList}
          label="Numbered list"
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <HugeiconsIcon icon={LeftToRightListNumberIcon} size={14} />
        </ToolButton>
        <ToolButton
          editor={editor}
          isActive={toolbar.isBlockquote}
          label="Quote"
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <HugeiconsIcon icon={QuoteDownIcon} size={14} />
        </ToolButton>

        <Divider />

        {(
          [
            ["left", TextAlignLeftIcon],
            ["center", TextAlignCenterIcon],
            ["right", TextAlignRightIcon],
          ] as const
        ).map(([align, icon]) => (
          <ToolButton
            editor={editor}
            isActive={toolbar.textAlign === align}
            key={align}
            label={`Align ${align}`}
            onClick={() => editor.chain().focus().setTextAlign(align).run()}
          >
            <HugeiconsIcon icon={icon} size={14} />
          </ToolButton>
        ))}

        <Divider />

        <ToolButton
          editor={editor}
          isActive={toolbar.isLink}
          label="Link"
          onClick={() => void setLink()}
        >
          <HugeiconsIcon icon={Link01Icon} size={14} />
        </ToolButton>
        <ToolButton
          editor={editor}
          isActive={toolbar.isCodeBlock}
          label="Code block"
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        >
          <HugeiconsIcon icon={SourceCodeIcon} size={14} />
        </ToolButton>
        <ToolButton
          editor={editor}
          isActive={false}
          label="Upload pictures, clips or Markdown"
          onClick={() => fileInputRef.current?.click()}
        >
          <HugeiconsIcon icon={Upload01Icon} size={14} />
        </ToolButton>
        {/* Two buttons, not one with a menu: uploading and choosing from the
            library are both one click, and hiding either behind a chooser
            would make the common case slower to reach than it was. */}
        <ToolButton
          editor={editor}
          isActive={false}
          label="From your pictures"
          onClick={() => setIsPicking(true)}
        >
          <HugeiconsIcon icon={Album02Icon} size={14} />
        </ToolButton>
        <ToolButton
          editor={editor}
          isActive={false}
          label="Insert a canvas frame"
          onClick={() => setIsFraming(true)}
        >
          <HugeiconsIcon icon={DashboardSquareAddIcon} size={14} />
        </ToolButton>

        <div className="flex-1" />

        <ToolButton
          editor={editor}
          isActive={false}
          label="Undo"
          onClick={() => editor.chain().focus().undo().run()}
        >
          <HugeiconsIcon icon={UndoIcon} size={14} />
        </ToolButton>
        <ToolButton
          editor={editor}
          isActive={false}
          label="Redo"
          onClick={() => editor.chain().focus().redo().run()}
        >
          <HugeiconsIcon icon={RedoIcon} size={14} />
        </ToolButton>
      </div>

      <input
        accept={`${UPLOAD_ACCEPT},${MARKDOWN_ACCEPT}`}
        className="hidden"
        multiple
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          // Reset so choosing the same file twice still fires a change.
          e.target.value = "";
          // One after another, so they land in the order chosen.
          void uploadAll(files);
        }}
        ref={fileInputRef}
        type="file"
      />

      {isPicking ? (
        <AssetPicker
          onChoose={(url, alt, kind) => {
            // A clip becomes a video node and a picture an image: the same
            // choice ItemMedia makes on the board, for the same reason.
            if (kind === "video") {
              editor
                .chain()
                .focus()
                .insertContent({
                  attrs: { src: url, title: alt },
                  type: "pageVideo",
                })
                .run();
              return;
            }
            // The same insertion the upload path uses, so a picture from the
            // library carries the width and alignment attributes the editor's
            // image controls expect — inserting a bare <img> would leave those
            // buttons doing nothing on it.
            editor.chain().focus().setImage({ alt, src: url }).run();
          }}
          onClose={() => setIsPicking(false)}
        />
      ) : null}

      {isFraming ? (
        <FramePicker editor={editor} onClose={() => setIsFraming(false)} />
      ) : null}

      {/* Only while an image is selected: these controls are meaningless
          otherwise, and a permanently visible row of them implies they apply to
          whatever the cursor is in. */}
      <MediaToolbar editor={editor} state={toolbar} />

      <EditorContent className="cms-editor" editor={editor} />
      <SlashMenu
        editor={editor}
        items={[
          {
            keywords: "h2 title",
            label: "Heading",
            run: (e) => e.chain().focus().setHeading({ level: 2 }).run(),
          },
          {
            keywords: "h3",
            label: "Subheading",
            run: (e) => e.chain().focus().setHeading({ level: 3 }).run(),
          },
          {
            keywords: "text p",
            label: "Paragraph",
            run: (e) => e.chain().focus().setParagraph().run(),
          },
          {
            keywords: "ul bullets",
            label: "Bulleted list",
            run: (e) => e.chain().focus().toggleBulletList().run(),
          },
          {
            keywords: "ol numbers",
            label: "Numbered list",
            run: (e) => e.chain().focus().toggleOrderedList().run(),
          },
          {
            keywords: "blockquote",
            label: "Quote",
            run: (e) => e.chain().focus().toggleBlockquote().run(),
          },
          {
            keywords: "code pre snippet",
            label: "Code block",
            run: (e) => e.chain().focus().toggleCodeBlock().run(),
          },
          {
            keywords: "hr rule line",
            label: "Divider",
            run: (e) => e.chain().focus().setHorizontalRule().run(),
          },
          {
            keywords: "image picture video clip file markdown md",
            label: "Upload pictures, clips or Markdown",
            run: () => fileInputRef.current?.click(),
          },
          {
            keywords: "image picture library",
            label: "From your pictures",
            run: () => setIsPicking(true),
          },
          {
            keywords: "board frame design",
            label: "Insert a canvas frame",
            run: () => setIsFraming(true),
          },
        ]}
      />
    </div>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-4 w-px bg-white/10" />;
}

function ToolButton({
  label,
  isActive,
  onClick,
  children,
}: {
  editor: Editor;
  label: string;
  isActive: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      aria-label={label}
      aria-pressed={isActive}
      className={`flex size-8 items-center justify-center rounded-inner transition-colors ${
        isActive
          ? "bg-white/10 text-white"
          : "text-white/90 hover:bg-white/6 hover:text-white"
      }`}
      onClick={onClick}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}
