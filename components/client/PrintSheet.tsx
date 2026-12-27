import { ArrowLeft, Download, Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { downloadBlob, renderCreative } from "../../boards/creative/exportPng";
import { printDesignOf } from "../../boards/creative/printDesign";
import { framePrintPdf, printLabelOf } from "../../boards/creative/printFile";
import { withTextGhosts } from "../../boards/creative/textGhosts";
import type { PrintFile, PrintProduct } from "../../config/printers";
import { printerLabel } from "../../config/printers";
import {
  printOrdersApi,
  publishPrintFile,
} from "../../services/printOrdersApi";
import type { BoardItem } from "../../types";
import { layersFor } from "../brandGuide/guidePages";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "../ui/dialog";
import { homeCountry, OrderPrints, priceOf } from "./PrintSection";
import "./PrintSheet.css";

/**
 * Print, from the design screen, as Canva does it: the card's sides on a
 * table, the lowest price, then the order. The print file is made again
 * from the design as it is now when it changed since the last one: the
 * site is the truth, and the Mac kit sync brings the new file down
 * (docs/plans/print-orders.md).
 */

interface PrintSheetProps {
  /** Saves the design first, so the file and the saved canvas agree. */
  beforePrint: () => Promise<void>;
  boardId: string;
  items: BoardItem[];
  kitId: string;
  /** The design's frames: a card's front and back, or the one frame. */
  sides: BoardItem[];
}

const MOCKUP_WIDTH = 640;
const PDF_EXTENSION = /\.pdf$/i;

const errorOf = (err: unknown, fallback: string): string =>
  err instanceof Error ? err.message : fallback;

/** Each side's print file, in side order. */
const filesFor = (
  files: readonly PrintFile[],
  boardId: string,
  sides: readonly BoardItem[]
): { file: PrintFile; side: BoardItem }[] =>
  sides.flatMap((side) => {
    const file = files.find((f) => f.source === `${boardId}:${side.id}`);
    return file ? [{ file, side }] : [];
  });

/** The products that print one of these files. */
const productsFor = (
  products: readonly PrintProduct[],
  files: readonly PrintFile[]
): PrintProduct[] => {
  const ids = new Set(files.map((f) => f.id));
  return products.filter((p) => p.assets.some((a) => ids.has(a.fileId)));
};

/** A picture of each side, for the mockup. */
function useSidePictures(
  sides: readonly BoardItem[],
  items: readonly BoardItem[],
  open: boolean
): string[] {
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    if (!open) {
      return;
    }
    let live = true;
    const made: string[] = [];
    (async () => {
      for (const side of sides) {
        const layers = layersFor({ frame: side, items: [...items] });
        // biome-ignore lint/performance/noAwaitInLoops: one full-size canvas at a time, for memory.
        const png = await withTextGhosts(layers, (ghostFor) =>
          renderCreative(side, layers, MOCKUP_WIDTH, ghostFor)
        );
        made.push(URL.createObjectURL(png));
      }
      if (live) {
        setUrls(made);
      }
    })().catch(() => undefined);
    return () => {
      live = false;
      for (const url of made) {
        URL.revokeObjectURL(url);
      }
    };
  }, [items, open, sides]);
  return urls;
}

