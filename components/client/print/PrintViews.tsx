"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import type { PrintFile, PrintProduct } from "../../../config/printers";
import { RANGE_GROUPS } from "../../../config/printRange";
import { printOrdersApi } from "../../../services/printOrdersApi";
import { Button } from "../../ui/button";
import { firstCopies, PrintOrderPanel } from "./PrintOrderPanel";
import { mockupKindFor, type PrintMockupKind } from "./printMockup";
import { homeCountry, priceOf, sizeOf } from "./printWords";
import {
  type MockupState,
  mainFileOf,
  useFilePicture,
  useProductMockup,
} from "./usePrintMockup";
import "../PrintSection.css";

/**
 * The client's print pages: every product as a mockup with its lowest
 * price, and one product's page with the order beside it.
 */

/** A picture, or a soft box while it is drawn. */
export function PrintPicture({
  alt,
  shown,
  wide = false,
}: {
  alt: string;
  shown: MockupState;
  wide?: boolean;
}) {
  return (
    <span
      className="print-picture"
      data-state={shown.state}
      data-wide={wide || undefined}
    >
      {shown.state === "ready" ? (
        <img
          alt={alt}
          className="print-picture__img"
          height={900}
          src={shown.url}
          width={1200}
        />
      ) : (
        <span className="print-picture__wait" role="status">
          {shown.state === "failed" ? "No preview" : "Drawing the mockup…"}
        </span>
      )}
    </span>
  );
}

/** The lowest price for the usual number of copies, sent home. */
export const useFromPrice = (
  kitId: string,
  product: PrintProduct,
  kind: PrintMockupKind
) => {
  const copies = firstCopies(kind);
  const from = useSWR(
    ["print-from", kitId, product.id, copies],
    async () => {
      const quotes = await printOrdersApi.quote(kitId, {
        copies,
        countryCode: homeCountry(),
        productId: product.id,
      });
      const totals = quotes.flatMap((q) => (q.total ? [q.total] : []));
      return (
        totals.sort((a, b) => Number(a.amount) - Number(b.amount))[0] ?? null
      );
    },
    { revalidateOnFocus: false }
  );
  return from.data ? { copies, price: priceOf(from.data) } : null;
};

function ProductTile({
  files,
  kitId,
  product,
}: {
  files: PrintFile[];
  kitId: string;
  product: PrintProduct;
}) {
  const mockup = useProductMockup(product, files);
  const from = useFromPrice(kitId, product, mockup.kind);
  const main = mainFileOf(product, files);
  return (
    <li className="print-tile">
      <span className="print-tile__media">
        <PrintPicture alt={`${product.label}, mockup`} shown={mockup} />
        {from ? (
          <span className="print-tile__from">From {from.price}</span>
        ) : null}
      </span>
      <span className="print-tile__name">{product.label}</span>
      <Button
        fullWidth
        nativeButton={false}
        render={<Link href={{ query: { item: product.id } }} scroll={false} />}
        size="lg"
        variant="default"
      >
        Print
      </Button>
      {main ? (
        <Button
          fullWidth
          nativeButton={false}
          render={
            <a download href={main.url} rel="noreferrer" target="_blank" />
          }
          size="lg"
          variant="outline"
        >
          Download
        </Button>
      ) : null}
    </li>
  );
}

export function ProductGallery({
  files,
  kitId,
  products,
}: {
  files: PrintFile[];
  kitId: string;
  products: PrintProduct[];
}) {
  // The built-in range by group, then the studio's own products.
  const groups = [
    ...RANGE_GROUPS.map(({ group, title }) => ({
      shown: products.filter((p) => p.group === group),
      title,
    })),
    { shown: products.filter((p) => !p.group), title: "More prints" },
  ].filter((g) => g.shown.length > 0);
  return groups.map(({ shown, title }) => (
    <section className="print-section__block" key={title}>
      <h2 className="print-section__title">{title}</h2>
      <ul className="print-gallery">
        {shown.map((product) => (
          <ProductTile
            files={files}
            key={product.id}
            kitId={kitId}
            product={product}
          />
        ))}
      </ul>
    </section>
  ));
}

/** A side as printed, small, to switch the big picture to. */
function SideThumb({
  active,
  file,
  label,
  onPick,
}: {
  active: boolean;
  file: PrintFile;
  label: string;
  onPick: () => void;
}) {
  const shown = useFilePicture(file);
  return (
    <button
      aria-pressed={active}
      className="print-product__thumb"
      onClick={onPick}
      type="button"
    >
      <PrintPicture alt="" shown={shown} />
      <span className="print-product__thumb-label">{label}</span>
    </button>
  );
}

function SideView({ file, label }: { file: PrintFile; label: string }) {
  return <PrintPicture alt={label} shown={useFilePicture(file)} />;
}

const sideLabel = (printArea: string): string =>
  printArea === "default"
    ? "Design"
    : `${printArea[0]?.toUpperCase() ?? ""}${printArea.slice(1)}`;

export function ProductPage({
  files,
  kitId,
  product,
}: {
  files: PrintFile[];
  kitId: string;
  product: PrintProduct;
}) {
  const mockup = useProductMockup(product, files);
  const [view, setView] = useState<string>("mockup");
  const sides = product.assets.flatMap((a) => {
    const file = files.find((f) => f.id === a.fileId);
    return file ? [{ file, label: sideLabel(a.printArea) }] : [];
  });
  const shownSide = sides.find((s) => s.file.id === view);
  const main = mainFileOf(product, files);
  const kind = mockupKindFor(product, main);

  return (
    <div className="print-product">
      <div className="print-product__media">
        {shownSide ? (
          <SideView file={shownSide.file} label={shownSide.label} />
        ) : (
          <PrintPicture alt={`${product.label}, mockup`} shown={mockup} wide />
        )}
        {sides.length ? (
          <div className="print-product__thumbs">
            <button
              aria-pressed={view === "mockup"}
              className="print-product__thumb"
              onClick={() => setView("mockup")}
              type="button"
            >
              <PrintPicture alt="" shown={mockup} />
              <span className="print-product__thumb-label">Mockup</span>
            </button>
            {sides.map((side) => (
              <SideThumb
                active={view === side.file.id}
                file={side.file}
                key={side.file.id}
                label={side.label}
                onPick={() => setView(side.file.id)}
              />
            ))}
          </div>
        ) : null}
      </div>
      <div className="print-product__panel">
        <header className="print-product__head">
          <h1 className="client-area__title">{product.label}</h1>
          <p className="client-portal__note">
            {[sizeOf(main), sides.length > 1 ? "printed both sides" : ""]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </header>
        <PrintOrderPanel kind={kind} kitId={kitId} product={product} />
        {sides.length ? (
          <p className="print-product__files">
            {sides.map((side) => (
              <a
                className="print-product__file"
                href={side.file.url}
                key={side.file.id}
                rel="noreferrer"
                target="_blank"
              >
                {sides.length > 1 ? `${side.label} PDF` : "Print file (PDF)"}
              </a>
            ))}
          </p>
        ) : null}
      </div>
    </div>
  );
}
