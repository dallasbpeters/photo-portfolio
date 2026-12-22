import type { VercelResponse } from "@vercel/node";
import type { getSql } from "./db.js";
import { publicGuideKit } from "./publicGuide.js";

/**
 * Just a public guide's logos, for a page on another site that shows them
 * (a Framer logo switcher, say): `/api/brand-kits?guide=<slug>&logos=1`.
 * Each logo's label and file, in the kit's order, so renaming or adding a logo
 * in the kit shows up there on the next load with nothing to change on that
 * page.
 */

type Sql = ReturnType<typeof getSql>;

interface PublicLogos {
  logos: { label: string; url: string }[];
  name: string;
}

export const publicGuideLogos = async (
  sql: Sql,
  param: string
): Promise<PublicLogos | null> => {
  const kit = await publicGuideKit(sql, param);
  if (!kit) {
    return null;
  }
  return {
    logos: kit.resolvedDoc.logos.map(({ label, url }) => ({ label, url })),
    name: kit.name,
  };
};

/**
 * Readable from any site: the logos are public already, and the pages that
 * show them (a client's Framer site) aren't on the CORS list. No cookies or
 * sign-in go with it.
 */
export async function handlePublicGuideLogos(
  sql: Sql,
  param: string,
  res: VercelResponse
) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.removeHeader("Vary");
  const logos = await publicGuideLogos(sql, param);
  if (!logos) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(404).json({ error: "This brand guide isn't public" });
  }
  res.setHeader(
    "Cache-Control",
    "public, max-age=0, s-maxage=30, stale-while-revalidate=300"
  );
  return res.status(200).json(logos);
}
