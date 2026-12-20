import { useContext } from "react";
import type { ConceptStyleProp } from "../../../config/conceptStyle.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { CmsWordsBound } from "./CmsWordsBound";
import { CmsWords } from "./elementExtras";
import { ReviewConceptContentField } from "./ReviewConceptContentField";

/**
 * A layer's own words in its Content group: typed here, unless the CMS
 * fills them (the page builder), when they show where they come from.
 */
export function EditableContent({
  canEditProp,
  element,
  onChange,
}: {
  canEditProp: (prop: ConceptStyleProp) => boolean;
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  const titled = element.kind === "card" || element.kind === "alert";
  const showCardTitle = titled && (canEditProp("title") || canEditProp("text"));
  const showCardBody = titled && (canEditProp("body") || canEditProp("text"));
  const fromCms = useContext(CmsWords)?.(element.id) ?? {};
  const title = showCardTitle && !fromCms.title && !fromCms.text;
  const body = showCardBody && !fromCms.body && !fromCms.text;
  let showText = canEditProp("text") && !fromCms.text;
  if (titled) {
    showText = title || body;
  } else if (element.kind === "panel") {
    showText = canEditProp("headerText");
  }
  return (
    <>
      <CmsWordsBound from={fromCms} titled={titled} />
      {showText ? (
        <ReviewConceptContentField
          element={element}
          onChange={onChange}
          showBody={body}
          showTitle={title}
          showWords={canEditProp("wordStyles")}
        />
      ) : null}
    </>
  );
}
