import { randomUUID } from "node:crypto";
import {
  isShippingMethod,
  type Money,
  type PrintQuote,
  type PrintRecipient,
  type ShippingMethod,
} from "../../config/printers.js";
import { RANGE_ID, rangeProducts } from "../../config/printRange.js";
import type { Answer } from "./clientPortal.js";
import { notify } from "./notify.js";
import {
  copiesOf,
  countryOf,
  listCardPairs,
  listFiles,
  ok,
  refuse,
  type Session,
  type Sql,
  text,
  UUID,
} from "./printCommon.js";
import { printerFor } from "./printers.js";
import { PrinterError } from "./prodigi.js";
import {
  createCheckoutSession,
  minorUnits,
  StripeError,
  StripeNotConfiguredError,
} from "./stripe.js";

/**
 * Paying for prints (docs/plans/print-orders.md). The client pays the printer's
 * own price, no more, through Stripe Checkout; Stripe asks for the delivery
 * address. When Stripe says it is paid (api/webhooks/stripe.ts), the order
 * goes to the printer (Prodigi or Gelato, printers.ts) on the studio's
 * account. If its price went up in the meantime, or it refuses the order,
 * the order is held for the studio.
 *
 *   AwaitingPayment → Placing → InProgress (the printer's stages after that)
 *                            ↘ OnHold → (studio sends it) → InProgress
 *   AwaitingPayment → Expired (the client did not pay)
 */

/** Stripe's form stays open this long; the price is asked again after it. */
const CHECKOUT_SECONDS = 60 * 60;

interface ProductRow {
  assets: { fileId: string; printArea: string }[];
  attributes: Record<string, string>;
  id: string;
  label: string;
  service: string;
  sku: string;
}

export const productRow = async (
  sql: Sql,
  kitId: string,
  id: unknown
): Promise<ProductRow | null> => {
  if (typeof id === "string" && RANGE_ID.test(id)) {
    // A built-in range product: made again from the kit's own print files.
    const found = rangeProducts(
      await listFiles(sql, kitId),
      await listCardPairs(sql, kitId)
    ).find((p) => p.id === id);
    return found
      ? {
          assets: found.assets,
          attributes: found.attributes,
          id: found.id,
          label: found.label,
          service: found.service,
          sku: found.sku,
        }
      : null;
  }
  if (!(typeof id === "string" && UUID.test(id))) {
    return null;
  }
  const rows = (await sql`
    SELECT id, label, service, sku, attributes, assets FROM print_products
    WHERE id = ${id} AND kit_id = ${kitId}`) as ProductRow[];
  return rows[0] ?? null;
};

/** The quote for one shipping method, or null. */
const quoteFor = (
  quotes: PrintQuote[],
  method: ShippingMethod
): PrintQuote | null =>
  quotes.find((q) => q.method.toLowerCase() === method.toLowerCase()) ?? null;

/** The printer's price for a product, for every shipping method. */
export const productQuotes = (
  product: ProductRow,
  copies: number,
  countryCode: string
): Promise<PrintQuote[]> => {
  if (!product.sku) {
    return Promise.reject(
      new PrinterError(
        "The printer can't make this one yet. Download the PDF for a local printer.",
        { status: 400 }
      )
    );
  }
  const printer = printerFor(product.service);
  return printer.quote(
    printer.key(),
    {
      attributes: product.attributes,
      copies,
      printAreas: product.assets.map((a) => a.printArea),
      sku: product.sku,
    },
    countryCode
  );
};

const paymentFailure = (err: unknown): Answer | null => {
  if (err instanceof StripeNotConfiguredError) {
    return refuse(503, "Card payments are not set up yet.");
  }
  if (err instanceof StripeError) {
    console.error("[print checkout stripe]", err.status, err.message);
    return refuse(502, `Stripe: ${err.message}`);
  }
  return null;
};

/**
 * Opens a Stripe Checkout page at the printer's price for this product, copies,
 * country and shipping. The order is kept, waiting for payment.
 */
