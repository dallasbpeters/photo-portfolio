"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  PRINTERS,
  type PrinterAccount,
  type PrinterProduct,
  type PrinterService,
  type PrintFile,
  type PrintQuote,
  SHIPPING_METHODS,
  type ShippingMethod,
} from "../../config/printers";
import { printOrdersApi } from "../../services/printOrdersApi";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { OptionSelect } from "../ui/option-select";
import "./PrintSection.css";

/**
 * Print: the client sends the studio's print files to their own printer
 * account (docs/plans/print-orders.md). The studio provides the files; the
 * printer prints, ships and bills the client.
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

const printerLabel = (service: PrinterService): string =>
  PRINTERS.find((p) => p.service === service)?.label ?? service;

export function PrintSection({ kitId }: { kitId: string }) {
  const accounts = useSWR(["print-accounts", kitId], () =>
    printOrdersApi.accounts(kitId)
  );
  const files = useSWR(["print-files", kitId], () =>
    printOrdersApi.files(kitId)
  );
  const orders = useSWR(["print-orders", kitId], () =>
    printOrdersApi.orders(kitId)
  );
  const account = accounts.data?.[0];
  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <div>
          <h2 className="client-area__title">Print</h2>
          <p className="client-portal__note">
            Send your print files to your own printer account. The printer
            prints, ships and bills you.
          </p>
        </div>
      </header>
      <PrinterConnect
        accounts={accounts.data}
        kitId={kitId}
        onChange={(next) => void accounts.mutate(next, false)}
      />
      <PrintFiles files={files.data} loading={files.isLoading} />
      {account && files.data?.length ? (
        <PrintOrderForm
          account={account}
          files={files.data}
          kitId={kitId}
          onPlaced={() => void orders.mutate()}
        />
      ) : null}
      <PrintOrders orders={orders.data} />
    </section>
  );
}

function PrinterConnect({
  accounts,
  kitId,
  onChange,
}: {
  accounts: PrinterAccount[] | undefined;
  kitId: string;
  onChange: (accounts: PrinterAccount[]) => void;
}) {
  const [service, setService] = useState<PrinterService>("prodigi");
  const [apiKey, setApiKey] = useState("");
  const [sandbox, setSandbox] = useState(false);
  const [busy, setBusy] = useState(false);
  const info = PRINTERS.find((p) => p.service === service);

  const connect = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      onChange(await printOrdersApi.connect(kitId, service, apiKey, sandbox));
      setApiKey("");
      toast.success(`${info?.label ?? "Printer"} connected`);
    } catch (err) {
      toast.error(errorOf(err, "Could not connect the printer"));
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async (account: PrinterAccount) => {
    try {
      onChange(await printOrdersApi.disconnect(kitId, account.service));
    } catch (err) {
      toast.error(errorOf(err, "Could not disconnect it"));
    }
  };

  if (accounts === undefined) {
    return null;
  }
  if (accounts.length > 0) {
    return (
      <div className="print-section__block">
        <h3 className="print-section__title">Printer account</h3>
        <ul className="print-section__list">
          {accounts.map((account) => (
            <li className="print-section__row" key={account.service}>
              <span>
                {printerLabel(account.service)}, key ending {account.keyHint}
                {account.sandbox ? " (test mode: nothing is printed)" : ""}
              </span>
              <Button
                onClick={() => void disconnect(account)}
                size="sm"
                variant="outline"
              >
                Disconnect
              </Button>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <form
      aria-label="Connect a printer"
      className="print-section__block"
      onSubmit={(e) => void connect(e)}
    >
      <h3 className="print-section__title">Connect your printer account</h3>
      <p className="client-portal__note">
        Make an API key in your printer account and paste it here. It is kept
        locked on the server; nobody can read it back.
        {info ? (
          <>
            {" "}
            <a href={info.keyHelp} rel="noreferrer" target="_blank">
              Where to find the key
            </a>
          </>
        ) : null}
      </p>
      <div className="print-section__fields">
        <div className="stack stack--tight">
          <Label htmlFor="print-service">Printer</Label>
          <OptionSelect
            id="print-service"
            onValueChange={(value) => setService(value as PrinterService)}
            options={PRINTERS.map((p) => ({
              label: p.label,
              value: p.service,
            }))}
            value={service}
          />
        </div>
        <div className="stack stack--tight print-section__wide">
          <Label htmlFor="print-key">API key</Label>
          <Input
            autoComplete="off"
            id="print-key"
            onChange={(e) => setApiKey(e.target.value)}
            required
            type="password"
            value={apiKey}
          />
        </div>
      </div>
      <label className="print-section__check">
        <input
          checked={sandbox}
          onChange={(e) => setSandbox(e.target.checked)}
          type="checkbox"
        />
        Test mode: a sandbox key, so orders are not printed or charged
      </label>
      <div className="client-area__actions">
        <Button disabled={busy || !apiKey} type="submit" variant="outline">
          {busy ? "Checking the key…" : "Connect"}
        </Button>
      </div>
    </form>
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
          There are no print files yet. The studio makes them from your cards,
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

interface Address {
  countryCode: string;
  email: string;
  line1: string;
  line2: string;
  name: string;
  postalOrZipCode: string;
  stateOrCounty: string;
  townOrCity: string;
}

const NO_ADDRESS: Address = {
  countryCode: "",
  email: "",
  line1: "",
  line2: "",
  name: "",
  postalOrZipCode: "",
  stateOrCounty: "",
  townOrCity: "",
};

const ADDRESS_FIELDS: {
  autoComplete: string;
  key: keyof Address;
  label: string;
  required?: boolean;
}[] = [
  { autoComplete: "name", key: "name", label: "Name", required: true },
  { autoComplete: "email", key: "email", label: "Email" },
  {
    autoComplete: "address-line1",
    key: "line1",
    label: "Address",
    required: true,
  },
  { autoComplete: "address-line2", key: "line2", label: "Address line 2" },
  {
    autoComplete: "address-level2",
    key: "townOrCity",
    label: "Town or city",
    required: true,
  },
  {
    autoComplete: "address-level1",
    key: "stateOrCounty",
    label: "County or state",
  },
  {
    autoComplete: "postal-code",
    key: "postalOrZipCode",
    label: "Postcode or ZIP",
    required: true,
  },
  {
    autoComplete: "country",
    key: "countryCode",
    label: "Country code (GB, US)",
    required: true,
  },
];

const priceOf = (quote: PrintQuote): string =>
  quote.total ? `${quote.total.amount} ${quote.total.currency}` : "No price";

function PrintOrderForm({
  account,
  files,
  kitId,
  onPlaced,
}: {
  account: PrinterAccount;
  files: PrintFile[];
  kitId: string;
  onPlaced: () => void;
}) {
  const { service } = account;
  const info = PRINTERS.find((p) => p.service === service);
  const [sku, setSku] = useState("");
  const [product, setProduct] = useState<PrinterProduct | null>(null);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [attributes, setAttributes] = useState<Record<string, string>>({});
  const [copies, setCopies] = useState(100);
  const [address, setAddress] = useState<Address>(NO_ADDRESS);
  const [shipping, setShipping] = useState<ShippingMethod>("Standard");
  const [quotes, setQuotes] = useState<PrintQuote[] | null>(null);
  const [busy, setBusy] = useState<"find" | "order" | "quote" | null>(null);

  const run = async (
    step: "find" | "order" | "quote",
    act: () => Promise<void>
  ) => {
    setBusy(step);
    try {
      await act();
    } catch (err) {
      toast.error(errorOf(err, "Something went wrong"));
    } finally {
      setBusy(null);
    }
  };

  const find = () =>
    run("find", async () => {
      const found = await printOrdersApi.product(kitId, service, sku.trim());
      setProduct(found);
      setQuotes(null);
      setAttributes(
        Object.fromEntries(
          Object.entries(found.attributes).map(([name, values]) => [
            name,
            values[0] ?? "",
          ])
        )
      );
      setChosen(
        Object.fromEntries(
          found.printAreas.map((area, i) => [
            area.name,
            area.required ? (files[i]?.id ?? files[0]?.id ?? "") : "",
          ])
        )
      );
    });

  const assets = Object.entries(chosen)
    .filter(([, fileId]) => fileId)
    .map(([printArea, fileId]) => ({ fileId, printArea }));

  const quote = () =>
    run("quote", async () => {
      setQuotes(
        await printOrdersApi.quote(kitId, {
          attributes,
          copies,
          countryCode: address.countryCode.trim().toUpperCase(),
          printAreas: assets.map((a) => a.printArea),
          service,
          sku: product?.sku ?? sku,
        })
      );
    });

  const order = (e: FormEvent) => {
    e.preventDefault();
    return run("order", async () => {
      const { countryCode, email, name, ...rest } = address;
      const placed = await printOrdersApi.order(kitId, {
        assets,
        attributes,
        copies,
        recipient: {
          address: { ...rest, countryCode: countryCode.trim().toUpperCase() },
          email: email || undefined,
          name,
        },
        service,
        shippingMethod: shipping,
        sku: product?.sku ?? sku,
      });
      toast.success(
        `Order placed with ${printerLabel(service)}: ${placed.externalId}`
      );
      setQuotes(null);
      onPlaced();
    });
  };

  const chosenQuote = quotes?.find(
    (q) => q.method.toLowerCase() === shipping.toLowerCase()
  );

  return (
    <form
      aria-label="Order prints"
      className="print-section__block"
      onSubmit={(e) => void order(e)}
    >
      <h3 className="print-section__title">Order prints</h3>
      <p className="client-portal__note">
        Enter the product code from your {printerLabel(service)} account, such
        as a business card or flyer.
        {info ? (
          <>
            {" "}
            <a href={info.productsHelp} rel="noreferrer" target="_blank">
              See their products
            </a>
          </>
        ) : null}
      </p>
      <div className="print-section__fields">
        <div className="stack stack--tight print-section__wide">
          <Label htmlFor="print-sku">Product code</Label>
          <Input
            id="print-sku"
            onChange={(e) => setSku(e.target.value)}
            value={sku}
          />
        </div>
        <Button
          disabled={!sku.trim() || busy !== null}
          onClick={() => void find()}
          variant="outline"
        >
          {busy === "find" ? "Finding…" : "Find product"}
        </Button>
      </div>
      {product ? (
        <>
          <p className="print-section__name">
            {product.description || product.sku}
            {product.size
              ? ` · ${product.size.width} × ${product.size.height} ${product.size.units}`
              : ""}
          </p>
          <div className="print-section__fields">
            {product.printAreas.map((area) => (
              <div className="stack stack--tight" key={area.name}>
                <Label htmlFor={`print-area-${area.name}`}>
                  {area.name === "default" ? "Print file" : `${area.name} side`}
                  {area.required ? "" : " (optional)"}
                </Label>
                <OptionSelect
                  id={`print-area-${area.name}`}
                  onValueChange={(value) =>
                    setChosen((now) => ({ ...now, [area.name]: value }))
                  }
                  options={[
                    ...(area.required ? [] : [{ label: "None", value: "" }]),
                    ...files.map((f) => ({ label: f.name, value: f.id })),
                  ]}
                  value={chosen[area.name] ?? ""}
                />
              </div>
            ))}
            {Object.entries(product.attributes).map(([name, values]) => (
              <div className="stack stack--tight" key={name}>
                <Label htmlFor={`print-attr-${name}`}>{name}</Label>
                <OptionSelect
                  id={`print-attr-${name}`}
                  onValueChange={(value) =>
                    setAttributes((now) => ({ ...now, [name]: value }))
                  }
                  options={values.map((v) => ({ label: v, value: v }))}
                  value={attributes[name] ?? ""}
                />
              </div>
            ))}
            <div className="stack stack--tight">
              <Label htmlFor="print-copies">Copies</Label>
              <Input
                id="print-copies"
                min={1}
                onChange={(e) => setCopies(Number(e.target.value) || 1)}
                type="number"
                value={copies}
              />
            </div>
            <div className="stack stack--tight">
              <Label htmlFor="print-shipping">Shipping</Label>
              <OptionSelect
                id="print-shipping"
                onValueChange={(value) => setShipping(value as ShippingMethod)}
                options={SHIPPING_METHODS.map((m) => ({ label: m, value: m }))}
                value={shipping}
              />
            </div>
          </div>
          <fieldset className="print-section__fields">
            <legend className="print-section__title">Deliver to</legend>
            {ADDRESS_FIELDS.map((field) => (
              <div className="stack stack--tight" key={field.key}>
                <Label htmlFor={`print-${field.key}`}>{field.label}</Label>
                <Input
                  autoComplete={field.autoComplete}
                  id={`print-${field.key}`}
                  onChange={(e) =>
                    setAddress((now) => ({
                      ...now,
                      [field.key]: e.target.value,
                    }))
                  }
                  required={field.required}
                  value={address[field.key]}
                />
              </div>
            ))}
          </fieldset>
          {quotes ? (
            <ul className="print-section__list">
              {quotes.map((q) => (
                <li className="print-section__row" key={q.method}>
                  <span>{q.method}</span>
                  <span>{priceOf(q)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="client-area__actions">
            <Button
              disabled={
                busy !== null || address.countryCode.trim().length !== 2
              }
              onClick={() => void quote()}
              variant="outline"
            >
              {busy === "quote" ? "Asking…" : "Get price"}
            </Button>
            <Button
              disabled={busy !== null || assets.length === 0 || !chosenQuote}
              type="submit"
              variant="default"
            >
              {busy === "order"
                ? "Placing the order…"
                : `Place order${chosenQuote ? ` (${priceOf(chosenQuote)})` : ""}`}
            </Button>
          </div>
          {account.sandbox ? (
            <p className="client-portal__note">
              Test mode: the order goes to {printerLabel(service)}'s sandbox. It
              is not printed or charged.
            </p>
          ) : null}
        </>
      ) : null}
    </form>
  );
}

const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function PrintOrders({
  orders,
}: {
  orders: Awaited<ReturnType<typeof printOrdersApi.orders>> | undefined;
}) {
  if (!orders?.length) {
    return null;
  }
  return (
    <div className="print-section__block">
      <h3 className="print-section__title">Orders</h3>
      <ul className="print-section__list">
        {orders.map((o) => (
          <li className="print-section__row" key={o.id}>
            <span>
              <span className="print-section__name">
                {o.copies} × {o.sku}
              </span>
              <span className="client-portal__note">
                {DATE.format(new Date(o.createdAt))} · {printerLabel(o.service)}{" "}
                {o.externalId}
                {o.sandbox ? " · test" : ""}
              </span>
            </span>
            <span>{o.stage === "InProgress" ? "In progress" : o.stage}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
