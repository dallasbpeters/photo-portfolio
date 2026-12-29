/**
 * Printing from the client area (docs/plans/print-orders.md). The studio
 * orders from its own printer account; the client pays the printer's own
 * price by card (Stripe Checkout), and the order goes to the printer once it
 * is paid. Shared by the client area and the server.
 */

export type PrinterService = "gelato" | "prodigi";

export interface PrinterInfo {
  label: string;
  /** Where the studio finds the product codes it can order. */
  productsHelp: string;
  service: PrinterService;
}

export const PRINTERS: readonly PrinterInfo[] = [
  {
    label: "Prodigi",
    productsHelp: "https://dashboard.prodigi.com/products",
    service: "prodigi",
  },
  {
    label: "Gelato",
    productsHelp: "https://dashboard.gelato.com/catalog",
    service: "gelato",
  },
];

export const isPrinterService = (value: unknown): value is PrinterService =>
  PRINTERS.some((p) => p.service === value);

export const printerLabel = (service: string): string =>
  PRINTERS.find((p) => p.service === service)?.label ?? service;

export const SHIPPING_METHODS = [
  "Budget",
  "Standard",
  "StandardPlus",
  "Express",
  "Overnight",
] as const;
export type ShippingMethod = (typeof SHIPPING_METHODS)[number];

export const isShippingMethod = (value: unknown): value is ShippingMethod =>
  SHIPPING_METHODS.some((m) => m === value);

/** A print-ready PDF the studio made for one deliverable. */
export interface PrintFile {
  bleedIn: number;
  /** A fingerprint of the design it was made from (printDesign.ts). */
  design: string;
  heightIn: number | null;
  id: string;
  name: string;
  pages: number;
  /** "<boardId>:<frameId>", or "stationery:<id>": one file per design. */
  source: string;
  updatedAt: string;
  url: string;
  widthIn: number | null;
}

/** A printer's product, as its API describes it. */
export interface PrinterProduct {
  attributes: Record<string, string[]>;
  description: string;
  /** The parts printed, each needing a file: "default", or front and back. */
  printAreas: { name: string; required: boolean }[];
  size: { height: number; units: string; width: number } | null;
  sku: string;
}

/** A printer catalog's products, and the options left to narrow them by. */
export interface CatalogSearch {
  attributes: {
    name: string;
    title: string;
    values: { count: number; title: string; value: string }[];
  }[];
  products: PrinterProduct[];
}

/** What the studio set up for the client to order. */
export interface PrintProduct {
  /** The print file on each printed side. */
  assets: { fileId: string; printArea: string }[];
  attributes: Record<string, string>;
  /** Where a built-in range product is listed (config/printRange.ts). */
  group?: "stationery" | "marketing" | "office";
  id: string;
  label: string;
  /** The photograph a built-in range product is shown in. */
  mockup?: "card" | "cards" | "envelope" | "framed" | "letterhead" | "poster";
  /** Where the server keeps its mockup (config/printMockupPlan.ts). */
  mockupUrl?: string;
  service: PrinterService;
  sku: string;
}

export interface Money {
  amount: string;
  currency: string;
}

export interface PrintQuote {
  items: Money | null;
  method: string;
  shipping: Money | null;
  tax: Money | null;
  total: Money | null;
}

export interface PrintRecipient {
  address: {
    countryCode: string;
    line1: string;
    line2?: string;
    postalOrZipCode: string;
    stateOrCounty?: string;
    townOrCity: string;
  };
  email?: string;
  name: string;
  phoneNumber?: string;
}

export interface PrintOrder {
  copies: number;
  /** The printer's price when the client paid. */
  cost: Money | null;
  createdAt: string;
  externalId: string | null;
  id: string;
  label: string;
  paid: Money | null;
  /** Why it is on hold: shown to the studio only. */
  problem: string | null;
  sandbox: boolean;
  service: PrinterService;
  shippingMethod: string | null;
  sku: string;
  /**
   * AwaitingPayment, Expired or OnHold (ours), then Prodigi's own stage:
   * InProgress, Complete or Cancelled.
   */
  stage: string;
}
