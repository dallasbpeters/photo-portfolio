import { ArrowLeft, Printer } from "lucide-react";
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
import { PrintOrderPanel } from "./print/PrintOrderPanel";
import { PrintPicture, useFromPrice } from "./print/PrintViews";
import { mockupKindFor } from "./print/printMockup";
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

/** One product, as Canva shows it: the mockup, with its lowest price on it. */
function SheetCard({
  active,
  file,
  kitId,
  onPick,
  picture,
  pictureKey,
  product,
}: {
  active: boolean;
  file: PrintFile | undefined;
  kitId: string;
  onPick: () => void;
  picture: (() => Promise<Blob>) | null;
  pictureKey: string | null;
  product: PrintProduct;
}) {
  const kind = mockupKindFor(product, file);
  const mockup = usePictureMockup(pictureKey, picture, kind);
  const from = useFromPrice(kitId, product, kind);
  return (
    <button
      aria-pressed={active}
      className="print-sheet__card"
      onClick={onPick}
      type="button"
    >
      <span className="print-tile__media">
        <PrintPicture alt={`${product.label}, mockup`} shown={mockup} />
        {from ? (
          <span className="print-tile__from">From {from.price}</span>
        ) : null}
      </span>
      <span className="print-sheet__card-name">{product.label}</span>
    </button>
  );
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
  const [chosenId, setChosenId] = useState("");
  const chosen = offered.find((p) => p.id === chosenId) ?? offered[0];
  const [front] = sides;
  const kind = chosen ? mockupKindFor(chosen, mine[0]?.file) : "poster";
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
        <DialogContent layout="sheet" size="md">
          {step === "look" ? (
            <div className="print-sheet">
              <DialogTitle className="sr-only">Print</DialogTitle>
              <div className="print-sheet__cards">
                {offered.map((product) => (
                  <SheetCard
                    active={product.id === chosen?.id}
                    file={mine[0]?.file}
                    key={product.id}
                    kitId={kitId}
                    onPick={() => setChosenId(product.id)}
                    picture={front ? frontPicture(front, items) : null}
                    pictureKey={
                      front && drawnDesign
                        ? `${boardId}:${front.id}:${drawnDesign}`
                        : null
                    }
                    product={product}
                  />
                ))}
              </div>
              <div className="print-sheet__actions">
                <Button
                  disabled={busy !== null}
                  fullWidth
                  onClick={() => void print()}
                  size="lg"
                  variant="default"
                >
                  {busy === "print"
                    ? "Getting it ready…"
                    : `Print with ${printerLabel(chosen?.service ?? "prodigi")}`}
                </Button>
                <Button
                  disabled={busy !== null}
                  fullWidth
                  onClick={() => void download()}
                  size="lg"
                  variant="outline"
                >
                  {busy === "download" ? "Making the PDF…" : "Download"}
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
              {chosen ? (
                <PrintOrderPanel kind={kind} kitId={kitId} product={chosen} />
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
