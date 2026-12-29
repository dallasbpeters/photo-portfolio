import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { getSql } from "../../../api/_lib/db.js";
import { settleCheckout } from "../../../api/_lib/printCheckout.js";
import { isPrintAction, printAction } from "../../../api/_lib/printOrders.js";

vi.mock("../../../api/_lib/notify.js", () => ({
  notify: vi.fn(() => Promise.resolve(null)),
}));

const KIT = "11111111-2222-3333-4444-555555555555";
const PRODUCT = "22222222-3333-4444-5555-666666666666";
const ORDER = "33333333-4444-5555-6666-777777777777";
const ORIGIN = "https://studio.example";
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

const act = (
  sql: ReturnType<typeof getSql>,
  user: typeof client,
  body: Record<string, unknown>
) => printAction(sql, user, { kitId: KIT, ...body }, allowed, ORIGIN);

const productRow = {
  assets: [{ fileId: "file-1", printArea: "default" }],
  attributes: { finish: "matte" },
  id: PRODUCT,
  label: "Business cards",
  service: "prodigi",
  sku: "GLOBAL-BUS-CARD",
};

const fileRow = {
  bleed_in: 0.125,
  height_in: 2.17,
  id: "file-1",
  name: "card.pdf",
  pages: 1,
  updated_at: "2026-12-26T00:00:00Z",
  url: "https://blob.example/card.pdf",
  width_in: 3.35,
};

const quotes = (total: string) =>
  Response.json({
    quotes: [
      {
        costSummary: {
          items: { amount: "10.00", currency: "GBP" },
          shipping: { amount: "2.34", currency: "GBP" },
          totalCost: { amount: total, currency: "GBP" },
          totalTax: { amount: "0.00", currency: "GBP" },
        },
        shipmentMethod: "Standard",
      },
    ],
  });

const paidOrderRow = {
  assets: [{ name: "card.pdf", printArea: "default", url: fileRow.url }],
  attributes: { finish: "matte" },
  copies: 250,
  id: ORDER,
  kit_id: KIT,
  label: "Business cards",
  paid: { amount: "12.34", currency: "GBP" },
  recipient: {
    address: {
      countryCode: "GB",
      line1: "1 High Street",
      postalOrZipCode: "SW1A 1AA",
      townOrCity: "London",
    },
    name: "A Client",
  },
  shipping_method: "Standard",
  sku: "GLOBAL-BUS-CARD",
};

const paidSession = {
  amount_total: 1234,
  currency: "gbp",
  customer_details: { email: "client@example.com", phone: "+44 1" },
  id: "cs_1",
  metadata: { print_order_id: ORDER },
  payment_status: "paid",
  shipping_details: {
    address: {
      city: "London",
      country: "GB",
      line1: "1 High Street",
      postal_code: "SW1A 1AA",
    },
    name: "A Client",
  },
};

const sentTo = (fetchMock: ReturnType<typeof vi.fn>, i: number) => {
  const [url, init] = fetchMock.mock.calls[i] as unknown as [
    string,
    RequestInit,
  ];
  return { body: String(init.body ?? ""), url };
};

