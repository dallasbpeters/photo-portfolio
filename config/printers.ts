/**
 * Online printers a client can send their print files to, with their own
 * account (docs/plans/print-orders.md). The studio provides the files; the
 * printer bills the client. Shared by the client area and the server.
 */

export type PrinterService = "prodigi";

export interface PrinterInfo {
  /** Where the client makes an API key. */
  keyHelp: string;
  label: string;
  /** Where the client finds the product codes their account offers. */
  productsHelp: string;
  service: PrinterService;
}

export const PRINTERS: readonly PrinterInfo[] = [
  {
    keyHelp: "https://dashboard.prodigi.com/settings/integrations",
    label: "Prodigi",
    productsHelp: "https://dashboard.prodigi.com/products",
    service: "prodigi",
  },
];

export const isPrinterService = (value: unknown): value is PrinterService =>
  PRINTERS.some((p) => p.service === value);

export const SHIPPING_METHODS = [
  "Budget",
  "Standard",
  "StandardPlus",
  "Express",
  "Overnight",
] as const;
export type ShippingMethod = (typeof SHIPPING_METHODS)[number];

/** A print-ready PDF the studio made for one deliverable. */
export interface PrintFile {
  bleedIn: number;
  heightIn: number | null;
  id: string;
  name: string;
  pages: number;
  updatedAt: string;
  url: string;
  widthIn: number | null;
}

/** A connected printer account: never the key, only its last characters. */
export interface PrinterAccount {
  connectedAt: string;
  keyHint: string;
  sandbox: boolean;
  service: PrinterService;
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
  cost: Money | null;
  createdAt: string;
  externalId: string;
  files: { name: string; printArea: string }[];
  id: string;
  sandbox: boolean;
  service: PrinterService;
  sku: string;
  stage: string;
}
