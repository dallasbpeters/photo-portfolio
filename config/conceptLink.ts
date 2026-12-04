/**
 * Where a component goes when clicked: a button, link, badge or line of text
 * in a slot, which the page's own link list (page.links) can't reach. Only
 * web, mail and phone addresses, a page path or an anchor on the page.
 */

const MAX_HREF = 2000;
const ANCHOR = /^#[\w-]{1,80}$/;
const PATH = /^\/(?!\/)[^\s<>"]{0,1999}$/;

export const cleanHref = (value: unknown): string => {
  if (typeof value !== "string") {
    return "";
  }
  const href = value.trim().slice(0, MAX_HREF);
  if (ANCHOR.test(href) || PATH.test(href)) {
    return href;
  }
  try {
    const url = new URL(href);
    return ["http:", "https:", "mailto:", "tel:"].includes(url.protocol)
      ? url.href
      : "";
  } catch {
    return "";
  }
};

/** A component's link, kept only when it is a safe address. */
export const cleanElementLink = (raw: {
  href?: unknown;
  newTab?: unknown;
}): { href?: string; newTab?: true } => {
  const href = cleanHref(raw.href);
  if (!href) {
    return {};
  }
  return raw.newTab === true ? { href, newTab: true } : { href };
};
