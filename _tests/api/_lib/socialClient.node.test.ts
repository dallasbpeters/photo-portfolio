import { beforeEach, expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../config/brandKit";

const store = vi.hoisted(() => ({
  kit: null as unknown,
  written: [] as { socialPosts: { sound?: string }[] }[],
}));
vi.mock("../../../api/_lib/brandKitStore.js", () => ({
  loadKit: () => Promise.resolve(store.kit),
  loadKits: () => Promise.resolve([]),
  writeKitVersion: (_sql: unknown, _id: string, doc: never) => {
    store.written.push(doc);
    return Promise.resolve();
  },
}));

const { clientSocial } = await import("../../../api/_lib/socialClient");

/** A stand-in for the database: every query answers `rows`. */
const fakeSql = (rows: unknown[]) => {
  const queries: string[] = [];
  const sql = (strings: TemplateStringsArray) => {
    queries.push(strings.join("?"));
    return Promise.resolve(rows);
  };
  return { queries, sql: sql as never };
};

const TOKEN = "abcdefghijklmnop1234";

it("refuses a malformed token without asking the database", async () => {
  const { queries, sql } = fakeSql([]);
  const out = await clientSocial(sql, "short", { action: "kit" }, "");
  expect(out.status).toBe(404);
  expect(queries).toHaveLength(0);
});

it("refuses a token no kit has", async () => {
  const { sql } = fakeSql([]);
  const out = await clientSocial(sql, TOKEN, { action: "kit" }, "");
  expect(out.status).toBe(404);
});

it("keeps the owner's actions from the client", async () => {
  const outs = await Promise.all(
    ["socialDisconnect", "socialNewLink", "remove"].map((action) =>
      clientSocial(fakeSql([{ kit_id: "k1" }]).sql, TOKEN, { action }, "")
    )
  );
  expect(outs.map((o) => o.status)).toEqual([400, 400, 400]);
});

const TRACK = "https://blob.test/brand-sounds/k1/drive.mp3";
const POST = { boardId: "b1", frameId: "f1", platform: "instagram-story" };

beforeEach(() => {
  const doc = {
    ...EMPTY_KIT,
    socialPosts: [POST],
    sounds: [{ credit: "", label: "Drive", url: TRACK }],
  };
  store.kit = { doc, id: "k1", resolvedDoc: doc };
  store.written = [];
});

it("lets a client pick one of the kit's tracks for a video post", async () => {
  const out = await clientSocial(
    fakeSql([{ kit_id: "k1" }]).sql,
    TOKEN,
    { action: "savePost", next: { sound: TRACK }, post: POST },
    ""
  );
  expect(out.status).toBe(200);
  expect(store.written[0]?.socialPosts[0]?.sound).toBe(TRACK);
});

it("refuses a track from outside the kit", async () => {
  const out = await clientSocial(
    fakeSql([{ kit_id: "k1" }]).sql,
    TOKEN,
    {
      action: "savePost",
      next: { sound: "https://elsewhere.test/song.mp3" },
      post: POST,
    },
    ""
  );
  expect(out.status).toBe(400);
  expect(store.written).toEqual([]);
});
