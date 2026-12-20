import { ArrowLeft, Play, Plus, Trash2 } from "lucide-react";
import { type CSSProperties, useContext } from "react";
import { kitTextFontRef } from "../../../config/conceptDefaults.js";
import { MAX_CONCEPT_STEPS } from "../../../config/conceptSteps.js";
import { paletteProperties } from "../../../config/paletteBinding.js";
import { BuilderModeSwitch } from "./builderMode";
import type { useSiteCms } from "./cms/SiteCms";
import type { SanitySyncStatus } from "./cms/useSanityPageSync";
import { PageBreakpointBar } from "./PageBreakpointBar";
import { PageBrowserPreview } from "./PageBrowserPreview";
import { PageSaveContext } from "./pageSaveStatus";
import type { usePageZoom } from "./pageZoom";
import type { usePageCanvas } from "./usePageCanvas";

/** The builder's top bar: Done, breakpoints, zoom, states and preview. */
const SANITY_STATUS: Record<Exclude<SanitySyncStatus, "off">, string> = {
  error: "Sanity: not in sync",
  loading: "Sanity: reading…",
  sending: "Sanity: sending…",
  synced: "Sanity: in sync",
};

export function PageBuilderHeader({
  cms,
  editingComponent,
  editor,
  onClose,
  sanity = "off",
  title,
  zoom,
}: {
  editingComponent?: boolean;
  cms: ReturnType<typeof useSiteCms>;
  editor: ReturnType<typeof usePageCanvas>;
  onClose: () => void;
  /** The page's Sanity sync (useSanityPageSync.ts). */
  sanity?: SanitySyncStatus;
  title: string;
  zoom: ReturnType<typeof usePageZoom>;
}) {
  const saveStatus = useContext(PageSaveContext);
  const {
    addStep,
    at,
    doc,
    page,
    playing,
    removeState,
    setIndex,
    setPlaying,
    setSelected,
    steps,
  } = editor;
  return (
    <header className="page-builder__header">
      <button className="page-builder__button" onClick={onClose} type="button">
        <ArrowLeft size={15} /> Done
      </button>
      <div className="page-builder__title">
        <strong title={title}>{title}</strong>
        {saveStatus && <small role="status">{saveStatus}</small>}
        {sanity === "off" ? null : (
          <small role="status">{SANITY_STATUS[sanity]}</small>
        )}
      </div>
      <BuilderModeSwitch />
      <PageBreakpointBar editor={editor} />
      <button
        aria-label={
          zoom.zoom
            ? `Zoom ${Math.round(zoom.zoom * 100)}%: fit to window`
            : "Zoom to fit: show at 100%"
        }
        className="page-builder__button page-builder__zoom"
        onClick={() => zoom.setZoom(zoom.zoom ? null : 1)}
        title="⌘+ / ⌘− zoom, ⌘0 100%, ⇧1 fit"
        type="button"
      >
        {zoom.zoom ? `${Math.round(zoom.zoom * 100)}%` : "Fit"}
      </button>
      {editingComponent ? null : (
        <nav aria-label="Page states" className="page-builder__steps">
          {steps.map((s, i) => (
            <button
              aria-pressed={at === i}
              className="page-builder__button"
              key={s.id}
              onClick={() => {
                setIndex(i);
                setSelected(null);
                setPlaying(false);
              }}
              type="button"
            >
              State {i + 1}
            </button>
          ))}
          <button
            aria-label="Add state"
            className="page-builder__button"
            disabled={steps.length >= MAX_CONCEPT_STEPS}
            onClick={addStep}
            title="Add state"
            type="button"
          >
            <Plus size={14} />
          </button>
          {at > 0 ? (
            <button
              aria-label="Remove state"
              className="page-builder__button"
              onClick={removeState}
              title="Remove state"
              type="button"
            >
              <Trash2 size={14} />
            </button>
          ) : null}
        </nav>
      )}
      <button
        aria-pressed={playing}
        className="page-builder__button"
        onClick={() => setPlaying(!playing)}
        type="button"
      >
        <Play size={15} />
        {playing ? "Edit page" : "Preview"}
      </button>
      <PageBrowserPreview
        content={cms?.content ?? null}
        page={page}
        paletteStyle={paletteProperties(doc?.palette) as CSSProperties}
        textFontRef={kitTextFontRef(doc)}
        title={title}
      />
    </header>
  );
}
