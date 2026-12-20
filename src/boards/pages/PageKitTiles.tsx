import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import { createConceptElement } from "../../../config/conceptDefaults.js";
import { type ConceptStyle, fromStyle } from "../../../config/conceptStyle.js";
import { kindLabel } from "../../components/admin/ConceptControls";
import { ReviewConceptElementView } from "../../components/review/ReviewConceptElementView";
import { libraryDrag } from "./pageLibraryDrag";

/**
 * One kit component drawn as it is, shrunk to fit its tile and never grown:
 * a button reads at its own size, a card is scaled down to show whole.
 */
function ComponentPreviewFrame({
  doc,
  style,
}: {
  doc: BrandKitDoc | null;
  style: ConceptStyle;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  // Drawn once per component, not on every draw of the panel.
  const element = useMemo(
    () => fromStyle(createConceptElement(style.kind, doc), style),
    [doc, style]
  );
  useLayoutEffect(() => {
    const box = frame.current;
    const content = inner.current;
    if (!(box && content)) {
      return;
    }
    const fit = () => {
      const w = content.scrollWidth || 1;
      const h = content.scrollHeight || 1;
      setScale(Math.min(1, box.clientWidth / w, box.clientHeight / h));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    observer.observe(content);
    fit();
    return () => observer.disconnect();
  }, []);
  return (
    <div aria-hidden className="kit-tile__frame" inert ref={frame}>
      <div
        className="kit-tile__component"
        ref={inner}
        style={{ transform: `scale(${scale})` }}
      >
        <ReviewConceptElementView element={element} />
      </div>
    </div>
  );
}

const ComponentPreview = memo(ComponentPreviewFrame);

/**
 * Insert's Brand components: each of the kit's components as a picture of
 * itself, with its name and kind. Click one to add it, or drag it onto the
 * page; it follows the kit from then on.
 */
export function PageKitTiles({
  disabled,
  doc,
  onInsert,
  styles,
}: {
  disabled: boolean;
  doc: BrandKitDoc | null;
  onInsert: (value: string) => void;
  styles: ConceptStyle[];
}) {
  return (
    <div className="kit-tiles">
      {styles.map((style) => (
        <button
          {...libraryDrag(style.id)}
          aria-label={`Insert ${style.name} (${kindLabel(style.kind)})`}
          className="kit-tile"
          disabled={disabled}
          draggable={!disabled}
          key={style.id}
          onClick={() => onInsert(style.id)}
          title="Click to add, or drag onto the page"
          type="button"
        >
          <ComponentPreview doc={doc} style={style} />
          <strong className="kit-tile__name">{style.name}</strong>
          <span className="kit-tile__kind">{kindLabel(style.kind)}</span>
        </button>
      ))}
    </div>
  );
}