export function PrintSheet({
  beforePrint,
  boardId,
  items,
  kitId,
  sides,
}: PrintSheetProps) {
  const files = useSWR(["print-files", kitId], () =>
    printOrdersApi.files(kitId)
  );
  const products = useSWR(["print-products", kitId], () =>
    printOrdersApi.products(kitId)
  );
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"look" | "order">("look");
  const [busy, setBusy] = useState<"download" | "print" | null>(null);
  const mine = filesFor(files.data ?? [], boardId, sides);
  const offered = productsFor(
    products.data ?? [],
    mine.map(({ file }) => file)
  );
  const pictures = useSidePictures(sides, items, open);
  const [cheapest] = offered;
  const from = useSWR(
    open && cheapest ? ["print-from", kitId, cheapest.id] : null,
    async () => {
      const quotes = await printOrdersApi.quote(kitId, {
        copies: 1,
        countryCode: homeCountry(),
        productId: cheapest?.id ?? "",
      });
      const totals = quotes.flatMap((q) => (q.total ? [q.total] : []));
      return totals.sort((a, b) => Number(a.amount) - Number(b.amount))[0];
    }
  );

  // Nothing to print: the studio has set up no product for this design.
  if (!(mine.length && offered.length)) {
    return null;
  }

  /**
   * Each side's file made again where the design changed since it was
   * made. The upload replaces the file online; the Mac gets it next sync.
   */
  const freshFiles = async (): Promise<
    { blob: Blob | null; file: PrintFile }[]
  > => {
    await beforePrint();
    const out: { blob: Blob | null; file: PrintFile }[] = [];
    for (const { file, side } of mine) {
      // biome-ignore lint/performance/noAwaitInLoops: one print at a time; the print server takes one job at once.
      const design = await printDesignOf(side, items);
      if (file.design === design) {
        out.push({ blob: null, file });
        continue;
      }
      const { blob, spec } = await framePrintPdf(side, items, {
        cut: true,
        label: printLabelOf(file.name, side),
      });
      await publishPrintFile(kitId, {
        bleedIn: spec.bleedIn,
        blob,
        design,
        heightIn: spec.heightIn,
        name: file.name,
        source: file.source,
        widthIn: spec.widthIn,
      });
      out.push({ blob, file });
    }
    await files.mutate();
    return out;
  };

  const print = async () => {
    setBusy("print");
    try {
      await freshFiles();
      setStep("order");
    } catch (err) {
      toast.error(errorOf(err, "Could not make the print file"));
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    setBusy("download");
    try {
      for (const { blob, file } of await freshFiles()) {
        // biome-ignore lint/performance/noAwaitInLoops: one file at a time.
        const pdf = blob ?? (await (await fetch(file.url)).blob());
        downloadBlob(pdf, file.name.replace(PDF_EXTENSION, ""), "pdf");
      }
    } catch (err) {
      toast.error(errorOf(err, "Could not download the print file"));
    } finally {
      setBusy(null);
    }
  };

  const close = () => {
    setOpen(false);
    setStep("look");
  };

  return (
    <>
      <button
        className="creative__button"
        onClick={() => setOpen(true)}
        type="button"
      >
        <Printer size={15} />
        Print
      </button>
      <Dialog onOpenChange={(next) => !next && close()} open={open}>
        <DialogContent layout="form" size="lg">
          {step === "look" ? (
            <div className="print-sheet">
              <DialogTitle>Print</DialogTitle>
              <div className="print-sheet__table">
                {pictures.length ? (
                  pictures.map((url, at) => (
                    <img
                      alt={sides[at]?.body ?? "Design"}
                      className="print-sheet__side"
                      height={sides[at]?.height}
                      key={url}
                      src={url}
                      width={sides[at]?.width}
                    />
                  ))
                ) : (
                  <span className="print-sheet__wait" role="status">
                    Drawing your design…
                  </span>
                )}
              </div>
              <p className="print-sheet__from">
                {from.data ? `From ${priceOf(from.data)}` : cheapest?.label}
              </p>
              <div className="print-sheet__actions">
                <Button
                  disabled={busy !== null}
                  onClick={() => void download()}
                  variant="outline"
                >
                  <Download />
                  {busy === "download" ? "Making the PDF…" : "Download PDF"}
                </Button>
                <Button disabled={busy !== null} onClick={() => void print()}>
                  <Printer />
                  {busy === "print"
                    ? "Getting it ready…"
                    : `Print with ${printerLabel(cheapest?.service ?? "prodigi")}`}
                </Button>
              </div>
            </div>
          ) : (
            <div className="print-sheet">
              <div className="print-sheet__heading">
                <Button
                  aria-label="Back"
                  onClick={() => setStep("look")}
                  size="icon-sm"
                  variant="ghost"
                >
                  <ArrowLeft />
                </Button>
                <DialogTitle>Order prints</DialogTitle>
              </div>
              <OrderPrints
                files={files.data ?? []}
                kitId={kitId}
                products={offered}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
