import { useEffect, useId, useState } from "react";
import { cleanHref } from "../../../config/conceptLink.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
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
  const [draft, setDraft] = useState(element.href ?? "");
  useEffect(() => setDraft(element.href ?? ""), [element.href]);
  if (!LINKABLE.has(element.kind)) {
    return null;
  }
  const valid = draft.trim() === "" || cleanHref(draft) !== "";
  const commit = () => {
    const href = cleanHref(draft);
    if (draft.trim() === "") {
      onChange({ href: undefined, newTab: undefined });
    } else if (href) {
      onChange({ href });
    }
  };
  return (
    <>
      <ConceptField label="Link" wide>
        <Input
          aria-invalid={!valid}
          aria-label="Link"
          onBlur={commit}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
          placeholder="https://…, /page or #section"
          size="sm"
          value={draft}
        />
      </ConceptField>
      {valid ? null : (
        <p className="review-concepts__hint">
          Use a web address, a page path like /about, or #section.
        </p>
      )}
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
