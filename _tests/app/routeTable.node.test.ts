import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Every address the react-router app answered must still have a page. The
 * tests that render a page route it by a pattern they declare themselves, so
 * they passed while /sanity-preview/:boardId/:frameId had moved to a folder
 * three levels deep; this reads the app/ folders instead.
 *
 * Shapes, not names: a parameter's name is the page's business (the preview
 * page reads its board id as `slug`), its position is the address's.
 */
const ROUTES_BEFORE_NEXT = [
  "/",
  "/admin",
  "/admin/boards",
  "/admin/library",
  "/admin/agents",
  "/admin/recipes",
  "/admin/frames",
  "/admin/collections",
  "/admin/brand-kits",
  "/admin/lightroom",
  "/admin/pages",
  "/admin/models",
  "/admin/pages/:slug",
  "/admin/proposals",
  "/admin/proposals/:slug",
  "/admin/resumes",
  "/admin/resumes/:slug",
  "/admin/reviews",
  "/admin/comments",
  "/admin/reviews/:slug",
  "/admin/invoices",
  "/admin/settings",
  "/admin/people",
  "/admin/boards/:boardId",
  "/admin/brand-kits/:kitId/guide",
  "/admin/brand-kits/:kitId/social",
  "/brand/:kitId",
  "/brand/:kitId/social",
  "/reset-password",
  "/shared",
  "/shared/brand/:kitId",
  "/desktop-signin",
  "/photo/:id",
  "/board/:slug",
  "/s/:site",
  "/s/:site/:page",
  "/s/:site/:page/:item",
  "/sanity-preview",
  "/sanity-preview/:slug",
  "/sanity-preview/:boardId/:frameId",
  "/board/:slug/present",
  "/board/:slug/:frameSlug",
  "/proposal/:slug",
  "/resume/:slug",
  "/review/:slug",
  "/pack/:token",
  "/gallery/:token",
  "/connect/:token",
  "/review/:slug/merge",
  "/contract/:id",
  "/privacy",
  "/terms",
  "/:slug",
];

const APP = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../app"
);
/** Next's route groups, `(name)`, add nothing to the address. */
const GROUP = /^\(.*\)$/;
const DYNAMIC = /^\[[^\]]+\]$/;

const pageFolders = (dir: string, segments: string[] = []): string[][] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isFile()) {
      return entry.name === "page.tsx" ? [segments] : [];
    }
    if (!entry.isDirectory() || entry.name.startsWith("_")) {
      return [];
    }
    const next = GROUP.test(entry.name) ? segments : [...segments, entry.name];
    return pageFolders(path.join(dir, entry.name), next);
  });

const shapeOfFolder = (segments: string[]): string =>
  `/${segments.map((s) => (DYNAMIC.test(s) ? "*" : s)).join("/")}`;

const shapeOfRoute = (route: string): string =>
  route
    .split("/")
    .map((s) => (s.startsWith(":") ? "*" : s))
    .join("/") || "/";

describe("the app/ route folders", () => {
  it("answer every address the react-router app answered", () => {
    const pages = new Set(pageFolders(APP).map(shapeOfFolder));
    const missing = ROUTES_BEFORE_NEXT.filter(
      (route) => !pages.has(shapeOfRoute(route))
    );
    expect(missing).toEqual([]);
  });
});
