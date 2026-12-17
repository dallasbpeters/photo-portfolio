import type { VercelRequest } from "@vercel/node";
import { describe, expect, it } from "vitest";
import type { Sql } from "../../../api/_lib/assetLibrary.js";
import {
  isPortalRequest,
  portalRequest,
} from "../../../api/_lib/clientPortal.js";

/**
 * The client portal's guard: a client reaches only files in collections
 * shared with them, adds only files uploaded to their own folder, and only
 * where the share lets them add.
 */

const USER = { email: "client@example.com", userId: "u1" };
const COLLECTION = "11111111-1111-4111-8111-111111111111";
const OWN_UPLOAD = `https://abc.public.blob.vercel-storage.com/client-uploads/${COLLECTION}/a.jpg`;
const SHARED_ITEM_QUERY = /FROM collection_items i\s+JOIN collection_members/;
// A brand shared with them, or the brand it is a sub-brand of.
const BRAND_QUERY =
  /JOIN brand_members m\s+ON m\.user_id = \? AND \(m\.kit_id = k\.id OR m\.kit_id = k\.parent_id\)/;
const BRAND_FILE_QUERY = /FROM asset_meta\s+WHERE url = \? AND tags/;
const ASSET_META_INSERT = /INSERT INTO asset_meta/;
const CAN_UPLOAD_QUERY = /can_upload/;

/** A database that answers by the words in each query, and keeps them. */
const fakeSql = (answers: [RegExp, unknown[]][]) => {
  const ran: string[] = [];
  const sql = ((strings: TemplateStringsArray) => {
    const text = strings.join("?");
    ran.push(text);
    const found = answers.find(([pattern]) => pattern.test(text));
    return Promise.resolve(found ? found[1] : []);
  }) as unknown as Sql;
  return { ran, sql };
};

const post = (body: Record<string, unknown>) =>
  ({ body, method: "POST", query: {} }) as unknown as VercelRequest;

describe("what a client may reach", () => {
  it("refuses a comment on a file that isn't shared with them", async () => {
    const { ran, sql } = fakeSql([]);
    const answer = await portalRequest(
      sql,
      USER,
      post({ action: "portal.comment", body: "Hi", url: "https://x/a.jpg" })
    );
    expect(answer.status).toBe(403);
    expect(ran.some((q) => q.includes("INSERT INTO asset_comments"))).toBe(
      false
    );
  });

  it("approves a shared file", async () => {
    const { ran, sql } = fakeSql([
      [SHARED_ITEM_QUERY, [{ "?column?": 1 }]],
      [ASSET_META_INSERT, [{ url: "https://x/a.jpg" }]],
    ]);
    const answer = await portalRequest(
      sql,
      USER,
      post({
        action: "portal.decide",
        decision: "approve",
        url: "https://x/a.jpg",
      })
    );
    expect(answer).toEqual({ body: { status: "approved" }, status: 200 });
    expect(ran.some((q) => q.includes("INSERT INTO asset_meta"))).toBe(true);
  });

  it("lets them answer on a file of a brand shared with them", async () => {
    const { ran, sql } = fakeSql([
      [BRAND_QUERY, [{ kit_id: COLLECTION }]],
      [BRAND_FILE_QUERY, [{ "?column?": 1 }]],
    ]);
    const answer = await portalRequest(
      sql,
      USER,
      post({ action: "portal.decide", decision: "maybe", url: "https://x/a" })
    );
    // Past the guard: refused for the decision, not for the file.
    expect(answer.status).toBe(400);
    expect(ran.some((q) => BRAND_FILE_QUERY.test(q))).toBe(true);
  });

  it("needs a note to ask for changes", async () => {
    const { sql } = fakeSql([[SHARED_ITEM_QUERY, [{ "?column?": 1 }]]]);
    const answer = await portalRequest(
      sql,
      USER,
      post({ action: "portal.decide", decision: "changes", url: "https://x" })
    );
    expect(answer.status).toBe(400);
  });
});

describe("a client's own files", () => {
  it("are only taken from their own upload folder", async () => {
    const { sql } = fakeSql([[CAN_UPLOAD_QUERY, [{ can_upload: true }]]]);
    const answer = await portalRequest(
      sql,
      USER,
      post({
        action: "portal.add",
        collectionId: COLLECTION,
        url: "https://elsewhere.example/a.jpg",
      })
    );
    expect(answer.status).toBe(400);
  });

  it("are refused where the share doesn't allow adding", async () => {
    const { ran, sql } = fakeSql([[CAN_UPLOAD_QUERY, [{ can_upload: false }]]]);
    const answer = await portalRequest(
      sql,
      USER,
      post({ action: "portal.add", collectionId: COLLECTION, url: OWN_UPLOAD })
    );
    expect(answer.status).toBe(403);
    expect(ran.some((q) => q.includes("INSERT INTO collection_items"))).toBe(
      false
    );
  });
});

describe("which requests are the portal's", () => {
  it("is told by the query or the action", () => {
    expect(
      isPortalRequest({ method: "GET", query: { portal: "1" } } as never)
    ).toBe(true);
    expect(isPortalRequest({ method: "GET", query: {} } as never)).toBe(false);
    expect(isPortalRequest(post({ action: "assets.update" }))).toBe(false);
    expect(isPortalRequest(post({ action: "portal.add" }))).toBe(true);
  });
});
