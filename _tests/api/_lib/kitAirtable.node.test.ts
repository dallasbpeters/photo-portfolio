import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cellValue } from "../../../api/_lib/airtable.js";
import type { getSql } from "../../../api/_lib/db.js";
import {
  airtableAction,
  isAirtableAction,
} from "../../../api/_lib/kitAirtable.js";

const { persistGenerated } = vi.hoisted(() => ({
  persistGenerated: vi.fn((..._args: unknown[]) =>
    Promise.resolve("https://x.public.blob.vercel-storage.com/airtable/k/p.jpg")
  ),
}));
vi.mock("../../../api/_lib/persistGenerated.js", () => ({ persistGenerated }));

const KIT = "11111111-2222-3333-4444-555555555555";
const BASE = "appAAAAAAAAAAAAAA";
const TABLE = "tblBBBBBBBBBBBBBB";
const REC = "recCCCCCCCCCCCCCC";
const ATT = "attDDDDDDDDDDDDDD";
const client = { email: "c@example.com", role: "member", userId: "u1" };
const admin = { email: "s@example.com", role: "admin", userId: "a1" };

interface Query {
  text: string;
  values: unknown[];
}

const fakeSql = (answers: unknown[][] = []) => {
  const queries: Query[] = [];
  let call = 0;
  const sql = ((strings: TemplateStringsArray, ...values: unknown[]) => {
    queries.push({ text: strings.join("?"), values });
    const rows = answers[call] ?? [];
    call += 1;
    return Promise.resolve(rows);
  }) as unknown as ReturnType<typeof getSql>;
  return { queries, sql };
};

const act = (
  sql: ReturnType<typeof getSql>,
  user: typeof client,
  body: Record<string, unknown>,
  allowed = true
) =>
  airtableAction(sql, user, { kitId: KIT, ...body }, () =>
    Promise.resolve(allowed)
  );

const linkRow = (pictures: Record<string, string> = {}) => ({
  base_id: BASE,
  label: "Clients / Team",
  pictures,
  table_id: TABLE,
});

const tablesReply = () =>
  Response.json({
    tables: [
      {
        fields: [
          { id: "fldNNNNNNNNNNNNNN", name: "Name", type: "singleLineText" },
          {
            id: "fldPPPPPPPPPPPPPP",
            name: "Photo",
            type: "multipleAttachments",
          },
        ],
        id: TABLE,
        name: "Team",
        primaryFieldId: "fldNNNNNNNNNNNNNN",
      },
    ],
  });

