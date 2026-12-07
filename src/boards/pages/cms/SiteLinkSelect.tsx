import { cmsHref, isCmsHref, isPageHref } from "../../../../config/cmsLinks.js";
import { pageLabel, useBoardPages } from "../BoardPages";
import { PageSelect } from "../PageFields";
import { itemLinkOptions } from "./cmsEdit";
import { useSiteCms } from "./SiteCms";

/**
 * A link to somewhere on the site, picked: one of the board's pages
 * (`page:<slug>`) or a CMS item's own page (`cms:<id>`), both put in as
 * the address where the page is drawn (config/cmsLinks.ts). Nothing when
 * the board has neither.
 */

const NONE = "__none";

/** The board's pages as link choices, valued `page:<slug>`. */
export const usePageLinkOptions = (): { label: string; value: string }[] =>
  useBoardPages().map((page) => ({
    label: `Page: ${pageLabel(page)}`,
    value: `page:${page.slug}`,
  }));

export function SiteLinkSelect({
  label = "Or a page or CMS item",
  onChange,
  value,
}: {
  label?: string;
  /** The picked href, or null for none. */
  onChange: (href: string | null) => void;
  /** The current href; only a page or CMS item link shows as picked. */
  value: string | undefined;
}) {
  const pages = usePageLinkOptions();
  const items = itemLinkOptions(useSiteCms()?.content).map((option) => ({
    ...option,
    value: cmsHref(option.value.slice(5)),
  }));
  if (pages.length + items.length === 0) {
    return null;
  }
  const picked = isCmsHref(value) || isPageHref(value) ? value : NONE;
  return (
    <PageSelect
      label={label}
      onChange={(href) => onChange(href === NONE ? null : href)}
      options={[{ label: "None", value: NONE }, ...pages, ...items]}
      value={picked}
    />
  );
}
