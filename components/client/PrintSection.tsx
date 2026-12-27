"use client";

import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  type Money,
  PRINTERS,
  type PrinterProduct,
  type PrinterService,
  type PrintFile,
  type PrintOrder,
  type PrintProduct,
  type PrintQuote,
  printerLabel,
  SHIPPING_METHODS,
  type ShippingMethod,
} from "../../config/printers";
import { printOrdersApi } from "../../services/printOrdersApi";
import { sharingApi } from "../../services/sharingService";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { OptionSelect } from "../ui/option-select";
import { GelatoPicker } from "./GelatoPicker";
import "./PrintSection.css";

/**
 * Print: the client orders the studio's print designs and pays the printer's
 * own price by card (docs/plans/print-orders.md). The studio sets up what can
 * be ordered, from Prodigi or Gelato; the printer prints and ships it from
 * the studio's account.
 */

const errorOf = (err: unknown, fallback: string): string =>
  err instanceof Error ? err.message : fallback;

const MM = 25.4;
const sizeOf = (file: PrintFile): string => {
  if (!(file.widthIn && file.heightIn)) {
    return "";
  }
  const mm = (inches: number) => Math.round(inches * MM);
  return `${mm(file.widthIn)} × ${mm(file.heightIn)} mm (${file.widthIn.toFixed(2)} × ${file.heightIn.toFixed(2)} in)`;
};

export const priceOf = (money: Money | null): string => {
  if (!money) {
    return "No price";
  }
  try {
    return new Intl.NumberFormat(undefined, {
      currency: money.currency,
      style: "currency",
    }).format(Number(money.amount));
  } catch {
    return `${money.amount} ${money.currency}`;
  }
};

/** Where prints can be sent, by country code. */
const COUNTRIES = [
  "GB",
  "IE",
  "US",
  "CA",
  "AU",
  "NZ",
  "DE",
  "FR",
  "NL",
  "BE",
  "ES",
  "IT",
  "PT",
  "AT",
  "CH",
  "DK",
  "SE",
  "NO",
  "FI",
  "PL",
] as const;

const countryNames = (() => {
  try {
    return new Intl.DisplayNames(undefined, { type: "region" });
  } catch {
    return null;
  }
})();

const COUNTRY_OPTIONS = COUNTRIES.map((code) => ({
  label: countryNames?.of(code) ?? code,
  value: code,
}));

/** The visitor's own country, when the browser says it and we ship there. */
export const homeCountry = (): string => {
  const region =
    typeof navigator === "undefined"
      ? ""
      : (navigator.language.split("-")[1] ?? "").toUpperCase();
  return COUNTRIES.find((c) => c === region) ?? "GB";
};

const SHIPPING_WORDS: Record<string, string> = {
  Budget: "Budget",
  Express: "Express",
  Overnight: "Overnight",
  Standard: "Standard",
  StandardPlus: "Standard plus",
};

export function PrintSection({ kitId }: { kitId: string }) {
  const me = useSWR("print-me", () => sharingApi.me());
  const files = useSWR(["print-files", kitId], () =>
    printOrdersApi.files(kitId)
  );
  const products = useSWR(["print-products", kitId], () =>
    printOrdersApi.products(kitId)
  );
  const orders = useSWR(["print-orders", kitId], () =>
    printOrdersApi.orders(kitId)
  );
  const studio = me.data?.role === "admin";
  const refreshOrders = orders.mutate;

  // Back from Stripe: say what happened, once, and drop it from the address.
  useEffect(() => {
    const url = new URL(window.location.href);
    const outcome = url.searchParams.get("print");
    if (!outcome) {
      return;
    }
    if (outcome === "paid") {
      toast.success("Paid. Your order is on its way to the printer.");
      void refreshOrders();
    } else if (outcome === "cancelled") {
      toast("Payment cancelled. Nothing was ordered.");
    }
    url.searchParams.delete("print");
    window.history.replaceState(window.history.state, "", url.toString());
  }, [refreshOrders]);

  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <div>
          <h2 className="client-area__title">Print</h2>
          <p className="client-portal__note">
            Order your print designs. You pay the printer's price by card. The
            printer prints them and sends them to you.
          </p>
        </div>
      </header>
      <PrintFiles files={files.data} loading={files.isLoading} />
      {studio && files.data?.length ? (
        <ProductSetup
          files={files.data}
          kitId={kitId}
          onChange={(next) => void products.mutate(next, false)}
          products={products.data ?? []}
        />
      ) : null}
      {products.data?.length ? (
        <OrderPrints
          files={files.data ?? []}
          kitId={kitId}
          products={products.data}
        />
      ) : null}
      {products.data && products.data.length === 0 && !studio ? (
        <p className="client-portal__note">
          Nothing is ready to order yet. We will set up your prints here.
        </p>
      ) : null}
      <PrintOrders
        kitId={kitId}
        onChange={() => void refreshOrders()}
        orders={orders.data}
        studio={studio}
      />
    </section>
  );
}