describe("print actions", () => {
  beforeEach(() => {
    vi.stubEnv("PRODIGI_API_KEY", "studio-key");
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_1");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("knows its own actions and no others", () => {
    expect(isPrintAction({ action: "portal.printCheckout" })).toBe(true);
    expect(isPrintAction({ action: "portal.stationerySave" })).toBe(false);
  });

  it("refuses a brand the user may not open", async () => {
    const { queries, sql } = fakeSql();
    const answer = await printAction(
      sql,
      client,
      { action: "portal.printFiles", kitId: KIT },
      () => Promise.resolve(false),
      ORIGIN
    );
    expect(answer.status).toBe(403);
    expect(queries).toHaveLength(0);
  });

  it("lets only the studio save products and send held orders", async () => {
    for (const action of [
      "portal.printProductSave",
      "portal.printOrderRelease",
    ]) {
      const { queries, sql } = fakeSql();
      // biome-ignore lint/performance/noAwaitInLoops: one action at a time, each with its own database
      const refused = await act(sql, client, { action });
      expect(refused.status).toBe(403);
      expect(queries).toHaveLength(0);
    }
    const { queries, sql } = fakeSql();
    const saved = await act(sql, admin, {
      action: "portal.printFileSave",
      name: "card.pdf",
      source: "board:frame",
      url: `https://x.public.blob.vercel-storage.com/print-files/${KIT}/card.pdf`,
    });
    expect(saved.status).toBe(200);
    expect(queries[0]?.text).toContain("INSERT INTO print_files");
  });

  it("lets only the studio delete print files, with their products", async () => {
    const FILE = "55555555-6666-7777-8888-999999999999";
    const refusedDb = fakeSql();
    const refused = await act(refusedDb.sql, client, {
      action: "portal.printFileDelete",
      ids: [FILE],
    });
    expect(refused.status).toBe(403);
    expect(refusedDb.queries).toHaveLength(0);

    const { queries, sql } = fakeSql();
    const done = await act(sql, admin, {
      action: "portal.printFileDelete",
      ids: [FILE, "not-a-file"],
    });
    expect(done.status).toBe(200);
    // The products that print it, then the file, in this kit only.
    expect(queries[0]?.text).toContain("DELETE FROM print_products");
    expect(queries[0]?.values).toEqual([
      KIT,
      JSON.stringify([{ fileId: FILE }]),
    ]);
    expect(queries[1]?.text).toContain("DELETE FROM print_files");
    expect(queries[1]?.values).toEqual([FILE, KIT]);
    // The odd id is not sent to the database.
    expect(queries.filter((q) => q.text.startsWith("DELETE")).length).toBe(2);
  });

  it("keeps only a print file in the kit's own Blob folder", async () => {
    for (const url of [
      "https://blob.example/card.pdf",
      "https://x.public.blob.vercel-storage.com/print-files/other-kit/card.pdf",
    ]) {
      const { queries, sql } = fakeSql();
      // biome-ignore lint/performance/noAwaitInLoops: one address at a time, each with its own database
      const refused = await act(sql, admin, {
        action: "portal.printFileSave",
        name: "card.pdf",
        source: "board:frame",
        url,
      });
      expect(refused.status).toBe(400);
      expect(queries).toHaveLength(0);
    }
  });

  it("lets a client keep a print file only for a board they edit", async () => {
    const BOARD = "44444444-5555-6666-7777-888888888888";
    const file = {
      action: "portal.printFileSave",
      name: "card.pdf",
      source: `${BOARD}:frame-1`,
      url: `https://x.public.blob.vercel-storage.com/print-files/${KIT}/card-x.pdf`,
    };
    const viewer = fakeSql([[{ role: "viewer" }]]);
    expect((await act(viewer.sql, client, file)).status).toBe(403);
    expect(viewer.queries).toHaveLength(1);
    const stationery = fakeSql();
    expect(
      (await act(stationery.sql, client, { ...file, source: "stationery:s1" }))
        .status
    ).toBe(403);
    expect(stationery.queries).toHaveLength(0);
    const editor = fakeSql([[{ role: "editor" }]]);
    expect((await act(editor.sql, client, file)).status).toBe(200);
    expect(editor.queries[1]?.text).toContain("INSERT INTO print_files");
  });

  it("charges the client Prodigi's own price on Stripe", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(quotes("12.34"))
      .mockResolvedValueOnce(
        Response.json({ id: "cs_1", url: "https://checkout.stripe.com/c/1" })
      );
    vi.stubGlobal("fetch", fetchMock);
    const { queries, sql } = fakeSql([[productRow], [fileRow]]);
    const answer = await act(sql, client, {
      action: "portal.printCheckout",
      copies: 250,
      countryCode: "gb",
      productId: PRODUCT,
      returnPath: "/shared/acme/deliverables/print",
      shippingMethod: "Standard",
    });
    expect(answer).toEqual({
      body: { url: "https://checkout.stripe.com/c/1" },
      status: 200,
    });
    expect(sentTo(fetchMock, 0).url).toContain("api.prodigi.com/v4.0/quotes");
    const stripe = sentTo(fetchMock, 1);
    expect(stripe.url).toBe("https://api.stripe.com/v1/checkout/sessions");
    const form = new URLSearchParams(stripe.body);
    // Prodigi's total, no more: 12.34 GBP is 1234 pence.
    expect(form.get("line_items[0][price_data][unit_amount]")).toBe("1234");
    expect(form.get("line_items[0][price_data][currency]")).toBe("gbp");
    expect(form.get("shipping_address_collection[allowed_countries][0]")).toBe(
      "GB"
    );
    expect(form.get("success_url")).toBe(
      `${ORIGIN}/shared/acme/deliverables/print?print=paid`
    );
    const insert = queries.find((q) =>
      q.text.includes("INSERT INTO print_orders")
    );
    expect(insert?.text).toContain("'AwaitingPayment'");
    expect(form.get("metadata[print_order_id]")).toBe(insert?.values[0]);
    expect(queries.at(-1)?.text).toContain("stripe_session_id");
  });

  it("will not open a payment for someone else's product", async () => {
    vi.stubGlobal("fetch", vi.fn());
    const { sql } = fakeSql([[]]);
    const answer = await act(sql, client, {
      action: "portal.printCheckout",
      copies: 10,
      countryCode: "GB",
      productId: PRODUCT,
      returnPath: "/shared/acme",
      shippingMethod: "Standard",
    });
    expect(answer.status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("a paid checkout", () => {
  beforeEach(() => {
    vi.stubEnv("PRODIGI_API_KEY", "studio-key");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends the order to Prodigi at Stripe's delivery address", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(quotes("12.34"))
      .mockResolvedValueOnce(
        Response.json({
          order: { id: "ord_1", status: { stage: "InProgress" } },
          outcome: "Created",
        })
      );
    vi.stubGlobal("fetch", fetchMock);
    const { queries, sql } = fakeSql([[paidOrderRow]]);
    const settled = await settleCheckout(
      sql,
      "checkout.session.completed",
      paidSession
    );
    expect(settled).toBe("placed");
    const [claim] = queries;
    expect(claim?.text).toContain("stage = 'AwaitingPayment'");
    expect(JSON.parse(String(claim?.values[1]))).toMatchObject({
      address: { countryCode: "GB", line1: "1 High Street" },
      name: "A Client",
    });
    const order = JSON.parse(sentTo(fetchMock, 1).body);
    expect(order.idempotencyKey).toBe(ORDER);
    expect(order.items[0].assets).toEqual([
      { printArea: "default", url: fileRow.url },
    ]);
    expect(queries.at(-1)?.values).toContain("ord_1");
  });

  it("holds the order when Prodigi's price went up", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(quotes("15.00"));
    vi.stubGlobal("fetch", fetchMock);
    const { queries, sql } = fakeSql([[paidOrderRow]]);
    const settled = await settleCheckout(
      sql,
      "checkout.session.completed",
      paidSession
    );
    expect(settled).toBe("held");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(queries.at(-1)?.text).toContain("stage = 'OnHold'");
    expect(queries.at(-1)?.values[0]).toContain("12.34 GBP to 15.00 GBP");
  });

  it("sends an order once, however often Stripe tells", async () => {
    vi.stubGlobal("fetch", vi.fn());
    // The order already left AwaitingPayment: the claim moves nothing.
    const { sql } = fakeSql([[]]);
    const settled = await settleCheckout(
      sql,
      "checkout.session.completed",
      paidSession
    );
    expect(settled).toBe("ignored");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("marks an unpaid checkout as expired", async () => {
    const { queries, sql } = fakeSql([[{ id: ORDER }]]);
    const settled = await settleCheckout(sql, "checkout.session.expired", {
      ...paidSession,
      payment_status: "unpaid",
    });
    expect(settled).toBe("expired");
    expect(queries[0]?.text).toContain("stage = 'Expired'");
  });
});