export const startCheckout = async (
  sql: Sql,
  user: Session,
  kitId: string,
  body: Record<string, unknown>,
  origin: string
): Promise<Answer> => {
  const product = await productRow(sql, kitId, body.productId);
  const copies = copiesOf(body.copies);
  const countryCode = countryOf(body.countryCode);
  const method = isShippingMethod(body.shippingMethod)
    ? body.shippingMethod
    : null;
  const returnPath = text(body.returnPath, 300);
  if (!product) {
    return refuse(404, "That print product is gone. Reload the page.");
  }
  if (!(copies && countryCode && method && returnPath.startsWith("/shared"))) {
    return refuse(400, "Choose the copies, the country and the shipping");
  }
  const files = await listFiles(sql, kitId);
  const assets = product.assets.map((a) => {
    const file = files.find((f) => f.id === a.fileId);
    return file
      ? { name: file.name, printArea: a.printArea, url: file.url }
      : null;
  });
  if (assets.length === 0 || assets.some((a) => a === null)) {
    return refuse(409, "A print file of this product is missing. Ask us.");
  }
  const printer = printerFor(product.service);
  const key = printer.key();
  const price = quoteFor(
    await productQuotes(product, copies, countryCode),
    method
  )?.total;
  const amount = price ? minorUnits(price.amount, price.currency) : null;
  if (!(price && amount)) {
    return refuse(502, `${printer.label} gave no price for that shipping.`);
  }
  const id = randomUUID();
  await sql`
    INSERT INTO print_orders
      (id, kit_id, service, sandbox, sku, copies, files, stage, cost, placed_by,
       product_id, label, attributes, assets, shipping_method, country_code)
    VALUES (${id}, ${kitId}, ${product.service}, ${key.sandbox}, ${product.sku},
      ${copies},
      ${JSON.stringify(assets.map((a) => ({ name: a?.name, printArea: a?.printArea })))}::jsonb,
      'AwaitingPayment', ${JSON.stringify(price)}::jsonb, ${user.email},
      ${UUID.test(product.id) ? product.id : null}, ${product.label}, ${JSON.stringify(product.attributes)}::jsonb,
      ${JSON.stringify(assets)}::jsonb, ${method}, ${countryCode})`;
  const back = `${origin}${returnPath}`;
  const join = back.includes("?") ? "&" : "?";
  try {
    const session = await createCheckoutSession({
      amount,
      countries: [countryCode],
      currency: price.currency,
      customerEmail: user.email || undefined,
      description: `${copies} copies, ${method} shipping. Printed and sent by ${printer.label}.`,
      expiresAt: Math.floor(Date.now() / 1000) + CHECKOUT_SECONDS,
      metadata: { kit_id: kitId, print_order_id: id },
      name: product.label,
      reference: id,
      returnUrl: {
        cancel: `${back}${join}print=cancelled`,
        success: `${back}${join}print=paid`,
      },
    });
    await sql`UPDATE print_orders SET stripe_session_id = ${session.id},
      updated_at = now() WHERE id = ${id}`;
    return ok({ url: session.url });
  } catch (err) {
    await sql`UPDATE print_orders SET stage = 'Expired', updated_at = now()
      WHERE id = ${id}`;
    const failure = paymentFailure(err);
    if (failure) {
      return failure;
    }
    throw err;
  }
};

interface StripeAddress {
  city?: string | null;
  country?: string | null;
  line1?: string | null;
  line2?: string | null;
  postal_code?: string | null;
  state?: string | null;
}

interface ShippingDetails {
  address?: StripeAddress | null;
  name?: string | null;
}

/** The part of a Checkout Session these events need. */
export interface CheckoutSessionObject {
  amount_total?: number | null;
  /** Newer API versions keep the delivery address here. */
  collected_information?: { shipping_details?: ShippingDetails | null } | null;
  currency?: string | null;
  customer_details?: {
    email?: string | null;
    name?: string | null;
    phone?: string | null;
  } | null;
  id?: string;
  metadata?: Record<string, string> | null;
  payment_status?: string;
  shipping_details?: ShippingDetails | null;
}

/** The delivery address Stripe asked for, as the printers want it. */
export const recipientOf = (
  session: CheckoutSessionObject
): PrintRecipient | null => {
  const details =
    session.collected_information?.shipping_details ?? session.shipping_details;
  const address = details?.address;
  const name = (details?.name ?? session.customer_details?.name ?? "").trim();
  const countryCode = (address?.country ?? "").toUpperCase();
  if (!(address?.line1 && address.city && name && countryCode)) {
    return null;
  }
  return {
    address: {
      countryCode,
      line1: address.line1,
      line2: address.line2 || undefined,
      postalOrZipCode: address.postal_code ?? "",
      stateOrCounty: address.state || undefined,
      townOrCity: address.city,
    },
    email: session.customer_details?.email || undefined,
    name,
    phoneNumber: session.customer_details?.phone || undefined,
  };
};

const paidOf = (session: CheckoutSessionObject): Money | null => {
  const currency = (session.currency ?? "").toUpperCase();
  const total = session.amount_total;
  if (!(currency && typeof total === "number")) {
    return null;
  }
  const whole = minorUnits("1", currency) === 1;
  return { amount: whole ? String(total) : (total / 100).toFixed(2), currency };
};

interface OrderRow {
  assets: { name: string; printArea: string; url: string }[];
  attributes: Record<string, string>;
  copies: number;
  id: string;
  kit_id: string;
  label: string;
  paid: Money | null;
  recipient: PrintRecipient | null;
  service: string;
  shipping_method: string | null;
  sku: string;
}

const money = (m: Money): string => `${m.amount} ${m.currency}`;

const hold = async (sql: Sql, order: OrderRow, problem: string) => {
  await sql`UPDATE print_orders SET stage = 'OnHold', problem = ${problem},
    updated_at = now() WHERE id = ${order.id}`;
  await notify(sql, {
    body: problem,
    dedupeKey: `print-held:${order.id}:${problem}`,
    email: true,
    kind: "print.held",
    meta: { kitId: order.kit_id, orderId: order.id },
    subjectId: order.kit_id,
    subjectType: "brand-kit",
    title: `A paid print order is on hold: ${order.label || order.sku}`,
  });
};

