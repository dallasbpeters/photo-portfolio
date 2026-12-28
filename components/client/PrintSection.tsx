"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import type { ClientDeck } from "../../config/clientBrand";
import {
  PRINTERS,
  type PrinterProduct,
  type PrinterService,
  type PrintFile,
  type PrintOrder,
  type PrintProduct,
  printerLabel,
} from "../../config/printers";
import { useSearchParams } from "../../lib/nextRouterCompat";
import { printOrdersApi } from "../../services/printOrdersApi";
import { sharingApi } from "../../services/sharingService";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { OptionSelect } from "../ui/option-select";
import { useClientWorkspace } from "./area/ClientWorkspace";
import { GelatoPicker } from "./GelatoPicker";
import { cardSourcesOf, missingCardSources } from "./print/cardPrintFiles";
import { PrintTabs, printTabOf } from "./print/PrintTabs";
import { PrintPicture, ProductGallery, ProductPage } from "./print/PrintViews";
import { errorOf, priceOf, sizeOf } from "./print/printWords";
import { useCardPrintFiles } from "./print/useCardPrintFiles";
import { useFilePicture } from "./print/usePrintMockup";
import "./PrintSection.css";

/**
 * Print: the client orders the studio's print designs and pays the printer's
 * own price by card (docs/plans/print-orders.md). The top level is tabs:
 * Products (the start), Orders, and the studio's Setup (?tab=). One product
 * with its order is a page below them (?item=<id>), with the breadcrumb
 * leading back up, so the browser's Back button works too.
 */

/** Orders the printer still has, counted on the Orders tab. */
const ON_THE_WAY = new Set(["InProgress", "OnHold", "Placing"]);
/** A built-in range product's id starts so (config/printRange.ts). */
const RANGE_ID = "range-";

export function PrintSection({
  decks = [],
  deliverablesHref,
  kitId,
}: {
  /** The brand's canvas designs: each card side gets a print file. */
  decks?: readonly ClientDeck[];
  deliverablesHref: string;
  kitId: string;
}) {
  const { kit } = useClientWorkspace();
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
  const [params] = useSearchParams();
  const studio = me.data?.role === "admin";
  const refreshOrders = orders.mutate;

  // A card side on the canvas with no print file yet is made here, once,
  // so every set prints both sides and its mockup shows its own back.
  // Whoever opens Print: the studio, or a client who may edit the card
  // (the server says; a client who may not is left quietly as before).
  const makeCardFiles = useCardPrintFiles(kitId);
  const tried = useRef<string>("");
  const missing = files.data
    ? missingCardSources(cardSourcesOf(decks), files.data)
    : [];
  const missingKey = missing.map((one) => one.source).join(",");
  useEffect(() => {
    if (!(me.data && missingKey) || tried.current === missingKey) {
      return;
    }
    tried.current = missingKey;
    void makeCardFiles(missing, !studio);
  }, [me.data, studio, missingKey, makeCardFiles, missing]);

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

  const { confirm } = useConfirm();

  /** Files off the kit; the products that print them go with them. */
  const dropFiles = async (ids: string[]) => {
    const next = await printOrdersApi.deleteFiles(kitId, ids);
    await files.mutate(next.files, false);
    await products.mutate(next.products, false);
  };

  // A built-in product is its files: deleting it deletes them. A product
  // the studio set up is only the setup: its files stay.
  const remove = async (product: PrintProduct) => {
    const builtIn = product.id.startsWith(RANGE_ID);
    const sure = await confirm({
      confirmLabel: "Delete",
      description: builtIn
        ? "Its print files are deleted too. A kit sync makes them again while the design is still on a board."
        : "The client can't order it after this. Its print files stay.",
      destructive: true,
      title: `Delete ${product.label}?`,
    });
    if (!sure) {
      return;
    }
    try {
      if (builtIn) {
        await dropFiles(product.assets.map((a) => a.fileId));
      } else {
        await products.mutate(
          await printOrdersApi.deleteProduct(kitId, product.id),
          false
        );
      }
      toast.success(`Deleted ${product.label}`);
    } catch (err) {
      toast.error(errorOf(err, "Could not delete it"));
    }
  };

  const deleteFile = async (file: PrintFile) => {
    const sure = await confirm({
      confirmLabel: "Delete",
      description:
        "Products that print it are deleted too. A kit sync makes it again while the design is still on a board.",
      destructive: true,
      title: `Delete ${file.name}?`,
    });
    if (!sure) {
      return;
    }
    try {
      await dropFiles([file.id]);
      toast.success("Deleted the print file");
    } catch (err) {
      toast.error(errorOf(err, "Could not delete it"));
    }
  };

  const item = params.get("item");
  const chosen = item ? products.data?.find((p) => p.id === item) : undefined;
  const tab = printTabOf(params, studio);

  if (chosen) {
    return (
      <section className="client-area__section print-section">
        <nav aria-label="Breadcrumb" className="client-area__crumbs">
          <Link href={deliverablesHref}>Deliverables</Link>
          <Link href={{ query: {} }} scroll={false}>
            Print
          </Link>
          <span aria-current="page">{chosen.label}</span>
        </nav>
        <ProductPage
          files={files.data ?? []}
          kit={kit}
          kitId={kitId}
          onFilesChange={() => files.mutate()}
          product={chosen}
        />
      </section>
    );
  }

  return (
    <section className="client-area__section print-section print-section--tabs">
      <nav aria-label="Breadcrumb" className="client-area__crumbs">
        <Link href={deliverablesHref}>Deliverables</Link>
      </nav>
      <header className="client-area__head">
        <div>
          <h1 className="client-area__title">Print</h1>
          <p className="client-portal__note">
            Choose a design to print. You pay the printer's price by card, and
            they send it to you.
          </p>
        </div>
      </header>
      <PrintTabs
        active={orders.data?.filter((o) => ON_THE_WAY.has(o.stage)).length ?? 0}
        current={tab}
        studio={studio}
      />
      {tab === "products" ? (
        <PrintStart
          files={files.data ?? []}
          gone={Boolean(item && products.data && !chosen)}
          kitId={kitId}
          onRemove={studio ? (product) => void remove(product) : undefined}
          products={products.data}
          studio={studio}
        />
      ) : null}
      {tab === "orders" ? (
        <PrintOrders
          kitId={kitId}
          onChange={() => void refreshOrders()}
          orders={orders.data}
          studio={studio}
        />
      ) : null}
      {tab === "setup" ? (
        <PrintSetup
          files={files.data}
          filesLoading={files.isLoading}
          kitId={kitId}
          onChange={(next) => void products.mutate(next, false)}
          onDeleteFile={(file) => void deleteFile(file)}
          products={products.data ?? []}
        />
      ) : null}
    </section>
  );
}

