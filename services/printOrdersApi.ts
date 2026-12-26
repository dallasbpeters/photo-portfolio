import type {
  PrinterAccount,
  PrinterProduct,
  PrinterService,
  PrintFile,
  PrintOrder,
  PrintQuote,
  PrintRecipient,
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
 * Print files and orders (api/_lib/printOrders.ts): the client sends the
 * studio's print-ready PDFs to their own printer account.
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

export interface OrderRequest {
  assets: { fileId: string; printArea: string }[];
  attributes: Record<string, string>;
  copies: number;
  recipient: PrintRecipient;
  service: PrinterService;
  shippingMethod: ShippingMethod;
  sku: string;
}

export const printOrdersApi = {
  accounts: (kitId: string) =>
    call<PrinterAccount[]>(
      kitId,
      "printerAccounts",
      "Could not load the printers"
    ),
  connect: (
    kitId: string,
    service: PrinterService,
    apiKey: string,
    sandbox: boolean
  ) =>
    call<PrinterAccount[]>(
      kitId,
      "printerConnect",
      "Could not connect the printer",
      { apiKey, sandbox, service }
    ),
  disconnect: (kitId: string, service: PrinterService) =>
    call<PrinterAccount[]>(
      kitId,
      "printerDisconnect",
      "Could not disconnect it",
      { service }
    ),
  files: (kitId: string) =>
    call<PrintFile[]>(kitId, "printFiles", "Could not load the print files"),
  order: (kitId: string, order: OrderRequest) =>
    call<{ externalId: string; id: string; stage: string }>(
      kitId,
      "printOrder",
      "Could not place the order",
      { ...order }
    ),
  orders: (kitId: string) =>
    call<PrintOrder[]>(kitId, "printOrders", "Could not load the orders"),
  product: (kitId: string, service: PrinterService, sku: string) =>
    call<PrinterProduct>(kitId, "printProduct", "Could not find the product", {
      service,
      sku,
    }),
  quote: (
    kitId: string,
    request: {
      attributes: Record<string, string>;
      copies: number;
      countryCode: string;
      printAreas: string[];
      service: PrinterService;
      sku: string;
    }
  ) =>
    call<PrintQuote[]>(kitId, "printQuote", "Could not get a price", {
      ...request,
    }),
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
};
