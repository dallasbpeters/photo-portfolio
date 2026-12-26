import type { ClientHome } from "../../config/clientBrand";

export type SectionId =
  | "overview"
  | "create"
  | "library"
  | "deliverables"
  | "logo-selection";

type Brand = ClientHome["brands"][number];

/** Keep the client destinations stable, even when a section is empty. */
export const sectionsOf = (
  home: ClientHome,
  brand: Brand | undefined
): SectionId[] => [
  "overview",
  "library",
  ...(brand ? (["logo-selection"] as const) : []),
  ...(brand || home.recipes > 0 ? (["create"] as const) : []),
  ...(brand ? (["deliverables"] as const) : []),
];

/** Section names in links sent before the area was rearranged. */
const LEGACY_SECTIONS: Record<string, SectionId> = {
  brand: "overview",
  files: "library",
  slides: "deliverables",
  social: "deliverables",
  stationery: "deliverables",
};

const LEGACY_DELIVERABLES: Record<string, string> = {
  slides: "slides",
  social: "social",
  stationery: "stationery",
};

export interface ClientLocation {
  deliverable: string;
  libraryView: string;
  section: SectionId;
}

/** Where an address lands, old links included. */
export const resolveLocation = (
  search: URLSearchParams,
  sections: readonly SectionId[]
): ClientLocation => {
  // With no brand there is no overview to speak of: their recipes come first.
  const home =
    sections.includes("create") && !sections.includes("deliverables")
      ? "create"
      : "overview";
  const asked = search.get("section") ?? home;
  const named = (sections as readonly string[]).includes(asked)
    ? (asked as SectionId)
    : LEGACY_SECTIONS[asked];
  return {
    deliverable:
      search.get("deliverable") ?? LEGACY_DELIVERABLES[asked] ?? "social",
    // An old `?section=library` link meant the approval board, now "Review".
    libraryView:
      search.get("libraryView") ?? (asked === "library" ? "review" : "browse"),
    section: named && sections.includes(named) ? named : home,
  };
};

/**
 * The client area's addresses (app/shared): each part a page of its own.
 *
 *   /shared/<brand>                       overview
 *   /shared/<brand>/library[/review]      the brand's files, or the review board
 *   /shared/<brand>/logos                 logo selection
 *   /shared/<brand>/create                picture tools and recipes
 *   /shared/<brand>/deliverables[/<kind>] finished designs, by kind
 *
 * With no brand shared: /shared, /shared/library and /shared/create.
 */
export interface ClientPlace {
  brand?: string | null;
  deliverable?: string | null;
  libraryView?: string | null;
  section: SectionId;
}

const SECTION_PATHS: Record<SectionId, string> = {
  create: "create",
  deliverables: "deliverables",
  library: "library",
  "logo-selection": "logos",
  overview: "",
};

export const clientHref = ({
  brand,
  deliverable,
  libraryView,
  section,
}: ClientPlace): string => {
  const parts = ["/shared"];
  if (brand) {
    parts.push(encodeURIComponent(brand));
  }
  const at = SECTION_PATHS[section];
  if (at) {
    parts.push(at);
  }
  if (section === "deliverables" && brand && deliverable) {
    parts.push(encodeURIComponent(deliverable));
  }
  if (section === "library" && libraryView === "review") {
    parts.push("review");
  }
  return parts.join("/");
};

/** The section a path segment names, or undefined. */
export const sectionOfPath = (
  segment: string | undefined
): SectionId | undefined =>
  (Object.keys(SECTION_PATHS) as SectionId[]).find(
    (id) => SECTION_PATHS[id] === (segment ?? "")
  );

/**
 * Where an old `/shared?kit=…&section=…` link (emails sent before the area
 * had addresses of its own) now lives, or null when the address has none of
 * those parts. A kit the client cannot see falls back to their first brand.
 */
export const legacyClientHref = (
  search: URLSearchParams,
  home: ClientHome
): string | null => {
  if (
    !["kit", "section", "deliverable", "libraryView"].some((k) => search.has(k))
  ) {
    return null;
  }
  const asked = search.get("kit");
  const brand = home.brands.find((one) => one.id === asked) ?? home.brands[0];
  const place = resolveLocation(search, sectionsOf(home, brand));
  return clientHref({
    brand: brand?.id,
    // Only a kind the link named: a plain "deliverables" link opens the list.
    deliverable:
      place.section === "deliverables"
        ? (search.get("deliverable") ??
          LEGACY_DELIVERABLES[search.get("section") ?? ""] ??
          null)
        : null,
    libraryView: place.libraryView,
    section: place.section,
  });
};
