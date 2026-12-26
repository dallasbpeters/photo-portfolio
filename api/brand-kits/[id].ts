import type { VercelRequest, VercelResponse } from "@vercel/node";
// `sql` is aliased because this file still holds the raw driver's `sql` for
// the three store queries that stay on it, and two things of that name in one
// scope is how a timestamp silently becomes a query object.
import { eq, sql as sqlExpr } from "drizzle-orm";
import { MAX_KIT_NAME, sanitizeKitDoc } from "../../config/brandKit.js";
import { getBearerUser } from "../_lib/auth.js";
import { kitCommentAction } from "../_lib/brandKitComments.js";
import {
  loadKit,
  loadKitVersions,
  writeKitEdit,
  writeKitVersion,
} from "../_lib/brandKitStore.js";
import { brandSharingRequest } from "../_lib/brandSharing.js";
import { handleCors } from "../_lib/cors.js";
import { getSql } from "../_lib/db.js";
import { followChosenLogo } from "../_lib/followChosenLogo.js";
import { sanitizeText } from "../_lib/httpUrl.js";
import { listLogoSelection, saveLogoOptions } from "../_lib/logoSelection.js";
import { getDb, schema } from "../_lib/orm.js";
import { parseJsonBody } from "../_lib/parseBody.js";
import { changedLogos, replaceLogoUrl } from "../_lib/replaceLogoUrl.js";
import { originOf } from "../_lib/requestOrigin.js";
import { saveKitComponentStyle } from "../_lib/saveKitComponentStyle.js";
import { socialAction } from "../_lib/socialActions.js";

/**
 * One brand kit: reading it, editing it, deleting it.
 *
 * Editing never rewrites a version. A PATCH carrying a document writes a *new*
 * version and moves the kit's pointer, because "which version was this made
 * against" is the question every other brand feature is built on — see patch
 * 031, and `brand_verdicts.brand_kit_version_id`, which would otherwise be
 * pointing at a document that had changed underneath it.
 *
 * A rename is not a version. The name lives on the kit, not in the document, so
 * renaming leaves the history alone — the palette did not change because
 * somebody fixed a typo in the title.
 */

type Sql = ReturnType<typeof getSql>;
type User = ReturnType<typeof getBearerUser>;

const idOf = (req: VercelRequest): string | null => {
  const raw = req.query.id;
  const id = Array.isArray(raw) ? raw[0] : raw;
  return typeof id === "string" && id.length > 0 ? id : null;
};

async function handleLogoOptions(
  sql: Sql,
  user: User,
  id: string,
  req: VercelRequest,
  res: VercelResponse
) {
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (req.method === "GET") {
    return res.status(200).json(
      await listLogoSelection(sql, id, user.userId, {
        includeInactive: true,
        totals: true,
      })
    );
  }
  if (req.method === "POST") {
    const kit = await loadKit(sql, id);
    if (!kit) {
      return res.status(404).json({ error: "Brand kit not found" });
    }
    const input = parseJsonBody(req.body) as Record<string, unknown>;
    const out = await saveLogoOptions(
      sql,
      id,
      input.logos,
      kit.resolvedDoc.logos
    );
    return res.status(out.status).json(out.body);
  }
  res.setHeader("Allow", "GET, POST");
  return res.status(405).json({ error: "Method not allowed" });
}

async function handleGet(
  sql: Sql,
  user: User,
  id: string,
  req: VercelRequest,
  res: VercelResponse
) {
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const kit = await loadKit(sql, id);
  if (!kit) {
    return res.status(404).json({ error: "Brand kit not found" });
  }
  /* History only when asked for. The panel wants it when a kit is open and not
     when it is one card in a list, and every version is a whole document. */
  if (req.query.versions === "1") {
    return res
      .status(200)
      .json({ ...kit, versions: await loadKitVersions(id) });
  }
  return res.status(200).json(kit);
}

const UUID_PARENT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Moves a kit under another brand, or out on its own (null). The one-level
 * and no-cycle rules are the database's (patch 032): a move that breaks them
 * is refused there. Answers why it was refused, or null once it is done.
 */
const moveKit = async (id: string, raw: unknown): Promise<string | null> => {
  const parentId = typeof raw === "string" && raw ? raw : null;
  if (parentId && !UUID_PARENT.test(parentId)) {
    return "That is not a brand kit";
  }
  try {
    await getDb()
      .update(schema.brandKits)
      .set({ parentId, updatedAt: sqlExpr`NOW()` })
      .where(eq(schema.brandKits.id, id));
    return null;
  } catch (e) {
    // The trigger's words ("A sub-brand cannot have sub-brands of its own"),
    // not the query Drizzle wraps them in.
    const cause = (e as { cause?: { message?: unknown } }).cause?.message;
    return typeof cause === "string" ? cause : "Could not move the kit";
  }
};

