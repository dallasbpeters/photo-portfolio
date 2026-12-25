import { HugeiconsIcon } from "@hugeicons/react";
import TextAlignCenterIcon from "@hugeicons-pro/core-stroke-standard/TextAlignCenterIcon";
import TextAlignLeftIcon from "@hugeicons-pro/core-stroke-standard/TextAlignLeftIcon";
import TextAlignRightIcon from "@hugeicons-pro/core-stroke-standard/TextAlignRightIcon";
import { type Editor, useEditorState } from "@tiptap/react";
import { OptionSelect } from "../components/ui/option-select";
import type { ImageAlign } from "./imageAttributes";
import { IMAGE_WIDTHS } from "./imageAttributes";
import "../styles/adminChrome.css";
import "./MediaToolbar.css";

/**
 * The row that appears when a picture or a clip is selected.
 *
 * Its own file because PageEditor was at the size ceiling and this is the half
 * that grows: every media attribute needs a control, and a node that declares
 * one with nothing to set it is a setting that exists only in the database.
 * Video was exactly that — `pageVideo` has carried `align` and `width` since it
 * was written, and no toolbar has ever offered them.
 *
 * One component for both because the two rows are the same row: a clip is laid
 * out in a page the way a photograph is, and giving them separate vocabularies
 * would be two things to keep in step for no reader's benefit.
 */

const ALIGNMENTS = [
  ["left", TextAlignLeftIcon],
  ["center", TextAlignCenterIcon],
  ["right", TextAlignRightIcon],
] as const;

export interface MediaToolbarState {
  imageAlign: ImageAlign | null;
  imageAlt: string;
  imageWidth: number | null;
  /** The caret is in a code block: the row offers its language. */
  isCodeBlock?: boolean;
  isImage: boolean;
  isVideo: boolean;
  videoAlign: ImageAlign | null;
  videoControls: boolean;
  videoWidth: number | null;
}

function ToolButton({
  children,
  isActive,
  label,
  onClick,
}: {
  children: React.ReactNode;
  isActive: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      aria-pressed={isActive}
      className={`media-toolbar__button ${
        isActive ? "media-toolbar__button--on" : ""
      }`}
      onClick={onClick}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}

function Row({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <div className="media-toolbar">
      <span className="media-toolbar__group-label">{label}</span>
      {children}
    </div>
  );
}

/**
 * The languages a code block can name. "Guess" leaves it to the highlighter,
 * which can guess wrong on a short block: two shell commands read as CSS.
 */
const CODE_LANGUAGES = [
  { label: "Guess", value: "auto" },
  { label: "Shell (bash, zsh)", value: "bash" },
  { label: "HTML", value: "xml" },
  { label: "CSS", value: "css" },
  { label: "JavaScript", value: "javascript" },
  { label: "TypeScript", value: "typescript" },
  { label: "JSON", value: "json" },
  { label: "Markdown", value: "markdown" },
  { label: "Python", value: "python" },
  { label: "Ruby", value: "ruby" },
  { label: "SQL", value: "sql" },
  { label: "YAML", value: "yaml" },
  { label: "Plain text", value: "plaintext" },
];

/** The code block's language, read on its own so a change shows at once. */
function CodeLanguageRow({ editor }: { editor: Editor }) {
  const language = useEditorState({
    editor,
    selector: ({ editor: e }) => e.getAttributes("codeBlock").language ?? null,
  });
  // "sh", "zsh" or "html" from a pasted fence: shown as the entry it is.
  const aliases: Record<string, string> = {
    html: "xml",
    sh: "bash",
    shell: "bash",
    zsh: "bash",
  };
  const value = language ? (aliases[language] ?? language) : "auto";
  const known = CODE_LANGUAGES.some((option) => option.value === value);
  return (
    <Row label="Code">
      <OptionSelect
        aria-label="Code language"
        onValueChange={(next) =>
          editor
            .chain()
            .focus()
            .updateAttributes("codeBlock", {
              language: next === "auto" ? null : next,
            })
            .run()
        }
        options={
          known
            ? CODE_LANGUAGES
            : [...CODE_LANGUAGES, { label: String(language), value }]
        }
        size="sm"
        value={value}
      />
    </Row>
  );
}

/** Alignment and width, which mean the same thing on both node types. */
function Layout({
  align,
  editor,
  node,
  width,
}: {
  align: ImageAlign | null;
  editor: Editor;
  node: "image" | "pageVideo";
  width: number | null;
}) {
  const set = (attrs: Record<string, unknown>) =>
    editor.chain().focus().updateAttributes(node, attrs).run();

  return (
    <>
      {ALIGNMENTS.map(([value, icon]) => (
        <ToolButton
          isActive={align === value}
          key={value}
          label={`Align ${value}`}
          onClick={() => set({ align: value })}
        >
          <HugeiconsIcon icon={icon} size={14} />
        </ToolButton>
      ))}

      <span aria-hidden className="admin-divider" />

      {IMAGE_WIDTHS.map((value) => (
        <ToolButton
          isActive={width === value}
          key={value}
          label={`Width ${value}%`}
          onClick={() => set({ width: value })}
        >
          <span className="media-toolbar__value">{value}%</span>
        </ToolButton>
      ))}
    </>
  );
}

export function MediaToolbar({
  editor,
  state,
}: {
  editor: Editor;
  state: MediaToolbarState;
}) {
  if (state.isImage) {
    return (
      <Row label="Image">
        <Layout
          align={state.imageAlign}
          editor={editor}
          node="image"
          width={state.imageWidth}
        />

        {/* The page prints this under the photograph, so it needs to be typed
            rather than inherited from the upload. On its own line because a
            caption is a sentence, not a toggle. */}
        <label className="media-toolbar__caption-row">
          <span className="media-toolbar__field-label">Caption</span>
          <input
            className="media-toolbar__input"
            onChange={(e) =>
              editor
                .chain()
                .focus()
                .updateAttributes("image", { alt: e.target.value })
                .run()
            }
            placeholder="Describe the photograph — shown beneath it, and read aloud to anyone who cannot see it"
            value={state.imageAlt}
          />
        </label>
      </Row>
    );
  }

  if (state.isCodeBlock) {
    return <CodeLanguageRow editor={editor} />;
  }

  if (!state.isVideo) {
    return null;
  }

  return (
    <Row label="Video">
      <Layout
        align={state.videoAlign}
        editor={editor}
        node="pageVideo"
        width={state.videoWidth}
      />

      <span aria-hidden className="admin-divider" />

      {/* Labelled by what the reader gets, not by what pressing it does — the
          two are opposite, and a button that says "Hide controls" while the
          controls are already hidden is the usual way that goes wrong. */}
      <ToolButton
        isActive={state.videoControls}
        label={
          state.videoControls
            ? "Controls shown — press to hide"
            : "Controls hidden — press to show"
        }
        onClick={() =>
          editor
            .chain()
            .focus()
            .updateAttributes("pageVideo", { controls: !state.videoControls })
            .run()
        }
      >
        <span className="media-toolbar__value">
          {state.videoControls ? "Controls" : "Bare"}
        </span>
      </ToolButton>
    </Row>
  );
}
