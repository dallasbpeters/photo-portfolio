import {
  isPrinterService,
  type PrinterService,
  type PrintFile,
  type PrintOrder,
  type PrintProduct,
} from "../../config/printers.js";
import { mockupPlanOf } from "../../config/printMockupPlan.js";
import { rangeProducts } from "../../config/printRange.js";
import { boardRoleFor } from "./boardAccess.js";
import type { Answer } from "./clientPortal.js";
import { GELATO_CATALOGS, gelatoKey, searchCatalog } from "./gelato.js";
import {
  productQuotes,
  productRow,
  releaseOrder,
  startCheckout,
} from "./printCheckout.js";
import {
  AREA,
  attributesOf,
  copiesOf,
  countryOf,
  listCardPairs,
  listFiles,
  ok,
  refuse,
  type Session,
  SKU,
  type Sql,
  text,
  UUID,
} from "./printCommon.js";
import { printerFor } from "./printers.js";
import { PrinterError } from "./prodigi.js";

/**
 * Printing from the client area (docs/plans/print-orders.md,
 * db/patches/082_print_orders.sql, 083_print_checkout.sql). The studio keeps
 * each deliverable's print-ready PDF here (the Mac kit sync) and sets up
 * products from them. The client orders one and pays the printer's own price
 * by card (printCheckout.ts); the studio's Prodigi or Gelato account prints
 * it (printers.ts).
 *
 *   portal.printFiles          the kit's print files
 *   portal.printFileSave       the studio (the Mac sync) saves one, or a
 *                              client, for a design on a board they edit
 *   portal.printProducts       what the client can order
 *   portal.printProductLookup  { service, sku } the printer's product (admin)
 *   portal.printCatalog        { catalog?, chosen } Gelato's catalog (admin)
 *   portal.printProductSave    { id?, service, label, sku, attributes,
 *                                assets } (admin only)
 *   portal.printProductDelete  { id } (admin only)
 *   portal.printFileDelete     { ids } print files and the products
 *                              that print them (admin only)
 *   portal.printQuote          { productId, copies, countryCode }
 *   portal.printCheckout       { productId, copies, countryCode,
 *                                shippingMethod, returnPath } → { url }
 *   portal.printOrders         the kit's orders, open ones checked again
 *   portal.printOrderRelease   { orderId } send a held order (admin only)
 *
 * Every action names a kit the user may open (checked by the caller).
 */

const SOURCE = /^[\w:-]{1,120}$/;
/** A canvas design's source: "<boardId>:<frameId>". */
const FRAME_SOURCE =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):[\w-]{1,80}$/i;

/** A file in this kit's print-files folder in Blob storage, and nowhere else. */
const isKitPrintFile = (url: string, kitId: string): boolean => {
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      u.hostname.endsWith(".public.blob.vercel-storage.com") &&
      u.pathname.startsWith(`/print-files/${kitId}/`)
    );
  } catch {
    return false;
  }
};

/**
 * Who may keep a print file. The studio (the Mac sync); and a client, for a
 * canvas design on a board they may edit, printed from the client area.
 */
const mayKeep = async (
  sql: Sql,
  user: Session,
  source: string
): Promise<boolean> => {
  if (user.role === "admin") {
    return true;
  }
  const boardId = FRAME_SOURCE.exec(source)?.[1];
  return boardId
    ? (await boardRoleFor(sql, user.userId, boardId)) === "editor"
    : false;
};
/** How many open orders are checked with the printer on one listing. */
const CHECK_AT_ONCE = 5;
const MAX_PRODUCTS = 40;

const serviceOf = (value: unknown): PrinterService =>
  isPrinterService(value) ? value : "prodigi";

const finite = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;