/** The PDF's first page, drawn by the browser's own PDF viewer. */
function PrintPreview({ file }: { file: PrintFile }) {
  const width = (file.widthIn ?? 0) + file.bleedIn * 2;
  const height = (file.heightIn ?? 0) + file.bleedIn * 2;
  const ratio = width > 0 && height > 0 ? `${width} / ${height}` : undefined;
  return (
    <span className="print-section__preview" style={{ aspectRatio: ratio }}>
      <iframe
        className="print-section__frame"
        loading="lazy"
        src={`${file.url}#toolbar=0&navpanes=0&scrollbar=0&view=Fit`}
        tabIndex={-1}
        title={`Preview of ${file.name}`}
      />
    </span>
  );
}

function PrintFiles({
  files,
  loading,
}: {
  files: PrintFile[] | undefined;
  loading: boolean;
}) {
  return (
    <div className="print-section__block">
      <h3 className="print-section__title">Print files</h3>
      {loading || files?.length ? null : (
        <p className="client-portal__note">
          There are no print files yet. We make them from your cards,
          letterheads and other print designs.
        </p>
      )}
      {files?.length ? (
        <ul className="print-section__files">
          {files.map((file) => (
            <li className="print-section__file" key={file.id}>
              <PrintPreview file={file} />
              <span className="print-section__name">{file.name}</span>
              <span className="client-portal__note">
                {[
                  sizeOf(file),
                  file.pages > 1 ? `${file.pages} pages` : "",
                  file.bleedIn > 0 ? "with bleed" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              <a
                className="print-section__open"
                href={file.url}
                rel="noreferrer"
                target="_blank"
              >
                Open PDF
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

interface Draft {
  attributes: Record<string, string>;
  chosen: Record<string, string>;
  id?: string;
  label: string;
  service: PrinterService;
  sku: string;
}

const NO_DRAFT: Draft = {
  attributes: {},
  chosen: {},
  label: "",
  service: "gelato",
  sku: "",
};

/** The studio's side: what the client can order, from which files. */
function ProductSetup({
  files,
  kitId,
  onChange,
  products,
}: {
  files: PrintFile[];
  kitId: string;
  onChange: (products: PrintProduct[]) => void;
  products: PrintProduct[];
}) {
  const [draft, setDraft] = useState<Draft>(NO_DRAFT);
  const [found, setFound] = useState<PrinterProduct | null>(null);
  const [busy, setBusy] = useState<"find" | "save" | null>(null);

  const run = async (step: "find" | "save", act: () => Promise<void>) => {
    setBusy(step);
    try {
      await act();
    } catch (err) {
      toast.error(errorOf(err, "Something went wrong"));
    } finally {
      setBusy(null);
    }
  };

  const find = (start: Draft) =>
    run("find", async () => {
      const product = await printOrdersApi.lookup(
        kitId,
        start.sku.trim(),
        start.service
      );
      setFound(product);
      setDraft({
        ...start,
        attributes: Object.fromEntries(
          Object.entries(product.attributes).map(([name, values]) => [
            name,
            start.attributes[name] ?? values[0] ?? "",
          ])
        ),
        chosen: Object.fromEntries(
          product.printAreas.map((area, i) => [
            area.name,
            start.chosen[area.name] ??
              (area.required ? (files[i]?.id ?? files[0]?.id ?? "") : ""),
          ])
        ),
      });
    });

  const save = (e: FormEvent) => {
    e.preventDefault();
    return run("save", async () => {
      const next = await printOrdersApi.saveProduct(kitId, {
        assets: Object.entries(draft.chosen)
          .filter(([, fileId]) => fileId)
          .map(([printArea, fileId]) => ({ fileId, printArea })),
        attributes: draft.attributes,
        id: draft.id,
        label: draft.label.trim(),
        service: draft.service,
        sku: found?.sku ?? draft.sku.trim(),
      });
      onChange(next);
      setDraft(NO_DRAFT);
      setFound(null);
      toast.success("Saved. The client can order it now.");
    });
  };

  const edit = (product: PrintProduct) =>
    void find({
      attributes: product.attributes,
      chosen: Object.fromEntries(
        product.assets.map((a) => [a.printArea, a.fileId])
      ),
      id: product.id,
      label: product.label,
      service: product.service,
      sku: product.sku,
    });

  const remove = async (product: PrintProduct) => {
    try {
      onChange(await printOrdersApi.deleteProduct(kitId, product.id));
    } catch (err) {
      toast.error(errorOf(err, "Could not remove it"));
    }
  };

  return (
    <form
      aria-label="Set up print products"
      className="print-section__block print-section__studio"
      onSubmit={(e) => void save(e)}
    >
      <h3 className="print-section__title">Print products (studio only)</h3>
      <p className="client-portal__note">
        Choose a printer, a product and the file for each printed side. The
        client sees the name and pays the printer's price. Gelato makes business
        cards, letterheads, envelopes and flyers. Prodigi makes art prints and
        wall art.{" "}
        <a
          href={PRINTERS.find((p) => p.service === draft.service)?.productsHelp}
          rel="noreferrer"
          target="_blank"
        >
          See {printerLabel(draft.service)}'s products
        </a>
      </p>
      {products.length ? (
        <ul className="print-section__list">
          {products.map((product) => (
            <li className="print-section__row" key={product.id}>
              <span>
                <span className="print-section__name">{product.label}</span>
                <span className="client-portal__note">
                  {printerLabel(product.service)} · {product.sku}
                </span>
              </span>
              <span className="print-section__actions">
                <Button
                  onClick={() => edit(product)}
                  size="sm"
                  variant="outline"
                >
                  Edit
                </Button>
                <Button
                  onClick={() => void remove(product)}
                  size="sm"
                  variant="outline"
                >
                  Remove
                </Button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="print-section__fields">
        <div className="stack stack--tight">
          <Label htmlFor="print-printer">Printer</Label>
          <OptionSelect
            id="print-printer"
            onValueChange={(value) => {
              setFound(null);
              setDraft((now) => ({
                ...now,
                service: value as PrinterService,
                sku: "",
              }));
            }}
            options={PRINTERS.map((p) => ({
              label: p.label,
              value: p.service,
            }))}
            value={draft.service}
          />
        </div>
        <div className="stack stack--tight">
          <Label htmlFor="print-label">Name the client sees</Label>
          <Input
            id="print-label"
            onChange={(e) =>
              setDraft((now) => ({ ...now, label: e.target.value }))
            }
            placeholder="Business cards"
            value={draft.label}
          />
        </div>
        <div className="stack stack--tight">
          <Label htmlFor="print-sku">
            {printerLabel(draft.service)} product code
          </Label>
          <Input
            id="print-sku"
            onChange={(e) =>
              setDraft((now) => ({ ...now, sku: e.target.value }))
            }
            value={draft.sku}
          />
        </div>
        <Button
          disabled={!draft.sku.trim() || busy !== null}
          onClick={() => void find(draft)}
          variant="outline"
        >
          {busy === "find" ? "Finding…" : "Find product"}
        </Button>
        {draft.service === "gelato" && !found ? (
          <GelatoPicker
            kitId={kitId}
            onPick={(sku) => void find({ ...draft, sku })}
          />
        ) : null}
      </div>
      {found ? (
        <>
          <p className="print-section__name">
            {found.description || found.sku}
            {found.size
              ? ` · ${found.size.width} × ${found.size.height} ${found.size.units}`
              : ""}
          </p>
          <div className="print-section__fields">
            {found.printAreas.map((area) => (
              <div className="stack stack--tight" key={area.name}>
                <Label htmlFor={`print-area-${area.name}`}>
                  {area.name === "default" ? "Print file" : `${area.name} side`}
                  {area.required ? "" : " (optional)"}
                </Label>
                <OptionSelect
                  id={`print-area-${area.name}`}
                  onValueChange={(value) =>
                    setDraft((now) => ({
                      ...now,
                      chosen: { ...now.chosen, [area.name]: value },
                    }))
                  }
                  options={[
                    ...(area.required ? [] : [{ label: "None", value: "" }]),
                    ...files.map((f) => ({ label: f.name, value: f.id })),
                  ]}
                  value={draft.chosen[area.name] ?? ""}
                />
              </div>
            ))}
            {Object.entries(found.attributes).map(([name, values]) => (
              <div className="stack stack--tight" key={name}>
                <Label htmlFor={`print-attr-${name}`}>{name}</Label>
                <OptionSelect
                  id={`print-attr-${name}`}
                  onValueChange={(value) =>
                    setDraft((now) => ({
                      ...now,
                      attributes: { ...now.attributes, [name]: value },
                    }))
                  }
                  options={values.map((v) => ({ label: v, value: v }))}
                  value={draft.attributes[name] ?? ""}
                />
              </div>
            ))}
          </div>
          <div className="client-area__actions">
            <Button
              onClick={() => {
                setDraft(NO_DRAFT);
                setFound(null);
              }}
              variant="outline"
            >
              Cancel
            </Button>
            <Button
              disabled={busy !== null || !draft.label.trim()}
              type="submit"
            >
              {busy === "save" ? "Saving…" : "Save product"}
            </Button>
          </div>
        </>
      ) : null}
    </form>
  );
}

/** The client's side: choose, get the printer's price, pay on Stripe. */
export function OrderPrints({
  files,
  kitId,
  products,
}: {
  files: PrintFile[];
  kitId: string;
  products: PrintProduct[];
}) {
  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [copies, setCopies] = useState(100);
  const [country, setCountry] = useState(homeCountry);
  const [quotes, setQuotes] = useState<PrintQuote[] | null>(null);
  const [method, setMethod] = useState<ShippingMethod | null>(null);
  const [busy, setBusy] = useState<"pay" | "quote" | null>(null);
  const chosen = products.find((p) => p.id === productId) ?? products[0];

  // A new choice needs a new price.
  const reset = () => {
    setQuotes(null);
    setMethod(null);
  };

  const getPrices = (e: FormEvent) => {
    e.preventDefault();
    if (!chosen) {
      return;
    }
    setBusy("quote");
    printOrdersApi
      .quote(kitId, { copies, countryCode: country, productId: chosen.id })
      .then((found) => {
        const offered = found.filter((q) =>
          SHIPPING_METHODS.some(
            (m) => m.toLowerCase() === q.method.toLowerCase()
          )
        );
        setQuotes(offered);
        const first = offered[0]?.method;
        setMethod(
          SHIPPING_METHODS.find(
            (m) => m.toLowerCase() === first?.toLowerCase()
          ) ?? null
        );
      })
      .catch((err) => toast.error(errorOf(err, "Could not get a price")))
      .finally(() => setBusy(null));
  };

  const pay = async () => {
    if (!(chosen && method)) {
      return;
    }
    setBusy("pay");
    try {
      const { url } = await printOrdersApi.checkout(kitId, {
        copies,
        countryCode: country,
        productId: chosen.id,
        returnPath: window.location.pathname,
        shippingMethod: method,
      });
      if (!url) {
        throw new Error("Stripe gave no payment page");
      }
      window.location.assign(url);
    } catch (err) {
      toast.error(errorOf(err, "Could not open the payment page"));
      setBusy(null);
    }
  };

  const picked = quotes?.find(
    (q) => q.method.toLowerCase() === method?.toLowerCase()
  );

  return (
    <form
      aria-label="Order prints"
      className="print-section__block"
      onSubmit={getPrices}
    >
      <h3 className="print-section__title">Order prints</h3>
      <fieldset className="print-section__choices">
        <legend className="sr-only">What to print</legend>
        {products.map((product) => {
          const file = files.find((f) => f.id === product.assets[0]?.fileId);
          return (
            <label className="print-section__choice" key={product.id}>
              <input
                checked={product.id === chosen?.id}
                className="print-section__radio"
                name="print-product"
                onChange={() => {
                  setProductId(product.id);
                  reset();
                }}
                type="radio"
              />
              {file ? <PrintPreview file={file} /> : null}
              <span className="print-section__name">{product.label}</span>
            </label>
          );
        })}
      </fieldset>
      <div className="print-section__fields">
        <div className="stack stack--tight">
          <Label htmlFor="print-copies">Copies</Label>
          <Input
            id="print-copies"
            max={10_000}
            min={1}
            onChange={(e) => {
              setCopies(Math.max(1, Math.round(Number(e.target.value) || 1)));
              reset();
            }}
            type="number"
            value={copies}
          />
        </div>
        <div className="stack stack--tight">
          <Label htmlFor="print-country">Send to</Label>
          <OptionSelect
            id="print-country"
            onValueChange={(value) => {
              setCountry(value);
              reset();
            }}
            options={COUNTRY_OPTIONS}
            value={country}
          />
        </div>
      </div>
      {quotes ? (
        <fieldset className="print-section__list">
          <legend className="sr-only">Shipping</legend>
          {quotes.length === 0 ? (
            <p className="client-portal__note print-section__row">
              The printer does not send this there. Try another country.
            </p>
          ) : null}
          {quotes.map((q) => (
            <label className="print-section__row" key={q.method}>
              <span className="print-section__ship">
                <input
                  checked={q.method.toLowerCase() === method?.toLowerCase()}
                  className="print-section__radio"
                  name="print-shipping"
                  onChange={() =>
                    setMethod(
                      SHIPPING_METHODS.find(
                        (m) => m.toLowerCase() === q.method.toLowerCase()
                      ) ?? null
                    )
                  }
                  type="radio"
                />
                <span>
                  <span className="print-section__name">
                    {SHIPPING_WORDS[q.method] ?? q.method} shipping
                  </span>
                  <span className="client-portal__note">
                    Printing {priceOf(q.items)} · shipping {priceOf(q.shipping)}
                    {q.tax && Number(q.tax.amount) > 0
                      ? ` · tax ${priceOf(q.tax)}`
                      : ""}
                  </span>
                </span>
              </span>
              <span className="print-section__price">{priceOf(q.total)}</span>
            </label>
          ))}
        </fieldset>
      ) : null}
      <div className="client-area__actions">
        {picked ? (
          <Button
            disabled={busy !== null}
            onClick={() => void pay()}
            type="button"
          >
            {busy === "pay"
              ? "Opening the payment page…"
              : `Pay ${priceOf(picked.total)}`}
          </Button>
        ) : (
          <Button disabled={busy !== null || !chosen} type="submit">
            {busy === "quote" ? "Asking the printer…" : "Get prices"}
          </Button>
        )}
      </div>
      {picked ? (
        <p className="client-portal__note">
          You enter your delivery address and card on Stripe's page.{" "}
          {printerLabel(chosen?.service ?? "")} gets the order when the payment
          goes through.
        </p>
      ) : null}
    </form>
  );
}

const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

const STAGE_WORDS: Record<string, string> = {
  AwaitingPayment: "Waiting for payment",
  Cancelled: "Cancelled",
  Complete: "Sent",
  Expired: "Not paid",
  InProgress: "Printing",
  OnHold: "Paid: we are checking it",
  Placing: "Paid: sending to the printer",
};

function PrintOrders({
  kitId,
  onChange,
  orders,
  studio,
}: {
  kitId: string;
  onChange: () => void;
  orders: PrintOrder[] | undefined;
  studio: boolean;
}) {
  const [sending, setSending] = useState<string | null>(null);
  if (!orders?.length) {
    return null;
  }
  const release = async (order: PrintOrder) => {
    setSending(order.id);
    try {
      const { result } = await printOrdersApi.release(kitId, order.id);
      if (result === "placed") {
        toast.success("Sent to the printer");
      } else {
        toast.error("The printer refused it again. See the reason.");
      }
      onChange();
    } catch (err) {
      toast.error(errorOf(err, "Could not send the order"));
    } finally {
      setSending(null);
    }
  };
  return (
    <div className="print-section__block">
      <h3 className="print-section__title">Orders</h3>
      <ul className="print-section__list">
        {orders.map((o) => (
          <li className="print-section__row" key={o.id}>
            <span>
              <span className="print-section__name">
                {o.copies} × {o.label || o.sku}
              </span>
              <span className="client-portal__note">
                {[
                  DATE.format(new Date(o.createdAt)),
                  o.paid ? `paid ${priceOf(o.paid)}` : "",
                  o.externalId
                    ? `${printerLabel(o.service)} ${o.externalId}`
                    : "",
                  o.sandbox ? "test" : "",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
              {studio && o.problem ? (
                <span className="client-portal__note">{o.problem}</span>
              ) : null}
            </span>
            <span className="print-section__actions">
              <span>{STAGE_WORDS[o.stage] ?? o.stage}</span>
              {studio && o.stage === "OnHold" ? (
                <Button
                  disabled={sending !== null}
                  onClick={() => void release(o)}
                  size="sm"
                  variant="outline"
                >
                  {sending === o.id ? "Sending…" : "Send anyway"}
                </Button>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
