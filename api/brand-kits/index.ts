import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  EMPTY_KIT,
  MAX_KIT_NAME,
  sanitizeKitDoc,
} from "../../config/brandKit.js";
import { getBearerUser, getSessionUser } from "../_lib/auth.js";
import { UUID_RE } from "../_lib/boardItemParse.js";
import {
  deleteComponent,
  listComponents,
  saveComponent,
} from "../_lib/brandComponents.js";
import { writeGuidelines } from "../_lib/brandGuidelines.js";
import { listAllKitComments } from "../_lib/brandKitComments.js";
import { loadKit, loadKits, writeKitVersion } from "../_lib/brandKitStore.js";
import { mayGenerate } from "../_lib/clientGenerate.js";
import { componentDocs } from "../_lib/componentDocs.js";
import { handleCors } from "../_lib/cors.js";
import { readCopyRequest, writeCopy } from "../_lib/creativeCopy.js";
import { brandImage, readImageRequest } from "../_lib/creativeImage.js";
import { getSql } from "../_lib/db.js";
import { DOCS_FEED_HEADER, hasDocsFeedKey } from "../_lib/docsFeedKey.js";
import { isFalConfigured } from "../_lib/fal.js";
import { linkPlacedLogos } from "../_lib/followChosenLogo.js";
import {
  adobeKitFamilies,
  fontshareCatalog,
  googleCatalog,
} from "../_lib/fontCatalog.js";
import { frameCopyFor } from "../_lib/frameCopy.js";
import { sanitizeText } from "../_lib/httpUrl.js";
import { kitReveal, REVEAL_KITS } from "../_lib/kitReveal.js";
import { designMdOf } from "../_lib/mcpBrandTools.js";
import { loadModelDefs } from "../_lib/modelStore.js";
import { getDb, schema } from "../_lib/orm.js";
import { outlineFont } from "../_lib/outlineFont.js";
import { parseJsonBody } from "../_lib/parseBody.js";
import {
  publicGuideBoard,
  publicGuideCollection,
  publicGuideKit,
} from "../_lib/publicGuide.js";
import { sendGuideLogos } from "../_lib/publicGuideLogos.js";
import { replaceLogoUrl } from "../_lib/replaceLogoUrl.js";
import { withRequestIdentity } from "../_lib/requestIdentity.js";
import { deleteLook, listLooks, saveLook } from "../_lib/savedLooks.js";
import { handleSectionWords } from "../_lib/sectionWriter.js";
import { signatureLogoPng } from "../_lib/signatureLogo.js";
import { adoptSiteLogo } from "../_lib/siteLogo.js";
import { fetchSitePage } from "../_lib/sitePage.js";
import {
  deletePreset,
  listPresets,
  savePreset,
} from "../_lib/studioPresets.js";

/**
 * The brand kits: what exists, and making a new one.
 *
 * Admin-only in both directions, like the recipe library and the board list. A
 * kit is a governing document rather than anything published — a public index
 * would hand out every brand's palette, typefaces and the wording of its voice.
 *
 * A kit is created *with* its first version rather than empty, when a document
 * is supplied. A kit with no version is a legal row — patch 031 allows it, and
 * `current_version_id` is nullable for exactly that reason — but it is a kit
 * that cannot be wired into anything, so it is not the default outcome of
 * pressing New.
 */

type Sql = ReturnType<typeof getSql>;
type User = ReturnType<typeof getBearerUser>;

