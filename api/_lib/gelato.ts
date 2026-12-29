import type {
  CatalogSearch,
  Money,
  PrinterProduct,
  PrintQuote,
  PrintRecipient,
  ShippingMethod,
} from "../../config/printers.js";
import { type OrderItem, PrinterError, type PrinterKey } from "./prodigi.js";

/**
 * Gelato's print API (https://dashboard.gelato.com/docs/), called with the
 * studio's own key (GELATO_API_KEY). Gelato makes the stationery Prodigi
 * doesn't: business cards, letterheads, envelopes, flyers, folded cards,
 * brochures. Orders made with GELATO_SANDBOX set to "true" are drafts, which
 * Gelato neither prints nor charges.
 *
 * Gelato names its delivery options per country (usps_ground_advantage,
 * evri_48_parcels…). The client chooses Standard (the cheapest that isn't
 * express) or Express (the cheapest express one), the same names Prodigi uses.
 */

const PRODUCTS = "https://product.gelatoapis.com/v3";
const ORDERS = "https://order.gelatoapis.com/v4";
const TIMEOUT_MS = 20_000;

/**
 * A postcode to price delivery by, where the country alone isn't enough.
 * The client's real address is priced again before the order is sent; a
 * dearer one is held for the studio (printCheckout.ts).
 */
const SAMPLE_POSTCODE: Record<string, string> = {
  AT: "1010",
  AU: "2000",
  BE: "1000",
  CA: "M5V 2T6",
  CH: "8001",
  DE: "10115",
  DK: "1050",
  ES: "28001",
  FI: "00100",
  FR: "75001",
  GB: "SW1A 1AA",
  IE: "D02 X285",
  IT: "00184",
  NL: "1012 AB",
  NO: "0150",
  NZ: "1010",
  PL: "00-001",
  PT: "1100-148",
  SE: "111 20",
  US: "10001",
};

/** The catalogs worth offering: stationery and print, not apparel. */
export const GELATO_CATALOGS: readonly { title: string; uid: string }[] = [
  { title: "Business cards", uid: "business-cards" },
  { title: "Letterheads", uid: "letterheads" },
  { title: "Envelopes", uid: "blank-envelopes" },
  { title: "Flyers", uid: "flyers" },
  { title: "Flat cards", uid: "cards" },
  { title: "Folded cards", uid: "folded-cards" },
  { title: "Single-fold brochures", uid: "single-fold-brochures" },
  { title: "Roll-fold brochures", uid: "roll-folded-brochures" },
  { title: "Multipage brochures", uid: "multipage-brochures" },
  { title: "Folders", uid: "folders" },
  { title: "Notebooks", uid: "notebooks" },
  { title: "Posters", uid: "posters" },
  { title: "Calendars", uid: "calendars" },
];

/** Attributes every product has the same of: no choice to offer. */
const HIDDEN = new Set(["ProductModel", "ProductStatus", "State", "Variable"]);
const MAX_RESULTS = 30;
/** A colour type with ink on the back: 4-4, 4-1. */
const TWO_SIDED = /-[1-9]$/;
const SPACES = /\s+/;
const FEW_COUNTRIES = 6;

/** The studio's Gelato key, from the environment. */
export const gelatoKey = (): PrinterKey => {
  const key = process.env.GELATO_API_KEY?.trim();
  if (!key) {
    throw new PrinterError("Gelato is not set up yet.", { status: 503 });
  }
  return { key, sandbox: process.env.GELATO_SANDBOX?.trim() === "true" };
};

const currency = (): string =>
  (process.env.GELATO_CURRENCY?.trim() || "USD").toUpperCase();

