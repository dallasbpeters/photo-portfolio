import { isHiddenAt, isPlacedAt } from "../../../config/pageBreakpointEdit.js";
import {
  type ElementKey,
  overriddenKeys,
  type StackKey,
} from "../../../config/pageBreakpointStyle.js";
import { PageNumber } from "./PageFields";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

const NAMES = { phone: "phone", tablet: "tablet" } as const;

/** What each setting is called in the inspector, for the list of overrides. */
const LABELS: Record<ElementKey | StackKey, string> = {
  align: "alignment",
  clip: "clipping",
  columnMin: "column width",
  columns: "columns",
  fill: "fill",
  flex: "flex sizing",
  fontSize: "type size",
  fontWeight: "weight",
  full: "full width",
  gap: "gap",
  gridPlacement: "grid placement",
  justify: "distribution",
  layout: "direction",
  layoutItem: "width and height",
  lineHeight: "line height",
  paddingBottom: "padding",
  paddingLeft: "padding",
  paddingRight: "padding",
  paddingTop: "padding",
  paddingX: "padding",
  paddingY: "padding",
  rowGap: "row gap",
  rowHeight: "row height",
  rows: "rows",
  wrap: "wrap",
};

/** The page's height at a narrow width, which follows desktop until set. */
export function PageBreakpointHeight({ editor }: { editor: Editor }) {
  const { atBreakpoint, layout, page } = editor;
  if (!atBreakpoint) {
    return null;
  }
  const own = page.breakpoints?.[atBreakpoint.at]?.height ?? null;
  return (
    <>
      <p className="page-builder__hint">
        The {NAMES[atBreakpoint.at]} layout is {layout.width} wide. Words and
        styles are shared with desktop; placement and height are its own.
      </p>
      <PageNumber
        label={`Page height on ${NAMES[atBreakpoint.at]}`}
        min={200}
        onChange={(height) => atBreakpoint.setHeight(height)}
        value={layout.height}
      />
      {own === null ? null : (
        <button
          className="page-builder__button"
          onClick={() => atBreakpoint.setHeight(null)}
          type="button"
        >
          Use desktop height
        </button>
      )}
    </>
  );
}

/** Show or hide the selected layer at this width, or put it back where
 * desktop has it. A layer inside a stack shows and hides with its stack. */
export function PageBreakpointLayer({ editor }: { editor: Editor }) {
  const { atBreakpoint, element, elements, page } = editor;
  if (!(atBreakpoint && element)) {
    return null;
  }
  const root = elements.some((el) => el.id === element.id);
  const name = NAMES[atBreakpoint.at];
  const hidden = isHiddenAt(page, atBreakpoint.at, element.id);
  const own = [
    ...new Set(
      overriddenKeys(
        page.breakpoints?.[atBreakpoint.at]?.styles?.[element.id]
      ).map((key) => LABELS[key])
    ),
  ];
  return (
    <PageSection title={`On ${name}`}>
      <p className="page-builder__hint">
        {hidden
          ? `Hidden on ${name}. It still shows on desktop.`
          : `Moving, resizing or restyling it here changes ${name} only.`}
      </p>
      {own.length > 0 && !hidden ? (
        <p className="page-builder__hint">
          Set for {name}: {own.join(", ")}.
        </p>
      ) : null}
      <div className="page-builder__row">
        {root ? (
          <button
            aria-pressed={hidden}
            className="page-builder__button"
            onClick={() => atBreakpoint.hide(element.id, !hidden)}
            type="button"
          >
            {hidden ? `Show on ${name}` : `Hide on ${name}`}
          </button>
        ) : null}
        <button
          className="page-builder__button"
          disabled={hidden || !isPlacedAt(page, atBreakpoint.at, element.id)}
          onClick={() => atBreakpoint.reset(element.id)}
          type="button"
        >
          Match desktop
        </button>
      </div>
    </PageSection>
  );
}
