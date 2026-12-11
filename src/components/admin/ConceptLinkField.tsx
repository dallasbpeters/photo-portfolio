import { useId } from "react";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { LinkPicker } from "../../boards/pages/cms/LinkPicker";
import { Checkbox } from "../ui/checkbox";
import { ConceptField } from "./ConceptControls";

/** The kinds a visitor can click through: a button, a link, a badge, text. */
export const LINKABLE = new Set<ReviewConceptElement["kind"]>([
  "badge",
  "button",
  "link",
  "tag",
  "text",
]);

/**
 * Where a component goes when clicked: a web address, a page path such as
 * /about, an anchor on the page such as #mission, or mailto: and tel:.
 */

export function ConceptLinkField({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  const tabId = useId();
  if (!LINKABLE.has(element.kind)) {
    return null;
  }
  return (
    <>
      <ConceptField label="Link" wide>
        {/* Pages and CMS items to search, or an address, as Framer's. */}
        <LinkPicker
          label="Link"
          onChange={(href) =>
            onChange(href ? { href } : { href: undefined, newTab: undefined })
          }
          value={element.href}
        />
      </ConceptField>
      {element.href ? (
        <label className="review-concepts__check" htmlFor={tabId}>
          <Checkbox
            checked={element.newTab === true}
            id={tabId}
            onChange={(event) =>
              onChange({ newTab: event.target.checked ? true : undefined })
            }
          />
          <span>Open in a new tab</span>
        </label>
      ) : null}
    </>
  );
}
