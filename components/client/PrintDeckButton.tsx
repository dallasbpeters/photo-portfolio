import { HugeiconsIcon } from "@hugeicons/react";
import { Pdf01Icon } from "@hugeicons-pro/core-stroke-sharp";
import { useState } from "react";
import { toast } from "sonner";
import { rememberComponents } from "../../boards/components/store";
import { deckSlides } from "../../boards/present/deckSlides";
import { saveBlob } from "../../boards/studio/render";
import type { ClientDeck } from "../../config/clientBrand";
import { isStationeryDeckKind } from "../../config/kitDeliverables";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import type { BoardItem } from "../../types";
import { Button } from "../ui/button";
import { withWords } from "./deckWords";

const printFrameOf = (deck: ClientDeck, frame: BoardItem): BoardItem => {
  const landscape = frame.width >= frame.height;
  let dimensions: string;
  if (deck.kind === "card") {
    dimensions = landscape ? "1050×600" : "600×1050";
  } else {
    dimensions = landscape ? "3300×2550" : "2550×3300";
  }
  const title = deck.kind === "card" ? "Business card" : "Letterhead";
  return { ...frame, body: `${title} · ${dimensions}` };
};

const printFramePdf = async (
  frame: BoardItem,
  layers: BoardItem[]
): Promise<Blob> => {
  const { exportPrintPdf } = await import("../../boards/creative/exportPrint");
  const { blob } = await exportPrintPdf(frame, layers, null, {
    bleed: true,
    cmyk: true,
    marks: true,
  });
  return blob;
};

/** A canvas stationery design as one CMYK, trimmed PDF, with a page per side. */
const pressPdfOf = async (
  deck: ClientDeck,
  words: Record<string, string>
): Promise<Blob> => {
  const [board, paired] = await Promise.all([
    clientBrandsApi.deck(deck.id),
    deck.pairedDeckId ? clientBrandsApi.deck(deck.pairedDeckId) : null,
  ]);
  const components = [
    ...(board.components ?? []),
    ...(paired?.components ?? []),
  ];
  const design = withWords(
    [...(board.items ?? []), ...(paired?.items ?? [])],
    words,
    components
  );
  rememberComponents(components);
  const slides = deckSlides(design).filter((slide) => slide.kind === "frame");
  if (slides.length === 0) {
    throw new Error("This design has no printable sides");
  }
  const { PDFDocument } = await import("pdf-lib");
  const result = await PDFDocument.create();
  for (const slide of slides) {
    if (slide.kind !== "frame") {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: Keep print requests and PDF memory bounded, in front-to-back order.
    const blob = await printFramePdf(
      printFrameOf(deck, slide.frame),
      slide.layers
    );
    const source = await PDFDocument.load(await blob.arrayBuffer());
    const pages = await result.copyPages(source, source.getPageIndices());
    for (const page of pages) {
      result.addPage(page);
    }
  }
  const bytes = await result.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
};

/** Downloads a stationery design as a press-ready PDF; nothing for any other kind. */
export function PrintDeckButton({
  deck,
  words,
}: {
  deck: ClientDeck;
  words?: Record<string, string>;
}) {
  const [printing, setPrinting] = useState(false);
  if (!isStationeryDeckKind(deck.kind)) {
    return null;
  }
  const print = async () => {
    setPrinting(true);
    try {
      const file = await pressPdfOf(deck, words ?? {});
      const name = deck.name.replace(/[^\w.-]+/g, "-");
      saveBlob(file, `${name}-CMYK-press.pdf`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not make the print PDF"
      );
    } finally {
      setPrinting(false);
    }
  };
  return (
    <Button
      disabled={printing}
      onClick={() => void print()}
      size="sm"
      type="button"
      variant="ghost"
    >
      <span>{printing ? "Making…" : "Print PDF"}</span>
      <HugeiconsIcon icon={Pdf01Icon} />
    </Button>
  );
}
