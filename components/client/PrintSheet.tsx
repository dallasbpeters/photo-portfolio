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
import { firstCopies, PrintOrderPanel } from "./print/PrintOrderPanel";
import { PrintPicture } from "./print/PrintViews";
import { mockupKindFor } from "./print/printMockup";
import { homeCountry, priceOf } from "./print/printWords";
import { usePictureMockup } from "./print/usePrintMockup";
import "./PrintSheet.css";

/**
 * Print, from the design screen, as Canva does it: the design as the real
 * thing (a 3D mockup), the lowest price, then the order. The print file is made again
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

const PICTURE_WIDTH = 1600;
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

/** The front as it is now, drawn for the mockup. */
const frontPicture = (side: BoardItem, items: readonly BoardItem[]) => () => {
  const layers = layersFor({ frame: side, items: [...items] });
  return withTextGhosts(layers, (ghostFor) =>
    renderCreative(side, layers, PICTURE_WIDTH, ghostFor)
  );
};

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
  const [cheapest] = offered;
  const [front] = sides;
  const kind = cheapest ? mockupKindFor(cheapest, mine[0]?.file) : "poster";
  // Keyed on the design as it is, so a change draws a new mockup.
  const [drawnDesign, setDrawnDesign] = useState("");
  useEffect(() => {
    if (!(open && front)) {
      return;
    }
    let live = true;
    printDesignOf(front, items)
      .then((next) => live && setDrawnDesign(next))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [front, items, open]);
  const mockup = usePictureMockup(
    open && front && drawnDesign
      ? `${boardId}:${front.id}:${drawnDesign}`
      : null,
    front ? frontPicture(front, items) : null,
    kind
  );
  const from = useSWR(
    open && cheapest
      ? ["print-from", kitId, cheapest.id, firstCopies(kind)]
      : null,
    async () => {
      const quotes = await printOrdersApi.quote(kitId, {
        copies: firstCopies(kind),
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
              <span className="print-sheet__media">
                <PrintPicture alt="Your design, printed" shown={mockup} wide />
                {from.data ? (
                  <span className="print-tile__from">
                    From {priceOf(from.data)}
                  </span>
                ) : null}
              </span>
              <p className="print-sheet__name">{cheapest?.label}</p>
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
              {cheapest ? (
                <PrintOrderPanel kind={kind} kitId={kitId} product={cheapest} />
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