/**
 * Sends a paid order to its printer. Held, not sent, when it now costs more
 * than the client paid (unless the studio says to send it anyway), or when
 * the printer refuses it.
 */
const place = async (
  sql: Sql,
  order: OrderRow,
  { anyPrice = false } = {}
): Promise<"held" | "placed"> => {
  const { paid, recipient } = order;
  const method = isShippingMethod(order.shipping_method)
    ? order.shipping_method
    : null;
  if (!(paid && recipient && method)) {
    await hold(sql, order, "Stripe gave no delivery address or payment.");
    return "held";
  }
  const printer = printerFor(order.service);
  try {
    const key = printer.key();
    const item = {
      attributes: order.attributes,
      copies: order.copies,
      sku: order.sku,
    };
    const now = quoteFor(
      await printer.quote(
        key,
        { ...item, printAreas: order.assets.map((a) => a.printArea) },
        recipient.address.countryCode
      ),
      method
    )?.total;
    if (!now) {
      await hold(
        sql,
        order,
        `${printer.label} gave no price for this order now.`
      );
      return "held";
    }
    const dearer =
      now.currency !== paid.currency ||
      (minorUnits(now.amount, now.currency) ?? 0) >
        (minorUnits(paid.amount, paid.currency) ?? 0);
    if (dearer && !anyPrice) {
      await hold(
        sql,
        order,
        `${printer.label}'s price went up from ${money(paid)} to ${money(now)}.`
      );
      return "held";
    }
    const placed = await printer.createOrder(key, {
      idempotencyKey: order.id,
      item: {
        ...item,
        assets: order.assets.map(({ printArea, url }) => ({ printArea, url })),
      },
      merchantReference: order.id,
      recipient,
      shippingMethod: method,
    });
    await sql`UPDATE print_orders SET external_id = ${placed.id},
      stage = ${placed.stage}, cost = ${JSON.stringify(now)}::jsonb,
      problem = NULL, updated_at = now() WHERE id = ${order.id}`;
    await notify(sql, {
      body: `${recipient.name} paid ${money(paid)} for ${order.copies} copies. ${printer.label} order ${placed.id}.`,
      dedupeKey: `print-paid:${order.id}`,
      email: true,
      kind: "print.paid",
      meta: { externalId: placed.id, kitId: order.kit_id, orderId: order.id },
      subjectId: order.kit_id,
      subjectType: "brand-kit",
      title: `Print order paid: ${order.label || order.sku}`,
    });
    return "placed";
  } catch (err) {
    if (err instanceof PrinterError) {
      await hold(sql, order, err.message);
      return "held";
    }
    throw err;
  }
};

export type Settled = "expired" | "held" | "ignored" | "placed";

/**
 * A Checkout Session event from Stripe's webhook. Only the first "paid"
 * event for an order sends it: the stage moves from AwaitingPayment in one
 * update, so a repeated event finds nothing to move.
 */
export const settleCheckout = async (
  sql: Sql,
  type: string,
  session: CheckoutSessionObject
): Promise<Settled> => {
  const orderId = session.metadata?.print_order_id ?? "";
  if (!(UUID.test(orderId) && session.id)) {
    return "ignored";
  }
  if (type === "checkout.session.expired") {
    const rows = (await sql`UPDATE print_orders SET stage = 'Expired',
      updated_at = now()
      WHERE id = ${orderId} AND stripe_session_id = ${session.id}
        AND stage = 'AwaitingPayment' RETURNING id`) as { id: string }[];
    return rows.length ? "expired" : "ignored";
  }
  if (session.payment_status !== "paid") {
    // Paid later (a bank transfer): async_payment_succeeded comes then.
    return "ignored";
  }
  const rows = (await sql`
    UPDATE print_orders SET stage = 'Placing',
      paid = ${JSON.stringify(paidOf(session))}::jsonb,
      recipient = ${JSON.stringify(recipientOf(session))}::jsonb,
      updated_at = now()
    WHERE id = ${orderId} AND stripe_session_id = ${session.id}
      AND stage = 'AwaitingPayment'
    RETURNING id, kit_id, label, service, sku, copies, attributes, assets,
      shipping_method, paid, recipient`) as OrderRow[];
  const [order] = rows;
  return order ? await place(sql, order) : "ignored";
};

/** The studio sends a held order to its printer, whatever it now charges. */
export const releaseOrder = async (
  sql: Sql,
  kitId: string,
  orderId: unknown
): Promise<Answer> => {
  if (!(typeof orderId === "string" && UUID.test(orderId))) {
    return refuse(400, "Choose an order");
  }
  const rows = (await sql`
    UPDATE print_orders SET stage = 'Placing', updated_at = now()
    WHERE id = ${orderId} AND kit_id = ${kitId}
      AND stage IN ('OnHold', 'Placing') AND paid IS NOT NULL
    RETURNING id, kit_id, label, service, sku, copies, attributes, assets,
      shipping_method, paid, recipient`) as OrderRow[];
  const [order] = rows;
  if (!order) {
    return refuse(409, "Only a paid order on hold can be sent");
  }
  const result = await place(sql, order, { anyPrice: true });
  return ok({ result });
};
