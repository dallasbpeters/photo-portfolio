import type {
  Money,
  PrinterProduct,
  PrintQuote,
  PrintRecipient,
  ShippingMethod,
} from "../../config/printers.js";

/**
 * Prodigi's print API, v4 (https://www.prodigi.com/print-api/docs/v4/),
 * called with the client's own API key. Sandbox keys go to the sandbox,
 * where orders are neither printed nor charged.
 */

const LIVE = "https://api.prodigi.com/v4.0";
const SANDBOX = "https://api.sandbox.prodigi.com/v4.0";
const TIMEOUT_MS = 20_000;

export class PrinterError extends Error {
  readonly status: number;
  constructor(
    message: string,
    { cause, status = 502 }: { cause?: unknown; status?: number } = {}
  ) {
    super(message, { cause });
    this.status = status;
  }
}

export interface PrinterKey {
  key: string;
  sandbox: boolean;
}

const call = async <T>(
  { key, sandbox }: PrinterKey,
  path: string,
  body?: unknown
): Promise<T> => {
  let res: Response;
  try {
    res = await fetch(`${sandbox ? SANDBOX : LIVE}${path}`, {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": key,
      },
      method: body === undefined ? "GET" : "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const why = error instanceof Error && error.name === "TimeoutError";
    throw new PrinterError(
      why
        ? "Prodigi took too long. Try again."
        : "Prodigi did not answer. Try again.",
      { cause: error }
    );
  }
  if (res.status === 401 || res.status === 403) {
    throw new PrinterError(
      sandbox
        ? "Prodigi refused the key. Is it a sandbox key?"
        : "Prodigi refused the key. Is it a live key?",
      { status: 400 }
    );
  }
  const data = (await res.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (res.status === 404) {
    throw new PrinterError("Prodigi has no such product or order.", {
      status: 404,
    });
  }
  if (!res.ok) {
    throw new PrinterError(
      failureOf(data) ?? `Prodigi answered ${res.status}.`
    );
  }
  return data as T;
};

/** The first failure Prodigi names, in plain words. */
const failureOf = (data: Record<string, unknown> | null): string | null => {
  const failures = data?.failures as
    | Record<string, { code?: string }[]>
    | undefined;
  if (failures && typeof failures === "object") {
    const [field, list] = Object.entries(failures)[0] ?? [];
    if (field) {
      return `Prodigi: ${field} ${list?.[0]?.code ?? "is not valid"}.`;
    }
  }
  const outcome = data?.outcome;
  return typeof outcome === "string" ? `Prodigi: ${outcome}.` : null;
};

/** Whether the key opens the account: one order listed, or none. */
export const checkKey = async (key: PrinterKey): Promise<void> => {
  await call(key, "/orders?top=1");
};

interface RawProduct {
  product?: {
    attributes?: Record<string, unknown>;
    description?: string;
    printAreas?: Record<string, { required?: boolean }>;
    productDimensions?: { height?: number; units?: string; width?: number };
    sku?: string;
  };
}

export const productOf = (raw: RawProduct, sku: string): PrinterProduct => {
  const p = raw.product ?? {};
  const attributes: Record<string, string[]> = {};
  for (const [name, values] of Object.entries(p.attributes ?? {})) {
    if (Array.isArray(values)) {
      attributes[name] = values.filter(
        (v): v is string => typeof v === "string"
      );
    }
  }
  const dims = p.productDimensions;
  return {
    attributes,
    description: p.description ?? "",
    printAreas: Object.entries(p.printAreas ?? { default: { required: true } })
      .map(([name, area]) => ({ name, required: area?.required === true }))
      .sort((a, b) => Number(b.required) - Number(a.required)),
    size:
      dims && typeof dims.width === "number" && typeof dims.height === "number"
        ? { height: dims.height, units: dims.units ?? "", width: dims.width }
        : null,
    sku: p.sku ?? sku,
  };
};

export const product = async (
  key: PrinterKey,
  sku: string
): Promise<PrinterProduct> =>
  productOf(
    await call<RawProduct>(key, `/products/${encodeURIComponent(sku)}`),
    sku
  );

export interface OrderItem {
  assets: { printArea: string; url: string }[];
  attributes: Record<string, string>;
  copies: number;
  sku: string;
}

const money = (value: unknown): Money | null => {
  const m = value as { amount?: unknown; currency?: unknown } | null;
  return m && typeof m.amount === "string" && typeof m.currency === "string"
    ? { amount: m.amount, currency: m.currency }
    : null;
};

interface RawQuotes {
  quotes?: {
    costSummary?: Record<string, unknown>;
    shipmentMethod?: string;
  }[];
}

export const quotesOf = (raw: RawQuotes): PrintQuote[] =>
  (raw.quotes ?? []).map((q) => ({
    items: money(q.costSummary?.items),
    method: q.shipmentMethod ?? "",
    shipping: money(q.costSummary?.shipping),
    tax: money(q.costSummary?.totalTax),
    total: money(q.costSummary?.totalCost),
  }));

export const quote = async (
  key: PrinterKey,
  item: Omit<OrderItem, "assets"> & { printAreas: string[] },
  countryCode: string
): Promise<PrintQuote[]> =>
  quotesOf(
    await call<RawQuotes>(key, "/quotes", {
      destinationCountryCode: countryCode,
      items: [
        {
          assets: item.printAreas.map((printArea) => ({ printArea })),
          attributes: item.attributes,
          copies: item.copies,
          sku: item.sku,
        },
      ],
    })
  );

interface RawOrder {
  order?: {
    id?: string;
    status?: { stage?: string };
  };
  outcome?: string;
}

export const createOrder = async (
  key: PrinterKey,
  order: {
    idempotencyKey: string;
    item: OrderItem;
    merchantReference: string;
    recipient: PrintRecipient;
    shippingMethod: ShippingMethod;
  }
): Promise<{ id: string; stage: string }> => {
  const raw = await call<RawOrder>(key, "/orders", {
    idempotencyKey: order.idempotencyKey,
    items: [
      {
        assets: order.item.assets,
        attributes: order.item.attributes,
        copies: order.item.copies,
        // The PDF is made at the product's size: printed as it is.
        sizing: "fitPrintArea",
        sku: order.item.sku,
      },
    ],
    merchantReference: order.merchantReference,
    recipient: order.recipient,
    shippingMethod: order.shippingMethod,
  });
  const id = raw.order?.id;
  if (!id) {
    throw new PrinterError(
      `Prodigi did not take the order (${raw.outcome ?? "no answer"}).`
    );
  }
  return { id, stage: raw.order?.status?.stage ?? "InProgress" };
};

export const orderStage = async (
  key: PrinterKey,
  id: string
): Promise<string | null> => {
  const raw = await call<RawOrder>(key, `/orders/${encodeURIComponent(id)}`);
  return raw.order?.status?.stage ?? null;
};
