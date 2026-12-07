import type { VercelRequest, VercelResponse } from "@vercel/node";
import type { getSql } from "./db.js";
import { siteAddressOf } from "./liveSite.js";
import { parseJsonBody } from "./parseBody.js";
import {
  deployStatic,
  isVercelConfigured,
  productionDomain,
} from "./vercelApi.js";

/**
 * A board's website deployed to Vercel (POST /api/boards/<id>?part=deploy).
 *
 * The browser draws the pages, as Export site does (src/sites/exportSite.ts),
 * and sends them here; they go to Vercel as a static site, in a project named
 * for the board's site address (site-<slug>). The first deploy makes the
 * project; each later one replaces what it serves.
 */

type Sql = ReturnType<typeof getSql>;

const MAX_FILES = 200;
const MAX_BYTES = 4 * 1024 * 1024;
/** index.html, about.html, blog--my-post.html: what Export site writes. */
const FILE = /^[a-z0-9][a-z0-9.-]{0,120}\.html$/;
const NOT_NAME = /[^a-z0-9-]+/g;
const HYPHENS = /-+/g;
const EDGE_HYPHENS = /^-|-$/g;

/** Vercel's project names: lowercase letters, digits, hyphens, under 100. */
export const projectNameFor = (slug: string): string =>
  `site-${slug}`
    .toLowerCase()
    .replace(NOT_NAME, "-")
    .replace(HYPHENS, "-")
    .replace(EDGE_HYPHENS, "")
    .slice(0, 90);

/** The pages as sent, checked: names Export site writes, in a size Vercel takes. */
export const deployFiles = (
  raw: unknown
): { data: string; file: string }[] | null => {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_FILES) {
    return null;
  }
  const files = raw.map((entry) => {
    const { html, path } = (entry ?? {}) as { html?: unknown; path?: unknown };
    return typeof path === "string" &&
      FILE.test(path) &&
      typeof html === "string"
      ? { data: html, file: path }
      : null;
  });
  if (files.some((f) => f === null)) {
    return null;
  }
  const kept = files.filter((f) => f !== null);
  // Bytes, not characters: a page with accents or emoji is bigger than its
  // length says.
  const bytes = kept.reduce((sum, f) => sum + Buffer.byteLength(f.data), 0);
  return bytes <= MAX_BYTES && kept.some((f) => f.file === "index.html")
    ? kept
    : null;
};

export const handleSiteDeploy = async (
  sql: Sql,
  id: string,
  req: VercelRequest,
  res: VercelResponse
) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  if (!isVercelConfigured()) {
    return res.status(503).json({
      error: "Vercel isn't connected: set VERCEL_TOKEN on this site.",
    });
  }
  const files = deployFiles(parseJsonBody(req.body).files);
  if (!files) {
    return res.status(400).json({
      error: "The site needs a home page, and at most 200 pages in 4 MB.",
    });
  }
  const slug = await siteAddressOf(sql, id);
  if (!slug) {
    return res.status(404).json({ error: "Board not found" });
  }
  const name = projectNameFor(slug);
  try {
    const deployment = await deployStatic({ files, name });
    // The address Vercel really serves: its alias, or the project's domain.
    // site-<slug>.vercel.app is only a guess, wrong when the name was taken.
    const domain =
      deployment.alias?.[0] ??
      (await productionDomain(name).catch(() => null)) ??
      `${name}.vercel.app`;
    return res.status(200).json({
      deployment: `https://${deployment.url}`,
      project: name,
      url: `https://${domain}`,
    });
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : "Vercel refused the deploy",
    });
  }
};
