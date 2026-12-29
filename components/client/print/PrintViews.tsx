"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import type { PrintFile, PrintProduct } from "../../../config/printers";
import {
  type MockupSide,
  mainFileOf,
  mockupKindFor,
  type PrintMockupKind,
  printSidesOf,
} from "../../../config/printMockupPlan";
import { RANGE_GROUPS } from "../../../config/printRange";
import type { BrandKit } from "../../../services/brandKitService";
import { printOrdersApi } from "../../../services/printOrdersApi";
import { Button } from "../../ui/button";
import { useDesignScreen } from "../useDesignScreen";
import { firstCopies, PrintOrderPanel } from "./PrintOrderPanel";
import { errorOf, homeCountry, priceOf, sizeOf } from "./printWords";
import { refreshPrintFiles, sourceOf } from "./refreshPrintFiles";
import {
  type MockupState,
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
  onRemove,
  product,
}: {
  files: PrintFile[];
  kitId: string;
  onRemove?: (product: PrintProduct) => void;
  product: PrintProduct;
}) {
  const mockup = useProductMockup(product, files, kitId);
  const from = useFromPrice(kitId, product, mockup.kind);
  return (
    <li className="print-tile">
      <Link
        className="print-tile__link"
        href={{ query: { item: product.id } }}
        scroll={false}
      >
        <PrintPicture alt="" shown={mockup} />
        <span className="print-tile__name">{product.label}</span>
        <span className="print-tile__from">
          {from ? `From ${from.price}` : "\u00a0"}
        </span>
      </Link>
      {onRemove ? (
        <Button
          aria-label={`Delete ${product.label}`}
          className="print-tile__remove"
          onClick={() => onRemove(product)}
          size="icon-sm"
          title="Delete"
          variant="outline"
        >
          <Trash2 />
        </Button>
      ) : null}
    </li>
  );
}

const ALL = "all";
const MORE = "more";

