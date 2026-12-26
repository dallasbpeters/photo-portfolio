import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { getSql } from "../../../api/_lib/db.js";
import { isPrintAction, printAction } from "../../../api/_lib/printOrders.js";
import { unseal } from "../../../api/_lib/sealed.js";

const KIT = "11111111-2222-3333-4444-555555555555";
const client = { email: "client@example.com", role: "member", userId: "u1" };
const admin = { email: "studio@example.com", role: "admin", userId: "a1" };

interface Query {
  text: string;
  values: unknown[];
}

/** A database that keeps each query and answers from a list, in order. */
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

const allowed = () => Promise.resolve(true);

describe("print actions", () => {
  beforeEach(() => {
    vi.stubEnv("JWT_SECRET", "test-secret-for-sealing");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("knows its own actions and no others", () => {
    expect(isPrintAction({ action: "portal.printOrder" })).toBe(true);
    expect(isPrintAction({ action: "portal.printerConnect" })).toBe(true);
    expect(isPrintAction({ action: "portal.stationerySave" })).toBe(false);
  });

  it("refuses a brand the user may not open", async () => {
    const { queries, sql } = fakeSql();
    const answer = await printAction(
      sql,
      client,
      { action: "portal.printFiles", kitId: KIT },
      () => Promise.resolve(false)
    );
    expect(answer.status).toBe(403);
    expect(queries).toHaveLength(0);
  });

  it("lets only the studio save a print file", async () => {
    const body = {
      action: "portal.printFileSave",
      kitId: KIT,
      name: "card.pdf",
      source: "board:frame",
      url: "https://blob.example/card.pdf",
    };
    const refused = await printAction(fakeSql().sql, client, body, allowed);
    expect(refused.status).toBe(403);
    const { queries, sql } = fakeSql();
    const saved = await printAction(sql, admin, body, allowed);
    expect(saved.status).toBe(200);
    expect(queries[0]?.text).toContain("INSERT INTO print_files");
  });

  it("checks a key with the printer, then keeps it sealed", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(Response.json({ orders: [] }))
    );
    vi.stubGlobal("fetch", fetchMock);
    const { queries, sql } = fakeSql();
    const answer = await printAction(
      sql,
      client,
      {
        action: "portal.printerConnect",
        apiKey: "sandbox-key-1234",
        kitId: KIT,
        sandbox: true,
        service: "prodigi",
      },
      allowed
    );
    expect(answer.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toContain("api.sandbox.prodigi.com");
    expect((init.headers as Record<string, string>)["X-API-Key"]).toBe(
      "sandbox-key-1234"
    );
    const [insert] = queries;
    expect(insert?.text).toContain("INSERT INTO printer_accounts");
    // Never the key itself: its seal, and its last four characters.
    expect(insert?.values).not.toContain("sandbox-key-1234");
    expect(unseal<string>(insert?.values[2])).toBe("sandbox-key-1234");
    expect(insert?.values[3]).toBe("1234");
  });

  it("says a refused key plainly and keeps nothing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("{}", { status: 401 })))
    );
    const { queries, sql } = fakeSql();
    const answer = await printAction(
      sql,
      client,
      {
        action: "portal.printerConnect",
        apiKey: "wrong-key-0000",
        kitId: KIT,
        service: "prodigi",
      },
      allowed
    );
    expect(answer.status).toBe(400);
    expect(answer.body).toEqual({
      error: "Prodigi refused the key. Is it a live key?",
    });
    expect(queries).toHaveLength(0);
  });

  it("orders only the brand's own print files", async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(
        Response.json({
          order: { id: "ord_1", status: { stage: "InProgress" } },
          outcome: "Created",
        })
      )
    );
    vi.stubGlobal("fetch", fetchMock);
    const { seal } = await import("../../../api/_lib/sealed.js");
    const { queries, sql } = fakeSql([
      [{ sandbox: true, sealed_key: seal("key-9999") }],
      [
        {
          bleed_in: 0.125,
          height_in: 2.29,
          id: "file-1",
          name: "card.pdf",
          pages: 2,
          updated_at: "2026-12-26T00:00:00Z",
          url: "https://blob.example/card.pdf",
          width_in: 3.62,
        },
      ],
    ]);
    const answer = await printAction(
      sql,
      client,
      {
        action: "portal.printOrder",
        assets: [
          { fileId: "file-1", printArea: "default" },
          { fileId: "someone-elses", printArea: "back" },
        ],
        copies: 250,
        kitId: KIT,
        recipient: {
          address: {
            countryCode: "gb",
            line1: "1 High Street",
            postalOrZipCode: "SW1A 1AA",
            townOrCity: "London",
          },
          name: "A Client",
        },
        service: "prodigi",
        shippingMethod: "Standard",
        sku: "GLOBAL-BUS-CARD",
      },
      allowed
    );
    expect(answer.status).toBe(200);
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const sent = JSON.parse(String(init.body));
    expect(sent.items[0].assets).toEqual([
      { printArea: "default", url: "https://blob.example/card.pdf" },
    ]);
    expect(sent.recipient.address.countryCode).toBe("GB");
    expect(sent.idempotencyKey).toBe(sent.merchantReference);
    expect(queries.at(-1)?.text).toContain("INSERT INTO print_orders");
  });

  it("asks for a whole address before ordering", async () => {
    const { seal } = await import("../../../api/_lib/sealed.js");
    const { sql } = fakeSql([[{ sandbox: false, sealed_key: seal("k-1234") }]]);
    const answer = await printAction(
      sql,
      client,
      {
        action: "portal.printOrder",
        assets: [{ fileId: "file-1", printArea: "default" }],
        copies: 10,
        kitId: KIT,
        recipient: { address: { line1: "1 High Street" }, name: "A" },
        service: "prodigi",
        shippingMethod: "Standard",
        sku: "GLOBAL-BUS-CARD",
      },
      allowed
    );
    expect(answer.status).toBe(400);
  });
});
