import type { PrinterService } from "../../config/printers.js";
import {
  gelatoCreateOrder,
  gelatoKey,
  gelatoOrderStage,
  gelatoProduct,
  gelatoQuote,
} from "./gelato.js";
import {
  createOrder,
  orderStage,
  type PrinterKey,
  product,
  quote,
  studioKey,
} from "./prodigi.js";

/**
 * The printers the studio orders from, behind one shape: a product, its
 * price, an order, and how far the order has got. Each product and order
 * names its printer (the `service` column).
 */
export interface Printer {
  createOrder: typeof createOrder;
  key: () => PrinterKey;
  label: string;
  orderStage: typeof orderStage;
  product: typeof product;
  quote: typeof quote;
}

const PRINTERS: Record<PrinterService, Printer> = {
  gelato: {
    createOrder: gelatoCreateOrder,
    key: gelatoKey,
    label: "Gelato",
    orderStage: gelatoOrderStage,
    product: gelatoProduct,
    quote: gelatoQuote,
  },
  prodigi: {
    createOrder,
    key: studioKey,
    label: "Prodigi",
    orderStage,
    product,
    quote,
  },
};

/** The printer a product or order names; Prodigi for older rows. */
export const printerFor = (service: string | null | undefined): Printer =>
  service === "gelato" ? PRINTERS.gelato : PRINTERS.prodigi;
