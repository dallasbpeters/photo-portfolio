import type { VercelRequest, VercelResponse } from "@vercel/node";
import { shareCardFor } from "./_lib/shareCard.js";
import { getSite } from "./_lib/site.js";

/**
 * GET /api/share-card?path=/photo/… — what a page says about itself to a
 * link preview or a search engine: title, description, card picture,
 * JSON-LD. Each page's generateMetadata asks for it, so the card is in the
 * HTML every visitor and every crawler receives.
 *
 * Public by nature: it describes only what the page itself shows to anyone
 * with its address. A lookup that fails answers with the site's own card.
 */
const PAGE_PATH = /^\/(?!\/)[^?#]*$/;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const path = typeof req.query.path === "string" ? req.query.path : "/";
  if (!PAGE_PATH.test(path)) {
    return res.status(400).json({ error: "path must be a page on this site" });
  }
  const origin = `https://${req.headers["x-forwarded-host"] ?? req.headers.host ?? getSite().domain}`;
  const result = await shareCardFor(path, origin);
  res.setHeader(
    "Cache-Control",
    "public, max-age=300, stale-while-revalidate=3600"
  );
  return res.status(200).json(result);
}
