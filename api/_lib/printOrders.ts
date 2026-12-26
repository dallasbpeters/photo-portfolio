import { randomUUID } from "node:crypto";
import {
  isPrinterService,
  type PrinterAccount,
  type PrintFile,
  type PrintOrder,
  type PrintRecipient,
  SHIPPING_METHODS,
  type ShippingMethod,
} from "../../config/printers.js";
import type { Answer } from "./clientPortal.js";
import type { getSql } from "./db.js";
import {
  checkKey,
  createOrder,
  orderStage,
  PrinterError,
  type PrinterKey,
  product,
  quote,
} from "./prodigi.js";
import { seal, unseal } from "./sealed.js";

/**
 * Print orders from the client area (docs/plans/print-orders.md,
 * db/patches/082_print_orders.sql). The studio keeps each deliverable's
 * print-ready PDF here (the Mac kit sync); the client connects their own
 * printer account and orders those files from it. The printer bills them.
 *
 *   portal.printFiles        the kit's print files
 *   portal.printFileSave     the studio saves one (admin only)
 *   portal.printerAccounts   the connected printers (never the key)
 *   portal.printerConnect    { service, apiKey, sandbox }
 *   portal.printerDisconnect { service }
 *   portal.printProduct      { service, sku }
 *   portal.printQuote        { service, sku, copies, attributes, printAreas, countryCode }
 *   portal.printOrder        { service, sku, copies, attributes, shippingMethod,
 *                              assets: [{ printArea, fileId }], recipient }
 *   portal.printOrders       the kit's orders, open ones checked again
 *
 * Every action names a kit the user may open (checked by the caller).
 */

type Sql = ReturnType<typeof getSql>;

interface Session {
  email: string;
  role: string;
  userId: string;
}

const UUID = /^[0-9a-f-]{36}$/i;
const SKU = /^[\w.-]{2,80}$/;
const COUNTRY = /^[A-Z]{2}$/;
const AREA = /^[\w-]{1,40}$/;
const SOURCE = /^[\w:-]{1,120}$/;
const MAX_COPIES = 10_000;
/** How many open orders are checked with the printer on one listing. */
const CHECK_AT_ONCE = 5;

const refuse = (status: number, error: string): Answer => ({
  body: { error },
  status,
});
const ok = (body: unknown): Answer => ({ body, status: 200 });

const text = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
const optional = (value: unknown, max: number): string | undefined =>
  text(value, max) || undefined;

/** The account's key, opened; null when none is connected. */
const keyFor = async (
  sql: Sql,
  kitId: string,
  service: string
): Promise<PrinterKey | null> => {
  const rows = (await sql`
    SELECT sealed_key, sandbox FROM printer_accounts
    WHERE kit_id = ${kitId} AND service = ${service}`) as {
    sandbox: boolean;
    sealed_key: string;
  }[];
  const [row] = rows;
  const key = row ? unseal<string>(row.sealed_key) : null;
  return row && key ? { key, sandbox: row.sandbox } : null;
};

const listFiles = async (sql: Sql, kitId: string): Promise<PrintFile[]> => {
  const rows = (await sql`
    SELECT id, name, url, width_in, height_in, bleed_in, pages, updated_at
    FROM print_files WHERE kit_id = ${kitId} ORDER BY name`) as {
    bleed_in: number;
    height_in: number | null;
    id: string;
    name: string;
    pages: number;
    updated_at: string;
    url: string;
    width_in: number | null;
  }[];
  return rows.map((r) => ({
    bleedIn: r.bleed_in,
    heightIn: r.height_in,
    id: r.id,
    name: r.name,
    pages: r.pages,
    updatedAt: new Date(r.updated_at).toISOString(),
    url: r.url,
    widthIn: r.width_in,
  }));
};

const finite = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;

const saveFile = async (
  sql: Sql,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const source = text(body.source, 120);
  const name = text(body.name, 200);
  const url = text(body.url, 2000);
  if (!(SOURCE.test(source) && name && url.startsWith("https://"))) {
    return refuse(400, "A print file needs a source, a name and its address");
  }
  await sql`
    INSERT INTO print_files
      (kit_id, source, name, url, design, width_in, height_in, bleed_in, pages)
    VALUES (${kitId}, ${source}, ${name}, ${url}, ${text(body.design, 200)},
      ${finite(body.widthIn)}, ${finite(body.heightIn)},
      ${finite(body.bleedIn) ?? 0}, ${Math.round(finite(body.pages) ?? 1)})
    ON CONFLICT (kit_id, source) DO UPDATE SET
      name = EXCLUDED.name, url = EXCLUDED.url, design = EXCLUDED.design,
      width_in = EXCLUDED.width_in, height_in = EXCLUDED.height_in,
      bleed_in = EXCLUDED.bleed_in, pages = EXCLUDED.pages,
      updated_at = now()`;
  return ok({ saved: true });
};