async function handleOutlineFont(req: VercelRequest, res: VercelResponse) {
  const found = await outlineFont(
    req.query.outlineFont,
    req.query.weight,
    req.query.italic
  );
  if (!found.ok) {
    return res.status(found.status).json({ error: found.error });
  }
  res.setHeader("Cache-Control", "private, max-age=86400");
  res.setHeader("Content-Type", found.contentType);
  return res.status(200).send(Buffer.from(found.bytes));
}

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
const publicPicture = (sql: Sql, req: VercelRequest, res: VercelResponse) => {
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

/**
 * A font file for Convert to outlines (see _lib/outlineFont.ts), for anyone
 * signed in: a client's business cards and letterheads are drawn from it.
 */
const outlineFontFor = (req: VercelRequest, res: VercelResponse) =>
  req.query.outlineFont !== undefined &&
  getSessionUser(req.headers.authorization)
    ? handleOutlineFont(req, res)
    : null;

async function handleGet(
  sql: Sql,
  user: User,
  req: VercelRequest,
  res: VercelResponse
) {
  const open = publicPicture(sql, req, res) ?? outlineFontFor(req, res);
  if (open) {
    return open;
  }
  // The docs site's component pages. Client work under NDA, so only a
  // signed-in owner or a reader with the feed key gets it, and nothing caches
  // it where another visitor could be served the copy.
  if (req.query.docs === "components") {
    if (!(user || hasDocsFeedKey(req.headers[DOCS_FEED_HEADER]))) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    res.setHeader("Cache-Control", "private, no-store");
    return res.status(200).json({ kits: await componentDocs(sql) });
  }
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  // Every guide's comments, for the admin's Comments page (_lib/brandKitComments.ts).
  if (req.query.comments === "all") {
    res.setHeader("Cache-Control", "private, no-store");
    return res.status(200).json({ comments: await listAllKitComments(sql) });
  }
  // Saved photo-editor looks ride on this endpoint (see _lib/savedLooks.ts).
  if (req.query.looks) {
    return res.status(200).json(await listLooks(sql));
  }
  // Saved Studio settings ride here too (see _lib/studioPresets.ts).
  if (req.query.presets) {
    return res.status(200).json(await listPresets(sql));
  }
  // A kit's components ride here too (see _lib/brandComponents.ts).
  if (typeof req.query.components === "string") {
    return res
      .status(200)
      .json(await listComponents(sql, req.query.components));
  }
  // Brand font lookups ride here too (see _lib/fontCatalog.ts).
  if (req.query.fonts === "google") {
    res.setHeader("Cache-Control", "private, max-age=86400");
    return res.status(200).json(await googleCatalog());
  }
  if (req.query.fonts === "fontshare") {
    res.setHeader("Cache-Control", "private, max-age=86400");
    return res.status(200).json(await fontshareCatalog());
  }
  if (req.query.typekit) {
    const families = await adobeKitFamilies(req.query.typekit);
    return families
      ? res.status(200).json(families)
      : res.status(404).json({
          error:
            "Adobe Fonts couldn't find that web project. Check the id and that it's published.",
        });
  }
  // A website's page, scripts stripped, for the admin's in-browser scan.
  if (typeof req.query.page === "string") {
    const page = await fetchSitePage(req.query.page);
    return page.ok
      ? res.status(200).json({ css: page.css, html: page.html, url: page.url })
      : res.status(422).json({ error: page.error });
  }
  // A kit as DESIGN.md, for the guide's download (see _lib/mcpBrandTools.ts).
  if (typeof req.query.design === "string") {
    return handleDesignMd(sql, req.query.design, res);
  }
  return res.status(200).json(await loadKits(sql));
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

async function handleDesignMd(sql: Sql, id: string, res: VercelResponse) {
  const kit = UUID_RE.test(id) ? await loadKit(sql, id) : null;
  if (!kit) {
    return res.status(404).json({ error: "That brand kit wasn't found" });
  }
  res.setHeader("Content-Type", "text/markdown; charset=utf-8");
  return res.status(200).send(designMdOf(kit));
}

async function handleLookAction(
  sql: Sql,
  body: Record<string, unknown>,
  res: VercelResponse
) {
  if (body.action === "deleteLook") {
    await deleteLook(sql, body.id);
    return res.status(204).end();
  }
  const out = await saveLook(sql, body);
  return out.ok
    ? res.status(out.status).json(out.look)
    : res.status(out.status).json({ error: out.error });
}

async function handlePresetAction(
  sql: Sql,
  body: Record<string, unknown>,
  res: VercelResponse
) {
  if (body.action === "deletePreset") {
    await deletePreset(sql, body.id);
    return res.status(204).end();
  }
  const out = await savePreset(sql, body);
  return out.ok
    ? res.status(out.status).json(out.preset)
    : res.status(out.status).json({ error: out.error });
}

async function handleImage(
  sql: Sql,
  body: Record<string, unknown>,
  res: VercelResponse
) {
  if (!isFalConfigured()) {
    return res.status(503).json({
      error:
        "Image generation is not configured. Set FAL_API_KEY on the project.",
    });
  }
  // No kit is allowed: the picture is made from the request alone.
  const kitId = typeof body.kitId === "string" ? body.kitId : "";
  const kit = UUID_RE.test(kitId) ? await loadKit(sql, kitId) : null;
  if (kitId && !kit) {
    return res.status(404).json({ error: "That brand kit wasn't found" });
  }
  try {
    const image = await brandImage(
      kit?.resolvedDoc ?? EMPTY_KIT,
      readImageRequest(body),
      await loadModelDefs()
    );
    return res.status(200).json(image);
  } catch (e) {
    console.error("[brand-kits] image", e);
    return res.status(502).json({
      error: e instanceof Error ? e.message : "Couldn't make the picture",
    });
  }
}

async function handleCopy(
  sql: Sql,
  body: Record<string, unknown>,
  res: VercelResponse
) {
  const kitId = String(body.kitId ?? "");
  const kit = UUID_RE.test(kitId) ? await loadKit(sql, kitId) : null;
  if (!kit) {
    return res.status(404).json({ error: "That brand kit wasn't found" });
  }
  try {
    const variants = await writeCopy(kit.resolvedDoc, readCopyRequest(body));
    return res.status(200).json({ variants });
  } catch (e) {
    console.error("[brand-kits] copy", e);
    return res.status(502).json({
      error: e instanceof Error ? e.message : "Couldn't write copy just now",
    });
  }
}

async function handleGuidelines(
  sql: Sql,
  body: Record<string, unknown>,
  res: VercelResponse
) {
  const kitId = String(body.kitId ?? "");
  const kit = UUID_RE.test(kitId) ? await loadKit(sql, kitId) : null;
  if (!kit) {
    return res.status(404).json({ error: "That brand kit wasn't found" });
  }
  try {
    // The artwork rules are written by hand, so a rewrite keeps them.
    const guidelines = {
      ...(await writeGuidelines(kit)),
      artwork: kit.doc.guidelines.artwork,
    };
    // Stored on the kit's own document as a new version, not on the resolved
    // one, so a parent's values are not copied into the child.
    const written = await writeKitVersion(sql, kit.id, {
      ...kit.doc,
      guidelines,
    });
    if (!written) {
      return res.status(500).json({ error: "Could not save the guidelines" });
    }
    return res.status(200).json({ guidelines, version: written.version });
  } catch (e) {
    console.error("[brand-kits] guidelines", e);
    return res.status(502).json({
      error:
        e instanceof Error
          ? e.message
          : "Couldn't write the guidelines just now",
    });
  }
}

/**
 * The actions that work from a kit rather than create one: ad copy and
 * pictures for the creative editor, and keeping a logo a site scan found.
 * True when one of them answered.
 */
async function handleKitAction(
  sql: Sql,
  body: Record<string, unknown>,
  res: VercelResponse
): Promise<boolean> {
  // Ad copy in a kit's voice, for the creative editor (_lib/creativeCopy.ts).
  if (body.action === "copy") {
    await handleCopy(sql, body, res);
    return true;
  }
  // Words for every text box of a design (_lib/frameCopy.ts).
  if (body.action === "frameCopy") {
    const out = await frameCopyFor(sql, body);
    res.status(out.status).json(out.body);
    return true;
  }
  // A page section's words, written for its page and brand.
  if (body.action === "section") {
    await handleSectionWords(sql, body, res);
    return true;
  }
  // The brand's guidelines, written by Claude (_lib/brandGuidelines.ts).
  if (body.action === "guidelines") {
    await handleGuidelines(sql, body, res);
    return true;
  }
  // A picture from the kit, for the creative editor (_lib/creativeImage.ts).
  if (body.action === "image") {
    await handleImage(sql, body, res);
    return true;
  }
  // A logo updated in place: its new file wherever the old one was used.
  if (body.action === "replaceLogo") {
    res
      .status(200)
      .json({ replaced: await replaceLogoUrl(sql, body.from, body.to) });
    return true;
  }
  // The logos already placed become linked copies of the chosen logo.
  if (body.action === "linkLogos") {
    await handleLinkLogos(sql, body, res);
    return true;
  }
  // A logo the site scan found, kept as our own file (_lib/siteLogo.ts).
  if (body.action === "siteLogo") {
    const logo = await adoptSiteLogo(body);
    if (logo.ok) {
      res.status(200).json({ url: logo.url });
    } else {
      res.status(422).json({ error: logo.error });
    }
    return true;
  }
  return false;
}

async function handlePost(
  sql: Sql,
  user: User,
  req: VercelRequest,
  res: VercelResponse
) {
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const body = parseJsonBody(req.body) as Record<string, unknown>;
  if (body.action === "saveLook" || body.action === "deleteLook") {
    return await handleLookAction(sql, body, res);
  }
  if (body.action === "savePreset" || body.action === "deletePreset") {
    return await handlePresetAction(sql, body, res);
  }
  if (body.action === "deleteComponent") {
    await deleteComponent(sql, body.id);
    return res.status(204).end();
  }
  if (body.action === "saveComponent") {
    const out = await saveComponent(sql, body);
    return out.ok
      ? res.status(out.status).json(out.component)
      : res.status(out.status).json({ error: out.error });
  }
  if (await handleKitAction(sql, body, res)) {
    return;
  }
  const name = sanitizeText(String(body.name ?? "")).slice(0, MAX_KIT_NAME);
  if (!name) {
    return res.status(400).json({ error: "A kit needs a name" });
  }

  /* A sub-brand names its parent at creation. The one-level rule and the cycle
     check are enforced by the database (patch 032), so a bad parent is a
     rejected insert rather than something this handler has to re-litigate. */
  const parentId =
    typeof body.parentId === "string" && body.parentId ? body.parentId : null;

  let created: { id: string }[];
  try {
    created = await getDb()
      .insert(schema.brandKits)
      .values({ createdBy: user.userId, name, parentId })
      .returning({ id: schema.brandKits.id });
  } catch (e) {
    /* The trigger raises for a sub-brand of a sub-brand, which is a request
       problem rather than a server one — so it is reported as such. */
    const message = e instanceof Error ? e.message : "Could not create the kit";
    return res.status(400).json({ error: message });
  }

  const [kit] = created;
  if (!kit) {
    return res.status(500).json({ error: "Could not create the kit" });
  }

  /* The first version, when the caller sent one. Sanitised rather than trusted:
     the same call that names the kit may be carrying a whole document. */
  if (body.doc !== undefined) {
    await writeKitVersion(sql, kit.id, sanitizeKitDoc(body.doc));
  }

  /* Read back rather than assembled here: the resolved document and the list of
     inherited parts are the store's answer, and two places computing them is
     how they come to disagree. */
  return res.status(201).json(await loadKit(sql, kit.id));
}

async function serve(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) {
    return;
  }
  const sql = getSql();
  const user = getBearerUser(req.headers.authorization);
  try {
    // Generate is open to the brand's editors too, not only the studio.
    if (req.method === "POST" && !user) {
      const body = parseJsonBody(req.body) as Record<string, unknown>;
      if (body.action === "image") {
        const session = getSessionUser(req.headers.authorization);
        if (!(await mayGenerate(sql, session, body.kitId))) {
          return res.status(session ? 403 : 401).json({
            error: session
              ? "Only people who can edit this brand's designs can make pictures."
              : "Unauthorized",
          });
        }
        return await handleImage(sql, body, res);
      }
    }
    if (req.method === "GET") {
      return await handleGet(sql, user, req, res);
    }
    if (req.method === "POST") {
      return await handlePost(sql, user, req, res);
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Could not load brand kits" });
  }
}

/*
 * Wrapped so the copy and image writers can reach Claude with this request's
 * Vercel identity rather than only the build's. See withRequestIdentity.
 */
export default function handler(req: VercelRequest, res: VercelResponse) {
  return withRequestIdentity(req.headers, () => serve(req, res));
}

const KIT_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Links every placed copy of a kit's chosen logos (_lib/followChosenLogo.ts). */
async function handleLinkLogos(
  sql: Sql,
  body: Record<string, unknown>,
  res: VercelResponse
) {
  const kitId = typeof body.kitId === "string" ? body.kitId : "";
  if (!KIT_UUID.test(kitId)) {
    res.status(400).json({ error: "Pick a brand kit" });
    return;
  }
  const kit = await loadKit(sql, kitId);
  if (!kit) {
    res.status(404).json({ error: "Brand kit not found" });
    return;
  }
  res.status(200).json({
    linked: await linkPlacedLogos(sql, kitId, kit.resolvedDoc.logos),
  });
}