const call = async <T>(
  { key }: PrinterKey,
  url: string,
  body?: unknown
): Promise<T> => {
  let res: Response;
  try {
    res = await fetch(url, {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: { "Content-Type": "application/json", "X-API-KEY": key },
      method: body === undefined ? "GET" : "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const slow = error instanceof Error && error.name === "TimeoutError";
    throw new PrinterError(
      slow
        ? "Gelato took too long. Try again."
        : "Gelato did not answer. Try again.",
      { cause: error }
    );
  }
  if (res.status === 401 || res.status === 403) {
    throw new PrinterError("Gelato refused the studio's key.");
  }
  const data = (await res.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (res.status === 404) {
    throw new PrinterError("Gelato has no such product or order.", {
      status: 404,
    });
  }
  if (!res.ok) {
    const message = typeof data?.message === "string" ? data.message : null;
    throw new PrinterError(
      message ? `Gelato: ${message}` : `Gelato answered ${res.status}.`
    );
  }
  return data as T;
};

// ── Products ────────────────────────────────────────────────────────────────

interface RawProduct {
  attributes?: Record<string, string>;
  dimensions?: Record<string, { measureUnit?: string; value?: string }>;
  productUid?: string;
  supportedCountries?: string[];
}

/** Two-sided colour (4-4) has a back to print; one-sided (4-0) has not. */
const printAreasOf = (attributes: Record<string, string>) => {
  const back = TWO_SIDED.test(String(attributes.ColorType));
  return back
    ? [
        { name: "default", required: true },
        { name: "back", required: false },
      ]
    : [{ name: "default", required: true }];
};

export const gelatoProductOf = (
  raw: RawProduct,
  sku: string
): PrinterProduct => {
  const attributes = raw.attributes ?? {};
  const width = Number(raw.dimensions?.Width?.value);
  const height = Number(raw.dimensions?.Height?.value);
  const shown = Object.entries(attributes)
    .filter(([name, value]) => !HIDDEN.has(name) && value !== "none")
    .map(([name, value]) => `${name} ${value}`);
  // US paper (lb) ships in North America only: worth saying in the picker.
  const where = raw.supportedCountries ?? [];
  if (where.length > 0 && where.length <= FEW_COUNTRIES) {
    shown.push(`ships to ${where.join(", ")}`);
  }
  return {
    // Gelato's code already fixes every option: nothing left to choose.
    attributes: {},
    description: shown.join(" · "),
    printAreas: printAreasOf(attributes),
    size:
      width > 0 && height > 0
        ? {
            height,
            units: raw.dimensions?.Width?.measureUnit ?? "mm",
            width,
          }
        : null,
    sku: raw.productUid ?? sku,
  };
};

export const gelatoProduct = async (
  key: PrinterKey,
  sku: string
): Promise<PrinterProduct> =>
  gelatoProductOf(
    await call<RawProduct>(
      key,
      `${PRODUCTS}/products/${encodeURIComponent(sku)}`
    ),
    sku
  );

interface RawCatalog {
  productAttributes?: {
    productAttributeUid?: string;
    title?: string;
    values?: RawValue[] | Record<string, RawValue>;
  }[];
}

interface RawValue {
  productAttributeValueUid?: string;
  title?: string;
}

/** Gelato sends an attribute's values as a list, or now and then a map. */
const listOf = (values: RawValue[] | Record<string, RawValue> | undefined) => {
  if (Array.isArray(values)) {
    return values;
  }
  return values ? Object.values(values) : [];
};

interface RawSearch {
  hits?: { attributeHits?: Record<string, Record<string, number>> };
  products?: RawProduct[];
}

/**
 * One catalog's products that have the chosen options, and the options left
 * to choose (with how many products have each), for the studio's picker.
 */
export const searchCatalog = async (
  key: PrinterKey,
  catalog: string,
  chosen: Record<string, string>
): Promise<CatalogSearch> => {
  if (!GELATO_CATALOGS.some((c) => c.uid === catalog)) {
    throw new PrinterError("Choose one of the catalogs.", { status: 400 });
  }
  const filters: Record<string, string[]> = { ProductStatus: ["activated"] };
  for (const [name, value] of Object.entries(chosen)) {
    if (value) {
      filters[name] = [value];
    }
  }
  const path = `${PRODUCTS}/catalogs/${encodeURIComponent(catalog)}`;
  const [info, found] = await Promise.all([
    call<RawCatalog>(key, path),
    call<RawSearch>(key, `${path}/products:search`, {
      attributeFilters: filters,
      limit: MAX_RESULTS,
    }),
  ]);
  const hits = found.hits?.attributeHits ?? {};
  const attributes = (info.productAttributes ?? []).flatMap((a) => {
    const name = a.productAttributeUid ?? "";
    const counts = hits[name] ?? {};
    const values = listOf(a.values)
      .map((v) => ({
        count: counts[v.productAttributeValueUid ?? ""] ?? 0,
        title: v.title ?? v.productAttributeValueUid ?? "",
        value: v.productAttributeValueUid ?? "",
      }))
      .filter((v) => v.value && v.count > 0);
    return name && !HIDDEN.has(name) && (values.length > 1 || chosen[name])
      ? [{ name, title: a.title ?? name, values }]
      : [];
  });
  return {
    attributes,
    products: (found.products ?? []).flatMap((p) =>
      p.productUid ? [gelatoProductOf(p, p.productUid)] : []
    ),
  };
};

// ── Prices ──────────────────────────────────────────────────────────────────

interface RawMethod {
  price?: number | null;
  shipmentMethodUid?: string;
  type?: string | null;
}

interface RawQuotes {
  quotes?: {
    products?: { currency?: string; price?: number }[];
    shipmentMethods?: RawMethod[];
  }[];
}

const money = (amount: number, code: string): Money => ({
  amount: amount.toFixed(2),
  currency: code,
});

/** The cheapest delivery of each kind Gelato offers. */
const cheapest = (
  methods: RawMethod[]
): Partial<Record<ShippingMethod, RawMethod>> => {
  const priced = methods
    .filter((m) => typeof m.price === "number" && m.shipmentMethodUid)
    .sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
  return {
    Express: priced.find((m) => m.type === "express"),
    Standard: priced.find((m) => m.type !== "express"),
  };
};

export const gelatoQuotesOf = (raw: RawQuotes): PrintQuote[] => {
  const [first] = raw.quotes ?? [];
  if (!first) {
    return [];
  }
  const code = first.products?.[0]?.currency ?? currency();
  const items = (first.products ?? []).reduce(
    (sum, p) => sum + (p.price ?? 0),
    0
  );
  return Object.entries(cheapest(first.shipmentMethods ?? [])).flatMap(
    ([method, m]) =>
      m && typeof m.price === "number"
        ? [
            {
              items: money(items, code),
              method,
              shipping: money(m.price, code),
              tax: null,
              total: money(items + m.price, code),
            },
          ]
        : []
  );
};

interface Recipient {
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  country: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  postCode?: string;
  state?: string;
}

const rawQuote = (
  key: PrinterKey,
  item: { copies: number; sku: string },
  recipient: Recipient
) =>
  call<RawQuotes>(key, `${ORDERS}/orders:quote`, {
    currency: currency(),
    customerReferenceId: "studio",
    orderReferenceId: "quote",
    products: [
      {
        itemReferenceId: "item",
        productUid: item.sku,
        quantity: item.copies,
      },
    ],
    recipient,
  });

export const gelatoQuote = async (
  key: PrinterKey,
  item: Omit<OrderItem, "assets"> & { printAreas: string[] },
  countryCode: string
): Promise<PrintQuote[]> => {
  const postCode = SAMPLE_POSTCODE[countryCode];
  return gelatoQuotesOf(
    await rawQuote(
      key,
      item,
      postCode ? { country: countryCode, postCode } : { country: countryCode }
    )
  );
};

// ── Orders ──────────────────────────────────────────────────────────────────

const recipientOf = (r: PrintRecipient): Recipient => {
  const [firstName = r.name, ...rest] = r.name.trim().split(SPACES);
  return {
    addressLine1: r.address.line1,
    addressLine2: r.address.line2,
    city: r.address.townOrCity,
    country: r.address.countryCode,
    email: r.email,
    firstName,
    lastName: rest.join(" ") || firstName,
    phone: r.phoneNumber,
    postCode: r.address.postalOrZipCode,
    state: r.address.stateOrCounty,
  };
};

export const gelatoCreateOrder = async (
  key: PrinterKey,
  order: {
    idempotencyKey: string;
    item: OrderItem;
    merchantReference: string;
    recipient: PrintRecipient;
    shippingMethod: ShippingMethod;
  }
): Promise<{ id: string; stage: string }> => {
  const address = recipientOf(order.recipient);
  // Delivery is chosen for the real address, not the estimate's.
  const quote = await rawQuote(key, order.item, address);
  const method = cheapest(quote.quotes?.[0]?.shipmentMethods ?? [])[
    order.shippingMethod
  ];
  if (!method?.shipmentMethodUid) {
    throw new PrinterError(
      `Gelato has no ${order.shippingMethod} delivery to this address.`
    );
  }
  const raw = await call<{ id?: string }>(key, `${ORDERS}/orders`, {
    currency: currency(),
    customerReferenceId: order.merchantReference,
    items: [
      {
        files: order.item.assets.map((a) => ({
          type: a.printArea,
          url: a.url,
        })),
        itemReferenceId: order.idempotencyKey,
        productUid: order.item.sku,
        quantity: order.item.copies,
      },
    ],
    orderReferenceId: order.merchantReference,
    orderType: key.sandbox ? "draft" : "order",
    shipmentMethodUid: method.shipmentMethodUid,
    shippingAddress: address,
  });
  if (!raw.id) {
    throw new PrinterError("Gelato did not take the order.");
  }
  return { id: raw.id, stage: "InProgress" };
};

/** Gelato's status, in the stages the client area shows. */
export const stageOf = (status: string | undefined): string | null => {
  if (!status) {
    return null;
  }
  if (status === "canceled" || status === "cancelled") {
    return "Cancelled";
  }
  return status === "shipped" || status === "delivered"
    ? "Complete"
    : "InProgress";
};

export const gelatoOrderStage = async (
  key: PrinterKey,
  id: string
): Promise<string | null> =>
  stageOf(
    (
      await call<{ fulfillmentStatus?: string }>(
        key,
        `${ORDERS}/orders/${encodeURIComponent(id)}`
      )
    ).fulfillmentStatus
  );