const saveFile = async (
  sql: Sql,
  user: Session,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const source = text(body.source, 120);
  const name = text(body.name, 200);
  const url = text(body.url, 2000);
  if (!(SOURCE.test(source) && name && isKitPrintFile(url, kitId))) {
    return refuse(400, "A print file needs a source, a name and its address");
  }
  if (!(await mayKeep(sql, user, source))) {
    return refuse(403, "You can't print that design");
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

const listProducts = async (
  sql: Sql,
  kitId: string
): Promise<PrintProduct[]> => {
  const rows = (await sql`
    SELECT id, label, service, sku, attributes, assets FROM print_products
    WHERE kit_id = ${kitId} ORDER BY label`) as (Omit<
    PrintProduct,
    "service"
  > & { service: string })[];
  const own = rows.flatMap((r) =>
    isPrinterService(r.service)
      ? [
          {
            assets: r.assets ?? [],
            attributes: r.attributes ?? {},
            id: r.id,
            label: r.label,
            service: r.service,
            sku: r.sku,
          },
        ]
      : []
  );
  // The built-in range (config/printRange.ts): each designed print, no setup.
  const files = await listFiles(sql, kitId);
  const pairs = await listCardPairs(sql, kitId);
  // Each with the address its mockup is kept at (printMockupRender.ts), so
  // the page shows it at once; one not drawn yet is drawn when asked.
  return [...rangeProducts(files, pairs), ...own].map((product) => {
    const plan = mockupPlanOf(kitId, product, files);
    return plan ? { ...product, mockupUrl: plan.url } : product;
  });
};

/** A kit's products and print files, for drawing their mockups. */
export const kitPrintProducts = async (
  sql: Sql,
  kitId: string
): Promise<{ files: PrintFile[]; products: PrintProduct[] }> => ({
  files: await listFiles(sql, kitId),
  products: await listProducts(sql, kitId),
});

/**
 * The studio sets up a product: checked with Prodigi, so its code is real
 * and every side it must print has one of this kit's files.
 */
const saveProduct = async (
  sql: Sql,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const label = text(body.label, 120);
  const sku = text(body.sku, 160);
  const service: PrinterService = serviceOf(body.service);
  if (!(label && SKU.test(sku))) {
    return refuse(
      400,
      "Give the product a name and the printer's product code"
    );
  }
  const id = body.id === undefined ? null : body.id;
  if (id !== null && !(typeof id === "string" && UUID.test(id))) {
    return refuse(400, "That product is not known");
  }
  const files = await listFiles(sql, kitId);
  const wanted = Array.isArray(body.assets) ? body.assets.slice(0, 10) : [];
  const assets = wanted.flatMap((raw) => {
    const a = (raw ?? {}) as Record<string, unknown>;
    const printArea = text(a.printArea, 40);
    const file = files.find((f) => f.id === a.fileId);
    return file && AREA.test(printArea) ? [{ fileId: file.id, printArea }] : [];
  });
  const printer = printerFor(service);
  const found = await printer.product(printer.key(), sku);
  const missing = found.printAreas.find(
    (area) => area.required && !assets.some((a) => a.printArea === area.name)
  );
  if (missing || assets.length === 0) {
    return refuse(
      400,
      `Choose a print file for the ${missing?.name ?? "default"} side`
    );
  }
  const values = {
    assets: JSON.stringify(assets),
    attributes: JSON.stringify(attributesOf(body.attributes)),
  };
  if (id) {
    const rows = (await sql`
      UPDATE print_products SET label = ${label}, service = ${service},
        sku = ${found.sku},
        attributes = ${values.attributes}::jsonb,
        assets = ${values.assets}::jsonb, updated_at = now()
      WHERE id = ${id} AND kit_id = ${kitId} RETURNING id`) as {
      id: string;
    }[];
    if (rows.length === 0) {
      return refuse(404, "That product is gone");
    }
  } else {
    const [{ count }] = (await sql`
      SELECT count(*)::int AS count FROM print_products
      WHERE kit_id = ${kitId}`) as { count: number }[];
    if (count >= MAX_PRODUCTS) {
      return refuse(400, `A brand can have ${MAX_PRODUCTS} print products`);
    }
    await sql`
      INSERT INTO print_products (kit_id, label, service, sku, attributes, assets)
      VALUES (${kitId}, ${label}, ${service}, ${found.sku},
        ${values.attributes}::jsonb, ${values.assets}::jsonb)`;
  }
  return ok(await listProducts(sql, kitId));
};

/**
 * The studio takes print files off the kit, and the products set up to
 * print them, which could not be ordered without them. The PDFs stay in
 * Blob storage: an order already placed may still be reading one. A kit
 * sync makes a file again while its design is still on a board.
 */
const deleteFiles = async (
  sql: Sql,
  kitId: string,
  raw: unknown
): Promise<Answer> => {
  const ids = (Array.isArray(raw) ? raw.slice(0, 20) : []).filter(
    (id): id is string => typeof id === "string" && UUID.test(id)
  );
  if (ids.length === 0) {
    return refuse(400, "Choose a print file to delete");
  }
  for (const id of ids) {
    // biome-ignore lint/performance/noAwaitInLoops: a few rows, one at a time.
    await sql`DELETE FROM print_products
      WHERE kit_id = ${kitId}
        AND assets @> ${JSON.stringify([{ fileId: id }])}::jsonb`;
    await sql`DELETE FROM print_files WHERE id = ${id} AND kit_id = ${kitId}`;
  }
  return ok({
    files: await listFiles(sql, kitId),
    products: await listProducts(sql, kitId),
  });
};

interface OrderRow {
  copies: number;
  cost: PrintOrder["cost"];
  created_at: string;
  external_id: string | null;
  id: string;
  label: string;
  paid: PrintOrder["paid"];
  problem: string | null;
  sandbox: boolean;
  service: string;
  shipping_method: string | null;
  sku: string;
  stage: string;
}

/** Prodigi's stages that can still change. */
const OPEN = new Set(["InProgress"]);

const refreshStages = async (sql: Sql, rows: OrderRow[]): Promise<void> => {
  const open = rows
    .filter((r) => OPEN.has(r.stage) && r.external_id)
    .slice(0, CHECK_AT_ONCE);
  if (open.length === 0) {
    return;
  }
  await Promise.all(
    open.map(async (row) => {
      const printer = printerFor(row.service);
      const stage = await Promise.resolve()
        .then(() => printer.orderStage(printer.key(), row.external_id ?? ""))
        .catch(() => null);
      if (stage && stage !== row.stage) {
        row.stage = stage;
        await sql`UPDATE print_orders SET stage = ${stage}, updated_at = now()
          WHERE id = ${row.id}`;
      }
    })
  );
};

const listOrders = async (
  sql: Sql,
  user: Session,
  kitId: string
): Promise<PrintOrder[]> => {
  const rows = (await sql`
    SELECT id, service, external_id, sandbox, sku, label, copies, stage, cost,
      paid, problem, shipping_method, created_at
    FROM print_orders WHERE kit_id = ${kitId}
      AND NOT (stage = 'Expired' AND paid IS NULL)
    ORDER BY created_at DESC LIMIT 50`) as OrderRow[];
  await refreshStages(sql, rows).catch(() => undefined);
  const studio = user.role === "admin";
  return rows.flatMap((r) =>
    isPrinterService(r.service)
      ? [
          {
            copies: r.copies,
            cost: r.cost,
            createdAt: new Date(r.created_at).toISOString(),
            externalId: r.external_id,
            id: r.id,
            label: r.label,
            paid: r.paid,
            problem: studio ? r.problem : null,
            sandbox: r.sandbox,
            service: r.service,
            shippingMethod: r.shipping_method,
            sku: r.sku,
            stage: r.stage,
          },
        ]
      : []
  );
};

const quoteProduct = async (
  sql: Sql,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer> => {
  const found = await productRow(sql, kitId, body.productId);
  const copies = copiesOf(body.copies);
  const countryCode = countryOf(body.countryCode);
  if (!found) {
    return refuse(404, "That print product is gone. Reload the page.");
  }
  if (!(copies && countryCode)) {
    return refuse(400, "Enter the copies and the country it goes to");
  }
  return ok(await productQuotes(found, copies, countryCode));
};

/** Actions only the studio may take. */
const studioAnswer = async (
  sql: Sql,
  kitId: string,
  body: Record<string, unknown>
): Promise<Answer | null> => {
  switch (body.action) {
    case "portal.printProductLookup": {
      const sku = text(body.sku, 160);
      const printer = printerFor(serviceOf(body.service));
      return SKU.test(sku)
        ? ok(await printer.product(printer.key(), sku))
        : refuse(400, "Enter the printer's product code");
    }
    case "portal.printCatalog": {
      const catalog = text(body.catalog, 60);
      if (!catalog) {
        return ok({ catalogs: GELATO_CATALOGS });
      }
      return ok(
        await searchCatalog(gelatoKey(), catalog, attributesOf(body.chosen))
      );
    }
    case "portal.printProductSave":
      return await saveProduct(sql, kitId, body);
    case "portal.printProductDelete":
      if (typeof body.id === "string" && UUID.test(body.id)) {
        await sql`DELETE FROM print_products
          WHERE id = ${body.id} AND kit_id = ${kitId}`;
      }
      return ok(await listProducts(sql, kitId));
    case "portal.printFileDelete":
      return await deleteFiles(sql, kitId, body.ids);
    case "portal.printOrderRelease":
      return await releaseOrder(sql, kitId, body.orderId);
    default:
      return null;
  }
};

const STUDIO_ONLY = new Set([
  "portal.printCatalog",
  "portal.printProductLookup",
  "portal.printProductSave",
  "portal.printProductDelete",
  "portal.printFileDelete",
  "portal.printOrderRelease",
]);

const answer = async (
  sql: Sql,
  user: Session,
  kitId: string,
  body: Record<string, unknown>,
  origin: string
): Promise<Answer> => {
  if (STUDIO_ONLY.has(String(body.action))) {
    return user.role === "admin"
      ? ((await studioAnswer(sql, kitId, body)) ??
          refuse(400, "Unknown print action"))
      : refuse(403, "Only the studio can do that");
  }
  switch (body.action) {
    case "portal.printFiles":
      return ok(await listFiles(sql, kitId));
    case "portal.printFileSave":
      return await saveFile(sql, user, kitId, body);
    case "portal.printProducts":
      return ok(await listProducts(sql, kitId));
    case "portal.printQuote":
      return await quoteProduct(sql, kitId, body);
    case "portal.printCheckout":
      return await startCheckout(sql, user, kitId, body, origin);
    case "portal.printOrders":
      return ok(await listOrders(sql, user, kitId));
    default:
      return refuse(400, "Unknown print action");
  }
};

/** Whether a request body is one of these actions. */
export const isPrintAction = (body: Record<string, unknown>): boolean =>
  typeof body.action === "string" && body.action.startsWith("portal.print");

/** A print action, for a kit the caller has checked the user may open. */
export const printAction = async (
  sql: Sql,
  user: Session,
  body: Record<string, unknown>,
  mayOpen: (kitId: string) => Promise<boolean>,
  origin: string
): Promise<Answer> => {
  const kitId = text(body.kitId, 36);
  if (!(UUID.test(kitId) && (await mayOpen(kitId)))) {
    return refuse(403, "That brand isn't shared with you");
  }
  try {
    return await answer(sql, user, kitId, body, origin);
  } catch (err) {
    if (err instanceof PrinterError) {
      return refuse(err.status, err.message);
    }
    throw err;
  }
};
