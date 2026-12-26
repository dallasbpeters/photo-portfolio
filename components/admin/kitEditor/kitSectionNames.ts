/**
 * A brand kit's pages, by address and name: plain data, so a server page can
 * check an address without loading the editors (kitSections.tsx holds what
 * each page shows, in the same order).
 */
export const KIT_SECTION_NAMES = [
  { slug: "", title: "Overview" },
  { slug: "logos", title: "Logos" },
  { slug: "color", title: "Color" },
  { slug: "type", title: "Type" },
  { slug: "look", title: "Look and icons" },
  { slug: "components", title: "Components" },
  { slug: "motion", title: "Motion and sound" },
  { slug: "voice", title: "Voice" },
  { slug: "deliverables", title: "Deliverables" },
  { slug: "accessibility", title: "Accessibility" },
  { slug: "library", title: "Library and sources" },
] as const;

/** The name of a kit page, or undefined when there is no such page. */
export const kitSectionTitle = (slug: string): string | undefined =>
  KIT_SECTION_NAMES.find((one) => one.slug === slug)?.title;

/** A kit page's address. */
export const kitHref = (kitId: string, slug = ""): string =>
  `/admin/brand-kits/${encodeURIComponent(kitId)}${slug ? `/${slug}` : ""}`;
