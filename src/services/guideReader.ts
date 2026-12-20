import { apiBase, jsonHeaders } from "./portfolioService";

/**
 * Who is reading a brand guide without being the admin, and where its parts
 * come from then. The guide draws from boards and collections, which are the
 * admin's: a reader gets them through the guide's own route, which serves
 * only what the guide shows.
 *
 *   public  anyone, for a kit switched to public (api/_lib/publicGuide.ts)
 *   client  signed in, for a kit shared with them (api/_lib/clientBrands.ts)
 */
export type GuideReader =
  | { id: string; kind: "client" }
  | { kind: "public"; slug: string };

let current: GuideReader | null = null;

/** Set by the page as it draws (useGuideKit); null for the admin. */
export const setGuideReader = (reader: GuideReader | null) => {
  current = reader;
};

export const guideReader = () => current;

/** One part of the guide: "", "board=<id>" or "collection=1". */
export const fetchGuidePart = (
  reader: GuideReader,
  part = ""
): Promise<Response> => {
  const more = part ? `&${part}` : "";
  return reader.kind === "public"
    ? fetch(
        `${apiBase()}/api/brand-kits?guide=${encodeURIComponent(reader.slug)}${more}`
      )
    : fetch(
        `${apiBase()}/api/collections?portal=brand&kit=${encodeURIComponent(reader.id)}${more}`,
        { headers: jsonHeaders() }
      );
};
