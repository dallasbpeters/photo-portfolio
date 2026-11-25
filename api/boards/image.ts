import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getSql } from "../_lib/db.js";
import { type ItemImageRow, itemImageUrl } from "../_lib/itemImage.js";

/**
 * GET /i/<item id> (rewritten here): a board item's picture, at a link that
 * stays the same while the picture changes, to put anywhere — a site, an
 * email, a slide, another tool.
 *
 * It redirects to where the picture is stored, so the file is served from
 * there and the link is free to keep following the item: regenerate it, pick
 * another version, redraw the frame, and every place the link is used shows
 * the new picture within a few minutes.
 *
 * No sign-in, as an image tag can't send one. The item's id is the key: a
 * random 128-bit id that only someone who was given the link can know.
 */

const FILE_ENDING = /\.[a-z0-9]+$/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    return res.status(405).json({ error: "Method not allowed" });
  }
  // A file ending is allowed (/i/<id>.png), for tools that want one.
  const id = String(req.query.item ?? "").replace(FILE_ENDING, "");
  if (!UUID.test(id)) {
    return res.status(404).json({ error: "No such image" });
  }
  const rows = (await getSql()`
    SELECT i.kind, i.node_type, i.image_url, i.config, i.result,
           p.url AS photo_url
    FROM board_items i
    LEFT JOIN photos p ON p.id = i.photo_id
    WHERE i.id = ${id}
    LIMIT 1
  `) as ItemImageRow[];
  const url = rows[0] ? itemImageUrl(rows[0]) : null;
  if (!url) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(404).json({ error: "This item has no picture" });
  }
  // Short, so a changed picture shows soon; long enough to spare the database.
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Location", url);
  return res.status(302).end();
}
