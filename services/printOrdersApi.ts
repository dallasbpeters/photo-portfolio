import type {
  CatalogSearch,
  PrinterProduct,
  PrinterService,
  PrintFile,
  PrintOrder,
  PrintProduct,
  PrintQuote,
  ShippingMethod,
} from "../config/printers";
import {
  apiBase,
  getAuthToken,
  jsonHeaders,
  readPageError,
  uploadPath,
} from "./portfolioService";
import { sessionProblem, uploadFailure } from "./uploadSession";

/**
 * Print files, products and orders (api/_lib/printOrders.ts): the client
 * orders the studio's print designs and pays the printer's price by card.
 */

const call = async <T>(
  kitId: string,
  action: string,
  fallback: string,
  body: Record<string, unknown> = {}
): Promise<T> => {
  const res = await fetch(`${apiBase()}/api/collections`, {
    body: JSON.stringify({ ...body, action: `portal.${action}`, kitId }),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, fallback));
  }
  return (await res.json()) as T;
};

export interface ProductDraft {
  assets: { fileId: string; printArea: string }[];
  attributes: Record<string, string>;
  id?: string;
  label: string;
  service: PrinterService;
  sku: string;
}

export interface CheckoutRequest {
  copies: number;
  countryCode: string;
  productId: string;
  /** Where Stripe sends the client back: this page. */
  returnPath: string;
  shippingMethod: ShippingMethod;
}

export const printOrdersApi = {
  /** One Gelato catalog's products with the chosen options. */
  catalog: (kitId: string, catalog: string, chosen: Record<string, string>) =>
    call<CatalogSearch>(kitId, "printCatalog", "Could not load the products", {
      catalog,
      chosen,
    }),
  /** Gelato's catalogs to pick from (the studio's product picker). */
  catalogs: (kitId: string) =>
    call<{ catalogs: { title: string; uid: string }[] }>(
      kitId,
      "printCatalog",
      "Could not load Gelato's catalogs"
    ),
  checkout: (kitId: string, request: CheckoutRequest) =>
    call<{ url: string | null }>(
      kitId,
      "printCheckout",
      "Could not open the payment page",
      { ...request }
    ),
  /** Print files off the kit, with the products that print them (studio). */
  deleteFiles: (kitId: string, ids: string[]) =>
    call<{ files: PrintFile[]; products: PrintProduct[] }>(
      kitId,
      "printFileDelete",
      "Could not delete it",
      { ids }
    ),
  deleteProduct: (kitId: string, id: string) =>
    call<PrintProduct[]>(kitId, "printProductDelete", "Could not remove it", {
      id,
    }),
  files: (kitId: string) =>
    call<PrintFile[]>(kitId, "printFiles", "Could not load the print files"),
  lookup: (kitId: string, sku: string, service: PrinterService) =>
    call<PrinterProduct>(
      kitId,
      "printProductLookup",
      "Could not find the product",
      { service, sku }
    ),
  orders: (kitId: string) =>
    call<PrintOrder[]>(kitId, "printOrders", "Could not load the orders"),
  products: (kitId: string) =>
    call<PrintProduct[]>(
      kitId,
      "printProducts",
      "Could not load the print products"
    ),
  quote: (
    kitId: string,
    request: { copies: number; countryCode: string; productId: string }
  ) =>
    call<PrintQuote[]>(kitId, "printQuote", "Could not get a price", {
      ...request,
    }),
  release: (kitId: string, orderId: string) =>
    call<{ result: "held" | "placed" }>(
      kitId,
      "printOrderRelease",
      "Could not send the order",
      { orderId }
    ),
  saveProduct: (kitId: string, draft: ProductDraft) =>
    call<PrintProduct[]>(
      kitId,
      "printProductSave",
      "Could not save the product",
      { ...draft }
    ),
};

/**
 * A brand's print mockups drawn on the server where missing
 * (api/_lib/printMockups.ts): those products, or every one. Gives the
 * address of each mockup that is there now.
 */
export const drawPrintMockups = async (
  kitId: string,
  productIds?: readonly string[]
): Promise<Record<string, string>> => {
  const res = await fetch(`${apiBase()}/api/boards/print-pdf`, {
    body: JSON.stringify({ action: "mockups", kitId, productIds }),
    headers: jsonHeaders(),
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(await readPageError(res, "Could not draw the mockups"));
  }
  const body = (await res.json()) as { mockups?: Record<string, string> };
  return body.mockups ?? {};
};

/** Waits for a quiet moment, so a sync of many files draws once. */
const MOCKUP_DELAY_MS = 4000;
const mockupTimers = new Map<string, ReturnType<typeof setTimeout>>();

/** Every mockup of the brand drawn again soon, after its files changed. */
const redrawMockupsSoon = (kitId: string): void => {
  clearTimeout(mockupTimers.get(kitId));
  mockupTimers.set(
    kitId,
    setTimeout(() => {
      mockupTimers.delete(kitId);
      // Only a head start: the print page draws what is still missing.
      drawPrintMockups(kitId).catch(() => undefined);
    }, MOCKUP_DELAY_MS)
  );
};

export interface PrintFileUpload {
  bleedIn: number;
  blob: Blob;
  design?: string;
  heightIn: number;
  name: string;
  pages?: number;
  /** "<boardId>:<frameId>" or "stationery:<id>": one file per deliverable. */
  source: string;
  widthIn: number;
}

/**
 * The studio's side (the Mac kit sync): a print PDF put in the blob store,
 * where the printer can fetch it, and kept as the deliverable's print file.
 */
export const publishPrintFile = async (
  kitId: string,
  file: PrintFileUpload
): Promise<void> => {
  const token = getAuthToken();
  const problem = sessionProblem(token);
  if (problem) {
    throw new Error(problem);
  }
  const { upload } = await import("@vercel/blob/client");
  let url: string;
  try {
    ({ url } = await upload(`print-files/${kitId}/${file.name}`, file.blob, {
      access: "public",
      clientPayload: token ?? "",
      contentType: "application/pdf",
      handleUploadUrl: uploadPath(),
    }));
  } catch (err) {
    throw uploadFailure(err);
  }
  await call(kitId, "printFileSave", "Could not keep the print file", {
    bleedIn: file.bleedIn,
    design: file.design ?? "",
    heightIn: file.heightIn,
    name: file.name,
    pages: file.pages ?? 1,
    source: file.source,
    url,
    widthIn: file.widthIn,
  });
  redrawMockupsSoon(kitId);
};
