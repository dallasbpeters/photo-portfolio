/** A CMS item's own page, by its id (config/cmsLinks.ts). */
const CMS_ITEM = /^cms:[\w:.-]{1,80}$/;
/** One of the site's pages, by its slug (config/cmsLinks.ts). */
const SITE_PAGE = /^page:[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A section's link: an anchor on the page, or a web or mail address. */
export const sectionHref = (value: string) => {
  if (value.startsWith("#")) {
    return value;
  }
  // A CMS item's own page, by its id (config/cmsLinks.ts).
  if (CMS_ITEM.test(value) || SITE_PAGE.test(value)) {
    return value;
  }
  // A path on this site: an item's own page, from the CMS.
  if (value.startsWith("/") && !value.startsWith("//")) {
    return value;
  }
  try {
    const url = new URL(value);
    return ["http:", "https:", "mailto:"].includes(url.protocol)
      ? url.href
      : "";
  } catch {
    return "";
  }
};
