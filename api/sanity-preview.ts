import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@sanity/client";
import { validatePreviewUrl } from "@sanity/preview-url-secret";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { pageDesignOf } from "../config/pageDesign.js";
import { sitePageId } from "../config/sanityPage.js";
import {
  type PreviewTarget,
  pageForSlug,
} from "../config/sanityPreviewSlug.js";
import { loadKit } from "./_lib/brandKitStore.js";
import { getSql } from "./_lib/db.js";
import { sanityQuery, writeConfig } from "./_lib/sanityPages.js";

/**
 * Sanity Presentation's preview of a site page (app/spa-pages/SanityPreviewPage).
 *
 *   GET ?action=enable&sanity-preview-secret=…&sanity-preview-pathname=…
 *       Presentation opens this first. The secret is checked with Sanity;
 *       when it holds, the preview page is opened with a signed pass.
 *   GET ?page=<slug>&pass=<pass>, or ?board=<id>&frame=<id>&pass=<pass>
 *       The page's design, its Sanity document with drafts, and its kit's
 *       palette, for the preview page to draw.
 *
 * The preview runs inside the Studio, where the admin's sign-in is out of
 * reach, so the pass is what lets it read: only someone signed in to Sanity
 * can get one, and it lasts a few hours.
 */

const PASS_HOURS = 8;
const PREVIEW_PATH = /^\/sanity-preview(\/[\w-]+){0,2}$/;
const SLUG = /^[a-z0-9-]{1,80}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const signature = (key: string, expires: string) =>
  createHmac("sha256", `sanity-preview:${key}`)
    .update(expires)
    .digest("base64url");

export const makePass = (key: string, now = Date.now()): string => {
  const expires = String(now + PASS_HOURS * 3_600_000);
  return `${expires}.${signature(key, expires)}`;
};

export const passHolds = (key: string, pass: unknown, now = Date.now()) => {
  if (typeof pass !== "string") {
    return false;
  }
  const [expires = "", sig = ""] = pass.split(".");
  const wanted = Buffer.from(signature(key, expires));
  const given = Buffer.from(sig);
  return (
    Number(expires) > now &&
    wanted.length === given.length &&
    timingSafeEqual(wanted, given)
  );
};

type Config = NonNullable<ReturnType<typeof writeConfig>>;

/** Presentation's first visit: checked with Sanity, then sent on with a pass. */
async function enable(req: VercelRequest, res: VercelResponse, config: Config) {
  const client = createClient({
    apiVersion: "2025-02-19",
    dataset: config.dataset,
    projectId: config.projectId,
    token: config.token,
    useCdn: false,
  });
  const url = `https://${req.headers.host}${req.url}`;
  const { isValid, redirectTo = "" } = await validatePreviewUrl(client, url);
  const path = redirectTo.split("?")[0] ?? "";
  if (!(isValid && PREVIEW_PATH.test(path))) {
    return res.status(401).send("This preview link has expired.");
  }
  res.setHeader(
    "Location",
    `${path}?pass=${encodeURIComponent(makePass(config.token))}`
  );
  return res.status(307).end();
}

/** The board and frame a short address (/sanity-preview/<slug>) names. */
async function pageAt(config: Config, slug: string) {
  if (!SLUG.test(slug)) {
    return { board: "", frame: "" };
  }
  const docs = await sanityQuery(
    config,
    '*[_type == "sitePage"]{_updatedAt, boardId, frameId, home, slug, title}',
    {},
    "drafts",
    fetch
  ).catch(() => []);
  const found = pageForSlug(
    Array.isArray(docs) ? (docs as PreviewTarget[]) : [],
    slug
  );
  return { board: found?.boardId ?? "", frame: found?.frameId ?? "" };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "private, no-store");
  const config = writeConfig();
  if (!config) {
    return res.status(404).json({ error: "Sanity isn't set up for this site" });
  }
  if (req.query.action === "enable") {
    return enable(req, res, config);
  }
  if (!passHolds(config.token, req.query.pass)) {
    return res.status(401).json({ error: "Open this page from Sanity" });
  }
  const slug = String(req.query.page ?? "");
  const { board, frame } = slug
    ? await pageAt(config, slug)
    : {
        board: String(req.query.board ?? ""),
        frame: String(req.query.frame ?? ""),
      };
  if (!(UUID.test(board) && UUID.test(frame))) {
    return res
      .status(slug ? 404 : 400)
      .json({ error: slug ? `No page at /${slug}` : "Not a page" });
  }
  const sql = getSql();
  const rows = (await sql`
    SELECT config FROM board_items WHERE board_id = ${board} AND id = ${frame}
  `) as { config: Record<string, unknown> | null }[];
  const page = pageDesignOf(rows[0]?.config ?? null);
  if (!page) {
    return res.status(404).json({ error: "Page not found" });
  }
  try {
    const [doc, kit] = await Promise.all([
      sanityQuery(
        config,
        "*[_id == $id][0]",
        { id: sitePageId(board, frame) },
        "drafts",
        fetch
      ),
      page.kitId ? loadKit(sql, page.kitId) : null,
    ]);
    return res.status(200).json({
      doc,
      page,
      palette: kit?.resolvedDoc.palette ?? [],
      source: { dataset: config.dataset, projectId: config.projectId },
    });
  } catch (error) {
    console.error("[sanity] preview failed", error);
    return res.status(502).json({ error: "Couldn't reach Sanity" });
  }
}
