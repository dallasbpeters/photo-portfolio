import { useEffect, useId, useState } from "react";
import { isCmsHref, isPageHref } from "../../../config/cmsLinks.js";
import { cleanHref } from "../../../config/conceptLink.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { SiteLinkSelect } from "../../boards/pages/cms/SiteLinkSelect";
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
/** A page or CMS item link shows in its own picker, not as an address here. */
const picked = (href?: string) => isCmsHref(href) || isPageHref(href);
const typed = (href?: string) => (picked(href) ? "" : (href ?? ""));

export function ConceptLinkField({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Partial<ReviewConceptElement>) => void;
}) {
  const tabId = useId();
  const [draft, setDraft] = useState(typed(element.href));
  useEffect(() => setDraft(typed(element.href)), [element.href]);
  if (!LINKABLE.has(element.kind)) {
    return null;
  }
  const valid = draft.trim() === "" || cleanHref(draft) !== "";
  const commit = () => {
    const href = cleanHref(draft);
    if (draft.trim() === "" && picked(element.href)) {
      return;
    }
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
      <SiteLinkSelect
        onChange={(href) => {
          setDraft("");
          onChange({ href: href ?? undefined });
        }}
        value={element.href}
      />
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
