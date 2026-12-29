import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { getSql } from "./db.js";
import { kitReveal, REVEAL_KITS } from "./kitReveal.js";
import { designMdOf } from "./mcpBrandTools.js";
import {
  publicGuideBoard,
  publicGuideCollection,
  publicGuideKit,
} from "./publicGuide.js";
import { sendGuideLogos } from "./publicGuideLogos.js";
import { signatureLogoPng } from "./signatureLogo.js";

/**
 * What api/brand-kits serves with no sign-in: a kit's animated logo, its
 * email-signature logo, and a public brand guide with its board, imagery and
 * DESIGN.md.
 */

type Sql = ReturnType<typeof getSql>;

/** The last animated logo each kit built, for when a rebuild fails. */
const lastReveal = new Map<string, string>();

/**
 * A kit's animated logo (_lib/kitReveal.ts), public, at
 * /brand/<slug>-reveal.svg. A failed build serves the last good one, so a
 * bad edit to the logo never breaks the logo on the pages that show it.
 */
async function handleReveal(
  sql: Sql,
  slug: string,
  tone: "white" | undefined,
  res: VercelResponse
) {
  if (!REVEAL_KITS.has(slug)) {
    return res.status(404).json({ error: "No animated logo for that kit" });
  }
  const key = `${slug}:${tone ?? ""}`;
  let svg = lastReveal.get(key);
  try {
    svg = await kitReveal(sql, slug, tone);
    lastReveal.set(key, svg);
  } catch (e) {
    console.error("[brand-kits] reveal", e);
  }
  if (!svg) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).json({ error: "The animated logo can't be built" });
  }
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  res.setHeader(
    "Cache-Control",
    "public, max-age=60, s-maxage=60, stale-while-revalidate=86400, stale-if-error=604800"
  );
  return res.status(200).send(svg);
}

/** What's served with no sign-in: the animated logo, the signature logo, a public guide. */
export const publicPicture = (
  sql: Sql,
  req: VercelRequest,
  res: VercelResponse
) => {
  if (typeof req.query.reveal === "string") {
    return handleReveal(
      sql,
      req.query.reveal,
      req.query.tone === "white" ? "white" : undefined,
      res
    );
  }
  if (typeof req.query.signatureLogo === "string") {
    return handleSignatureLogo(sql, req.query.signatureLogo, res);
  }
  if (typeof req.query.guide === "string" && req.query.collection === "1") {
    return handlePublicGuideCollection(sql, req.query.guide, res);
  }
  if (
    typeof req.query.guide === "string" &&
    typeof req.query.board === "string"
  ) {
    return handlePublicGuideBoard(sql, req.query.guide, req.query.board, res);
  }
  if (typeof req.query.guide === "string") {
    const send = req.query.logos === "1" ? sendGuideLogos : handlePublicGuide;
    return send(sql, req.query.guide, res);
  }
  if (typeof req.query.publicDesign === "string") {
    return handlePublicDesignMd(sql, req.query.publicDesign, res);
  }
  return null;
};

/** A public guide's DESIGN.md, without the kit's references. */
async function handlePublicDesignMd(
  sql: Sql,
  param: string,
  res: VercelResponse
) {
  const kit = await publicGuideKit(sql, param);
  if (!kit) {
    return res.status(404).json({ error: "This brand guide isn't public" });
  }
  res.setHeader("Content-Type", "text/markdown; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
  return res.status(200).send(designMdOf(kit));
}

/** A public guide's library collection, for its Imagery (_lib/publicGuide.ts). */
async function handlePublicGuideCollection(
  sql: Sql,
  param: string,
  res: VercelResponse
) {
  const collection = await publicGuideCollection(sql, param);
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
  return collection
    ? res.status(200).json(collection)
    : res.status(404).json({ error: "This guide has no imagery collection" });
}

/** A public guide's board: what its kit points to (_lib/publicGuide.ts). */
async function handlePublicGuideBoard(
  sql: Sql,
  param: string,
  boardId: string,
  res: VercelResponse
) {
  const board = await publicGuideBoard(sql, param, boardId);
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=30");
  return board
    ? res.status(200).json(board)
    : res.status(404).json({ error: "That post isn't in this guide" });
}

/** A kit's guide for a reader with no sign-in (see _lib/publicGuide.ts). */
async function handlePublicGuide(sql: Sql, param: string, res: VercelResponse) {
  const kit = await publicGuideKit(sql, param);
  if (!kit) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(404).json({ error: "This brand guide isn't public" });
  }
  res.setHeader(
    "Cache-Control",
    "public, max-age=0, s-maxage=30, stale-while-revalidate=300"
  );
  return res.status(200).json(kit);
}

/** A kit's email-signature logo, public (see _lib/signatureLogo.ts). */
async function handleSignatureLogo(sql: Sql, kit: string, res: VercelResponse) {
  let png: Buffer | null = null;
  try {
    png = await signatureLogoPng(sql, kit);
  } catch (e) {
    console.error("[brand-kits] signature logo", e);
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).json({ error: "The logo can't be drawn" });
  }
  if (!png) {
    return res.status(404).json({ error: "No logo for that kit" });
  }
  res.setHeader("Content-Type", "image/png");
  res.setHeader(
    "Cache-Control",
    "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800, stale-if-error=604800"
  );
  return res.status(200).send(png);
}
