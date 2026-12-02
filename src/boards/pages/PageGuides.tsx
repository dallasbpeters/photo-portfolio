import type { PageBox } from "../../../config/pageDesign.js";
import type { Guides } from "../geometry/alignmentGuides";
import { HAIRLINE } from "./measureGeometry";

/**
 * What a drag on the page lines up with: the alignment lines, the equal
 * gaps it has snapped to (Figma's matched-spacing bars, each with its
 * size), and with ⌥ held on a move, where the original stays while its
 * copy is dragged.
 */
export function PageGuides({
  guides,
  page,
  source,
}: {
  guides: Guides;
  page: { height: number; width: number };
  /** The original under an ⌥-drag, which stays put. */
  source?: PageBox;
}) {
  if (
    !(
      guides.vertical.length ||
      guides.horizontal.length ||
      guides.spacing.length ||
      source
    )
  ) {
    return null;
  }
  return (
    <div
      aria-hidden
      className="page-builder__guides page-builder__spacing"
      style={{ height: page.height, width: page.width }}
    >
      {source ? (
        <span
          className="page-builder__source"
          style={{
            height: source.height,
            left: source.x,
            top: source.y,
            width: source.width,
          }}
        />
      ) : null}
      {guides.vertical.map((guide) => (
        <span
          className="page-builder__guide"
          key={`v${guide.position}-${guide.from}`}
          style={{
            height: guide.to - guide.from,
            left: guide.position,
            top: guide.from,
            width: HAIRLINE,
          }}
        />
      ))}
      {guides.horizontal.map((guide) => (
        <span
          className="page-builder__guide"
          key={`h${guide.position}-${guide.from}`}
          style={{
            height: HAIRLINE,
            left: guide.from,
            top: guide.position,
            width: guide.to - guide.from,
          }}
        />
      ))}
      {guides.spacing.flatMap((spacing) =>
        spacing.spans.map((span) => (
          <span
            className="page-builder__measure-line"
            key={`${spacing.axis}${spacing.cross}-${span.from}`}
            style={
              spacing.axis === "x"
                ? {
                    height: HAIRLINE,
                    left: span.from,
                    top: spacing.cross,
                    width: span.to - span.from,
                  }
                : {
                    height: span.to - span.from,
                    left: spacing.cross,
                    top: span.from,
                    width: HAIRLINE,
                  }
            }
          >
            <span className="page-builder__measure-value">
              {Math.round(spacing.gap)}
            </span>
          </span>
        ))
      )}
    </div>
  );
}