/** The studio's tab: the products to offer, and the files they print. */
function PrintSetup({
  files,
  filesLoading,
  kitId,
  onChange,
  onDeleteFile,
  products,
}: {
  files: PrintFile[] | undefined;
  filesLoading: boolean;
  kitId: string;
  onChange: (products: PrintProduct[]) => void;
  onDeleteFile: (file: PrintFile) => void;
  products: PrintProduct[];
}) {
  return (
    <>
      <ProductSetup
        files={files ?? []}
        kitId={kitId}
        onChange={onChange}
        products={products}
      />
      <PrintFiles
        files={files}
        loading={filesLoading}
        onDelete={onDeleteFile}
      />
    </>
  );
}

/** The start: every product as a mockup, by kind. */
function PrintStart({
  files,
  gone,
  kitId,
  onRemove,
  products,
  studio,
}: {
  files: PrintFile[];
  gone: boolean;
  kitId: string;
  onRemove?: (product: PrintProduct) => void;
  products: PrintProduct[] | undefined;
  studio: boolean;
}) {
  return (
    <>
      {gone ? (
        <p className="client-portal__note">
          That print is no longer offered. Choose another below.
        </p>
      ) : null}
      {products?.length ? (
        <ProductGallery
          files={files}
          kitId={kitId}
          onRemove={onRemove}
          products={products}
        />
      ) : null}
      {products ? null : (
        <p className="client-portal__note" role="status">
          Getting your prints…
        </p>
      )}
      {products?.length === 0 ? (
        <p className="client-portal__note">
          {studio
            ? "No print design fits a product yet. Make a business card, letterhead, flyer or poster on a board, then sync the kit."
            : "Nothing is ready to print yet. Your prints show here when their designs are done."}
        </p>
      ) : null}
    </>
  );
}

function FileThumb({ file }: { file: PrintFile }) {
  return (
    <PrintPicture
      alt={`Preview of ${file.name}`}
      shown={useFilePicture(file)}
    />
  );
}

/** The studio's view of the print files the products are made from. */
function PrintFiles({
  files,
  loading,
  onDelete,
}: {
  files: PrintFile[] | undefined;
  loading: boolean;
  onDelete: (file: PrintFile) => void;
}) {
  return (
    <div className="print-section__block">
      <h2 className="print-section__title">Print files</h2>
      {loading || files?.length ? null : (
        <p className="client-portal__note">
          There are no print files yet. Make them from the cards, letterheads
          and other print designs.
        </p>
      )}
      {files?.length ? (
        <ul className="print-section__files">
          {files.map((file) => (
            <li className="print-section__file" key={file.id}>
              <FileThumb file={file} />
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
              <span className="print-section__actions">
                <a
                  className="print-section__open"
                  href={file.url}
                  rel="noreferrer"
                  target="_blank"
                >
                  Open PDF
                </a>
                <Button
                  onClick={() => onDelete(file)}
                  size="sm"
                  variant="outline"
                >
                  Delete
                </Button>
              </span>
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
      className="print-section__block"
      onSubmit={(e) => void save(e)}
    >
      <h2 className="print-section__title">Products the client can order</h2>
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
  if (!orders) {
    return (
      <p className="client-portal__note" role="status">
        Getting your orders…
      </p>
    );
  }
  if (orders.length === 0) {
    return (
      <div className="print-section__empty">
        <p className="client-portal__note">
          No orders yet. Your prints show here once you pay for them.
        </p>
        <Button
          nativeButton={false}
          render={<Link href={{ query: {} }} scroll={false} />}
          variant="outline"
        >
          Choose a product
        </Button>
      </div>
    );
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
      <h2 className="sr-only">Your orders</h2>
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
