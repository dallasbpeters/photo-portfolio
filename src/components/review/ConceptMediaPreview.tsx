import { ImageIcon } from "lucide-react";
import type { CSSProperties } from "react";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";

/** The brand's logo at its height, or a stand-in until one is chosen. */
export function LogoPreview({
  element,
  style,
}: {
  element: ReviewConceptElement;
  style: CSSProperties;
}) {
  const height = element.logoHeight ?? 32;
  return element.logoUrl ? (
    <img
      alt="Logo"
      className="concept-logo"
      height={height}
      src={element.logoUrl}
      style={{ ...style, height, width: "auto" }}
      width={height * 3}
    />
  ) : (
    <span
      className="concept-logo concept-logo--empty"
      style={{ ...style, height, minWidth: height * 3 }}
    >
      Logo
    </span>
  );
}

/**
 * A picture filling its layer, cropped or fitted by its fit. Until one is
 * chosen it is an empty frame, so the layer can be placed and sized first.
 */
export function ImagePreview({
  element,
  style,
}: {
  element: ReviewConceptElement;
  style: CSSProperties;
}) {
  const fitted = { ...style, objectFit: element.imageFit ?? "cover" };
  return element.imageUrl ? (
    <img
      alt={element.imageAlt ?? ""}
      className="concept-image"
      decoding="async"
      // Nominal: the layer's box sizes it (.concept-image).
      height={480}
      loading="lazy"
      src={element.imageUrl}
      style={fitted}
      width={640}
    />
  ) : (
    <span className="concept-image concept-image--empty" style={style}>
      <ImageIcon aria-hidden size={20} strokeWidth={1.5} />
    </span>
  );
}