async function handlePatch(
  sql: Sql,
  user: User,
  id: string,
  req: VercelRequest,
  res: VercelResponse
) {
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const existing = await loadKit(sql, id);
  if (!existing) {
    return res.status(404).json({ error: "Brand kit not found" });
  }
  const body = parseJsonBody(req.body) as Record<string, unknown>;

  if (body.autosave === true && body.expectedVersionId !== existing.versionId) {
    return res.status(409).json({
      error: "This kit changed elsewhere. Reload it before saving.",
    });
  }

  if (body.componentStyle !== undefined) {
    const failure = await saveKitComponentStyle(
      sql,
      existing,
      body.componentStyle
    );
    if (failure) {
      return res.status(failure.status).json({ error: failure.error });
    }
    return res.status(200).json(await loadKit(sql, id));
  }
  if (body.name !== undefined) {
    const name = sanitizeText(String(body.name)).slice(0, MAX_KIT_NAME);
    if (!name) {
      return res.status(400).json({ error: "A kit needs a name" });
    }
    await getDb()
      .update(schema.brandKits)
      // NOW() in the database rather than a Date from Node, so every row's
      // timestamp comes from one clock.
      .set({ name, updatedAt: sqlExpr`NOW()` })
      .where(eq(schema.brandKits.id, id));
  }

  if (body.parentId !== undefined) {
    const refused = await moveKit(id, body.parentId);
    if (refused) {
      return res.status(400).json({ error: refused });
    }
  }

  if (body.doc !== undefined) {
    // The editor's own saves fold into a working version; anything else (an
    // MCP tool, an import) writes a new one.
    const write = body.autosave === true ? writeKitEdit : writeKitVersion;
    const doc = sanitizeKitDoc(body.doc);
    const written = await write(sql, id, doc);
    if (!written) {
      return res.status(500).json({ error: "Could not save the kit" });
    }
    // A logo given a new file here is updated across the site: every page,
    // board, review and kit that copied the old file gets the new one.
    await Promise.all(
      changedLogos(existing.doc.logos, doc.logos).map(([from, to]) =>
        replaceLogoUrl(sql, from, to)
      )
    );
    // A different logo chosen for a ground: every linked copy follows.
    await followChosenLogo(sql, id, existing.doc.logos, doc.logos);
  }

  return res.status(200).json(await loadKit(sql, id));
}

async function handleDelete(user: User, id: string, res: VercelResponse) {
  if (!user) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  /* Versions and verdicts go with it by cascade — see patch 031. Nothing here
     re-implements that, because two places deciding what a delete reaches is
     how one of them ends up wrong. */
  const deleted = await getDb()
    .delete(schema.brandKits)
    .where(eq(schema.brandKits.id, id))
    .returning({ id: schema.brandKits.id });
  if (deleted.length === 0) {
    return res.status(404).json({ error: "Brand kit not found" });
  }
  return res.status(204).end();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) {
    return;
  }
  const id = idOf(req);
  if (!id) {
    return res.status(400).json({ error: "A kit id is required" });
  }
  const sql = getSql();
  const user = getBearerUser(req.headers.authorization);
  try {
    // Before every other method: a DELETE here deletes the kit.
    if (req.query.part === "clients") {
      if (!user) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const out = await brandSharingRequest(
        id,
        req.method,
        parseJsonBody(req.body),
        originOf(req)
      );
      return res.status(out.status).json(out.body);
    }
    if (req.query.part === "logo-options") {
      return await handleLogoOptions(sql, user, id, req, res);
    }
    if (req.method === "GET") {
      return await handleGet(sql, user, id, req, res);
    }
    if (req.method === "PATCH") {
      return await handlePatch(sql, user, id, req, res);
    }
    if (req.method === "DELETE") {
      return await handleDelete(user, id, res);
    }
    if (req.method === "POST") {
      if (!user) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      const input = parseJsonBody(req.body);
      const out =
        typeof input.comment === "string"
          ? await kitCommentAction(sql, id, input, user.email)
          : await socialAction(
              id,
              input,
              `${originOf(req)}/admin/brand-kits/${id}/social`
            );
      return res.status(out.status).json(out.body);
    }
    res.setHeader("Allow", "GET, PATCH, DELETE, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Could not load the brand kit" });
  }
}