const listAccounts = async (
  sql: Sql,
  kitId: string
): Promise<PrinterAccount[]> => {
  const rows = (await sql`
    SELECT service, key_hint, sandbox, created_at FROM printer_accounts
    WHERE kit_id = ${kitId} ORDER BY service`) as {
    created_at: string;
    key_hint: string;
    sandbox: boolean;
    service: string;
  }[];
  return rows.flatMap((r) =>
    isPrinterService(r.service)
      ? [
          {
            connectedAt: new Date(r.created_at).toISOString(),
            keyHint: r.key_hint,
            sandbox: r.sandbox,
            service: r.service,
          },
        ]
      : []
  );
};

const connect = async (
  sql: Sql,
  user: Session,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const apiKey = text(body.apiKey, 200);
  if (apiKey.length < 8) {
    return refuse(400, "Paste the whole API key");
  }
  const key = { key: apiKey, sandbox: body.sandbox === true };
  // Checked before it is kept, so a wrong key is said at once.
  await checkKey(key);
  await sql`
    INSERT INTO printer_accounts
      (kit_id, service, sealed_key, key_hint, sandbox, connected_by)
    VALUES (${kitId}, ${String(body.service)}, ${seal(apiKey)},
      ${apiKey.slice(-4)}, ${key.sandbox}, ${user.email})
    ON CONFLICT (kit_id, service) DO UPDATE SET
      sealed_key = EXCLUDED.sealed_key, key_hint = EXCLUDED.key_hint,
      sandbox = EXCLUDED.sandbox, connected_by = EXCLUDED.connected_by,
      created_at = now()`;
  return ok(await listAccounts(sql, kitId));
};

const attributesOf = (value: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [name, v] of Object.entries(value).slice(0, 20)) {
      if (AREA.test(name) && typeof v === "string" && v.length <= 60) {
        out[name] = v;
      }
    }
  }
  return out;
};

const copiesOf = (value: unknown): number | null =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 1 &&
  value <= MAX_COPIES
    ? value
    : null;

const recipientOf = (value: unknown): PrintRecipient | null => {
  const r = (value ?? {}) as Record<string, unknown>;
  const a = (r.address ?? {}) as Record<string, unknown>;
  const countryCode = text(a.countryCode, 2).toUpperCase();
  const recipient: PrintRecipient = {
    address: {
      countryCode,
      line1: text(a.line1, 200),
      line2: optional(a.line2, 200),
      postalOrZipCode: text(a.postalOrZipCode, 20),
      stateOrCounty: optional(a.stateOrCounty, 100),
      townOrCity: text(a.townOrCity, 100),
    },
    email: optional(r.email, 200),
    name: text(r.name, 200),
    phoneNumber: optional(r.phoneNumber, 40),
  };
  const { address } = recipient;
  return recipient.name &&
    address.line1 &&
    address.townOrCity &&
    address.postalOrZipCode &&
    COUNTRY.test(countryCode)
    ? recipient
    : null;
};

const placeOrder = async (
  sql: Sql,
  user: Session,
  kitId: string,
  key: PrinterKey,
  body: Record<string, unknown>
): Promise<Answer> => {
  const sku = text(body.sku, 80);
  const copies = copiesOf(body.copies);
  const shippingMethod = SHIPPING_METHODS.find(
    (m) => m === body.shippingMethod
  ) as ShippingMethod | undefined;
  const recipient = recipientOf(body.recipient);
  const wanted = Array.isArray(body.assets) ? body.assets.slice(0, 10) : [];
  if (!(SKU.test(sku) && copies && shippingMethod && recipient)) {
    return refuse(400, "Fill in the product, copies, shipping and address");
  }
  const files = await listFiles(sql, kitId);
  const assets = wanted.flatMap((raw) => {
    const a = (raw ?? {}) as Record<string, unknown>;
    const printArea = text(a.printArea, 40);
    const file = files.find((f) => f.id === a.fileId);
    return file && AREA.test(printArea)
      ? [{ name: file.name, printArea, url: file.url }]
      : [];
  });
  if (assets.length === 0) {
    return refuse(400, "Choose a print file for each printed side");
  }
  const id = randomUUID();
  const placed = await createOrder(key, {
    idempotencyKey: id,
    item: {
      assets: assets.map(({ printArea, url }) => ({ printArea, url })),
      attributes: attributesOf(body.attributes),
      copies,
      sku,
    },
    merchantReference: id,
    recipient,
    shippingMethod,
  });
  await sql`
    INSERT INTO print_orders
      (id, kit_id, service, external_id, sandbox, sku, copies, files, stage, placed_by)
    VALUES (${id}, ${kitId}, ${String(body.service)}, ${placed.id},
      ${key.sandbox}, ${sku}, ${copies},
      ${JSON.stringify(assets.map(({ name, printArea }) => ({ name, printArea })))}::jsonb,
      ${placed.stage}, ${user.email})`;
  return ok({ externalId: placed.id, id, stage: placed.stage });
};