beforeEach(() => {
  vi.stubEnv("AIRTABLE_TOKEN", "pat_test");
  persistGenerated.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("a brand's Airtable table", () => {
  it("knows its actions", () => {
    expect(isAirtableAction({ action: "portal.airtableRecords" })).toBe(true);
    expect(isAirtableAction({ action: "portal.printFiles" })).toBe(false);
  });

  it("refuses a brand that isn't shared", async () => {
    const { queries, sql } = fakeSql();
    const answer = await act(sql, client, { action: "portal.airtable" }, false);
    expect(answer.status).toBe(403);
    expect(queries).toHaveLength(0);
  });

  it("lets only the studio pick the table", async () => {
    for (const action of [
      "portal.airtableBases",
      "portal.airtableTables",
      "portal.airtableLinkSave",
      "portal.airtableUnlink",
    ]) {
      const { queries, sql } = fakeSql();
      // biome-ignore lint/performance/noAwaitInLoops: one action at a time, each with its own database
      const answer = await act(sql, client, { action });
      expect(answer.status).toBe(403);
      expect(queries).toHaveLength(0);
    }
  });

  it("links only a table the token can read", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({ tables: [] })))
    );
    const { queries, sql } = fakeSql();
    const answer = await act(sql, admin, {
      action: "portal.airtableLinkSave",
      baseId: BASE,
      tableId: TABLE,
    });
    expect(answer.status).toBe(404);
    expect(queries).toHaveLength(0);
  });

  it("gives a client their brand's rows, keyed by field id", async () => {
    const fetchMock = vi.fn((url: string, _init?: RequestInit) =>
      Promise.resolve(
        url.includes("/meta/")
          ? tablesReply()
          : Response.json({
              records: [
                {
                  fields: { fldNNNNNNNNNNNNNN: "Ada Lovelace" },
                  id: REC,
                },
              ],
            })
      )
    );
    vi.stubGlobal("fetch", fetchMock);
    const { sql } = fakeSql([[linkRow()]]);
    const answer = await act(sql, client, { action: "portal.airtableRecords" });
    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({
      primaryFieldId: "fldNNNNNNNNNNNNNN",
      records: [
        {
          id: REC,
          values: { fldNNNNNNNNNNNNNN: { kind: "text", text: "Ada Lovelace" } },
        },
      ],
    });
    // The token goes to Airtable only, as a bearer header.
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      headers: { Authorization: "Bearer pat_test" },
    });
  });

  it("copies a picture to Blob once, from the kit's own table", async () => {
    const fetchMock = vi.fn((_url: string) =>
      Promise.resolve(
        Response.json({
          fields: {
            fldPPPPPPPPPPPPPP: [
              { id: ATT, type: "image/jpeg", url: "https://dl.airtable.com/a" },
            ],
          },
        })
      )
    );
    vi.stubGlobal("fetch", fetchMock);
    const first = fakeSql([[linkRow()]]);
    const answer = await act(first.sql, client, {
      action: "portal.airtablePicture",
      pictureId: ATT,
      recordId: REC,
    });
    expect(answer.body).toEqual({
      url: "https://x.public.blob.vercel-storage.com/airtable/k/p.jpg",
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      `/${BASE}/${TABLE}/${REC}`
    );
    expect(persistGenerated).toHaveBeenCalledWith(
      "https://dl.airtable.com/a",
      `airtable/${KIT}`,
      null,
      true
    );
    expect(first.queries[1]?.text).toContain("UPDATE kit_airtable");

    const again = fakeSql([[linkRow({ [ATT]: "https://kept.example/p.jpg" })]]);
    const kept = await act(again.sql, client, {
      action: "portal.airtablePicture",
      pictureId: ATT,
      recordId: REC,
    });
    expect(kept.body).toEqual({ url: "https://kept.example/p.jpg" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reads another table for the studio, and leaves the kit's link alone", async () => {
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        url.includes("/meta/") ? tablesReply() : Response.json({ records: [] })
      )
    );
    vi.stubGlobal("fetch", fetchMock);
    const other = { baseId: "appZZZZZZZZZZZZZZ", tableId: TABLE };
    const { queries, sql } = fakeSql();
    const answer = await act(sql, admin, {
      action: "portal.airtableRecords",
      ...other,
    });
    expect(answer.status).toBe(200);
    expect(queries).toHaveLength(0);
    expect(
      fetchMock.mock.calls.every(([url]) => url.includes(other.baseId))
    ).toBe(true);

    const theirs = await act(sql, client, {
      action: "portal.airtableRecords",
      ...other,
    });
    expect(theirs.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("says when Airtable is not set up", async () => {
    vi.stubEnv("AIRTABLE_TOKEN", "");
    const { sql } = fakeSql([[linkRow()]]);
    const answer = await act(sql, client, { action: "portal.airtableRecords" });
    expect(answer.status).toBe(503);
  });
});

describe("a cell as a layer uses it", () => {
  it("reads text, lists, people and pictures", () => {
    expect(cellValue("Hi")).toEqual({ kind: "text", text: "Hi" });
    expect(cellValue(["Red", "Blue"])).toEqual({
      kind: "text",
      text: "Red, Blue",
    });
    expect(cellValue({ name: "Ada" })).toEqual({ kind: "text", text: "Ada" });
    expect(cellValue(42)).toEqual({ kind: "text", text: "42" });
    expect(cellValue("")).toBeNull();
    expect(
      cellValue([
        {
          id: ATT,
          thumbnails: { large: { url: "https://dl/large" } },
          type: "image/png",
          url: "https://dl/full",
        },
      ])
    ).toEqual({ kind: "picture", pictureId: ATT, preview: "https://dl/large" });
    expect(
      cellValue([{ id: ATT, type: "application/pdf", url: "https://dl/f" }])
    ).toBeNull();
  });
});
