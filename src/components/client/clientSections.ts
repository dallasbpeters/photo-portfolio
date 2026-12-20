import type { ClientHome } from "../../../config/clientBrand";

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