interface OrderRow {
  copies: number;
  cost: PrintOrder["cost"];
  created_at: string;
  external_id: string;
  files: PrintOrder["files"];
  id: string;
  sandbox: boolean;
  service: string;
  sku: string;
  stage: string;
}

const listOrders = async (sql: Sql, kitId: string): Promise<PrintOrder[]> => {
  const rows = (await sql`
    SELECT id, service, external_id, sandbox, sku, copies, files, stage, cost,
      created_at
    FROM print_orders WHERE kit_id = ${kitId}
    ORDER BY created_at DESC LIMIT 50`) as OrderRow[];
  // Open orders are asked about again, a few at a time.
  const open = rows
    .filter((r) => r.stage === "InProgress")
    .slice(0, CHECK_AT_ONCE);
  await Promise.all(
    open.map(async (row) => {
      const key = await keyFor(sql, kitId, row.service);
      const stage = key
        ? await orderStage(key, row.external_id).catch(() => null)
        : null;
      if (stage && stage !== row.stage) {
        row.stage = stage;
        await sql`UPDATE print_orders SET stage = ${stage}, updated_at = now()
          WHERE id = ${row.id}`;
      }
    })
  );
  return rows.flatMap((r) =>
    isPrinterService(r.service)
      ? [
          {
            copies: r.copies,
            cost: r.cost,
            createdAt: new Date(r.created_at).toISOString(),
            externalId: r.external_id,
            files: r.files ?? [],
            id: r.id,
            sandbox: r.sandbox,
            service: r.service,
            sku: r.sku,
            stage: r.stage,
          },
        ]
      : []
  );
};

/** The actions that need a connected printer. */
const withPrinter = async (
  sql: Sql,
  user: Session,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const key = await keyFor(sql, kitId, String(body.service));
  if (!key) {
    return refuse(400, "Connect the printer account first");
  }
  if (body.action === "portal.printOrder") {
    return await placeOrder(sql, user, kitId, key, body);
  }
  const sku = text(body.sku, 80);
  if (!SKU.test(sku)) {
    return refuse(400, "Enter the printer's product code");
  }
  if (body.action === "portal.printProduct") {
    return ok(await product(key, sku));
  }
  const copies = copiesOf(body.copies);
  const countryCode = text(body.countryCode, 2).toUpperCase();
  const printAreas = (Array.isArray(body.printAreas) ? body.printAreas : [])
    .filter((a): a is string => typeof a === "string" && AREA.test(a))
    .slice(0, 10);
  if (!(copies && COUNTRY.test(countryCode))) {
    return refuse(400, "Enter the copies and the country it goes to");
  }
  return ok(
    await quote(
      key,
      {
        attributes: attributesOf(body.attributes),
        copies,
        printAreas: printAreas.length ? printAreas : ["default"],
        sku,
      },
      countryCode
    )
  );
};

const answer = async (
  sql: Sql,
  user: Session,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  switch (body.action) {
    case "portal.printFiles":
      return ok(await listFiles(sql, kitId));
    case "portal.printFileSave":
      return user.role === "admin"
        ? await saveFile(sql, kitId, body)
        : refuse(403, "Only the studio makes print files");
    case "portal.printerAccounts":
      return ok(await listAccounts(sql, kitId));
    case "portal.printOrders":
      return ok(await listOrders(sql, kitId));
    default:
      break;
  }
  if (!isPrinterService(body.service)) {
    return refuse(400, "Choose a printer");
  }
  switch (body.action) {
    case "portal.printerConnect":
      return await connect(sql, user, kitId, body);
    case "portal.printerDisconnect":
      await sql`DELETE FROM printer_accounts
        WHERE kit_id = ${kitId} AND service = ${body.service}`;
      return ok(await listAccounts(sql, kitId));
    case "portal.printProduct":
    case "portal.printQuote":
    case "portal.printOrder":
      return await withPrinter(sql, user, kitId, body);
    default:
      return refuse(400, "Unknown print action");
  }
};

/** Whether a request body is one of these actions. */
export const isPrintAction = (body: Record<string, unknown>): boolean =>
  typeof body.action === "string" &&
  (body.action.startsWith("portal.print") ||
    body.action.startsWith("portal.printer"));

/** A print action, for a kit the caller has checked the user may open. */
export const printAction = async (
  sql: Sql,
  user: Session,
  body: Record<string, unknown>,
  mayOpen: (kitId: string) => Promise<boolean>
): Promise<Answer> => {
  const kitId = text(body.kitId, 36);
  if (!(UUID.test(kitId) && (await mayOpen(kitId)))) {
    return refuse(403, "That brand isn't shared with you");
  }
  try {
    return await answer(sql, user, kitId, body);
  } catch (err) {
    if (err instanceof PrinterError) {
      return refuse(err.status, err.message);
    }
    throw err;
  }
};