export function ProductGallery({
  files,
  kitId,
  onRemove,
  products,
}: {
  files: PrintFile[];
  kitId: string;
  /** The studio's delete. Clients get no delete. */
  onRemove?: (product: PrintProduct) => void;
  products: PrintProduct[];
}) {
  const [picked, setPicked] = useState<string>(ALL);
  // The built-in range by group, then the studio's own products.
  const groups = [
    ...RANGE_GROUPS.map(({ group, title }) => ({
      id: group as string,
      shown: products.filter((p) => p.group === group),
      title,
    })),
    { id: MORE, shown: products.filter((p) => !p.group), title: "More prints" },
  ].filter((g) => g.shown.length > 0);
  const showing = groups.filter((g) => picked === ALL || g.id === picked);
  return (
    <>
      {groups.length > 1 ? (
        <fieldset className="print-filter">
          <legend className="sr-only">Show</legend>
          {[{ id: ALL, title: "All" }, ...groups].map((g) => (
            <Button
              aria-pressed={picked === g.id}
              key={g.id}
              onClick={() => setPicked(g.id)}
              size="sm"
              variant={picked === g.id ? "selected" : "outline"}
            >
              {g.title}
            </Button>
          ))}
        </fieldset>
      ) : null}
      {showing.map(({ id, shown, title }) => (
        <section className="print-section__block" key={id}>
          <h2 className="print-section__title">{title}</h2>
          <ul className="print-gallery">
            {shown.map((product) => (
              <ProductTile
                files={files}
                key={product.id}
                kitId={kitId}
                onRemove={onRemove}
                product={product}
              />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** A side as printed, small, to switch the big picture to. */
function SideThumb({
  active,
  label,
  onPick,
  side,
}: {
  active: boolean;
  label: string;
  onPick: () => void;
  side: MockupSide;
}) {
  const shown = useFilePicture(side.file, side.page);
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

function SideView({ label, side }: { label: string; side: MockupSide }) {
  return (
    <PrintPicture alt={label} shown={useFilePicture(side.file, side.page)} />
  );
}

/** Front and Back where it has two sides; else just the design. */
const sideLabel = (index: number, count: number): string => {
  if (count < 2) {
    return "Design";
  }
  return index === 0 ? "Front" : "Back";
};

const sideKey = (side: MockupSide): string => `${side.file.id}#${side.page}`;

/**
 * Edit before printing: the design opens in the editor, and on close the
 * print files are made again from what the client changed (a phone number,
 * the letter's words). Until they are, nothing can be ordered.
 */
const useEditDesign = (
  kit: BrandKit | undefined,
  kitId: string,
  files: PrintFile[],
  onFilesChange: () => Promise<unknown>
) => {
  const [making, setMaking] = useState(false);
  const changed = useRef<boolean>(false);
  const design = useDesignScreen(
    kit,
    () => {
      changed.current = true;
    },
    async () => {
      if (!changed.current) {
        return;
      }
      changed.current = false;
      setMaking(true);
      try {
        const made = await refreshPrintFiles(kitId, files);
        await onFilesChange();
        if (made > 0) {
          toast.success("Saved. The print now has your changes.");
        }
      } catch (err) {
        toast.error(errorOf(err, "Could not update the print file"));
      } finally {
        setMaking(false);
      }
    }
  );
  const from = files[0] ? sourceOf(files[0]) : null;
  // A card set opens with both sides: the back's frame, when on one board.
  const back = files[1] ? sourceOf(files[1]) : null;
  const backFrameId =
    back && back.boardId === from?.boardId ? back.frameId : undefined;
  const open =
    kit && from
      ? () =>
          design.open({
            backFrameId,
            boardId: from.boardId,
            frameId: from.frameId,
          })
      : null;
  return { making, open, screen: design.screen };
};

export function ProductPage({
  files,
  kit,
  kitId,
  onFilesChange,
  product,
}: {
  files: PrintFile[];
  kit: BrandKit | undefined;
  kitId: string;
  onFilesChange: () => Promise<unknown>;
  product: PrintProduct;
}) {
  const mockup = useProductMockup(product, files, kitId);
  const [view, setView] = useState<string>("mockup");
  // A two-page PDF is front and back in one file: two sides, one download.
  const sides = printSidesOf(product, files).map((side, i, all) => ({
    ...side,
    key: sideKey(side),
    label: sideLabel(i, all.length),
  }));
  const downloads = sides.filter(
    (side, i) => sides.findIndex((s) => s.file.id === side.file.id) === i
  );
  const shownSide = sides.find((s) => s.key === view);
  const main = mainFileOf(product, files);
  const kind = mockupKindFor(product, main);
  const edit = useEditDesign(
    kit,
    kitId,
    downloads.map((side) => side.file),
    onFilesChange
  );

  return (
    <div className="print-product">
      <div className="print-product__media">
        {shownSide ? (
          <SideView label={shownSide.label} side={shownSide} />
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
                active={view === side.key}
                key={side.key}
                label={side.label}
                onPick={() => setView(side.key)}
                side={side}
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
        <div className="print-product__design">
          <p className="client-portal__note">
            {edit.open
              ? "Check the words first, like your phone number or the letter's text. Your version is saved and printed."
              : "This is the design that prints."}
          </p>
          <div className="print-product__design-actions">
            {edit.open ? (
              <Button
                disabled={edit.making}
                onClick={edit.open}
                size="sm"
                variant="outline"
              >
                {edit.making ? "Updating the print…" : "Edit design"}
              </Button>
            ) : null}
            {downloads.map((side) => (
              <Button
                key={side.file.id}
                nativeButton={false}
                render={
                  <a
                    download
                    href={side.file.url}
                    rel="noreferrer"
                    target="_blank"
                  />
                }
                size="sm"
                variant="outline"
              >
                {downloads.length > 1 ? `${side.label} PDF` : "Download PDF"}
              </Button>
            ))}
          </div>
        </div>
        {edit.making ? (
          <p className="client-portal__note" role="status">
            Making the print file from your changes…
          </p>
        ) : (
          <PrintOrderPanel kind={kind} kitId={kitId} product={product} />
        )}
        {edit.screen}
      </div>
    </div>
  );
}
