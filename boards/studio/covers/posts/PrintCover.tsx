import { useState } from "react";
import { toast } from "sonner";
import { printCheck } from "../../../../config/coverPrint";
import { coverTemplate } from "../../../../config/coverTemplates";
import { useActiveBrand } from "../../../brand/ActiveBrand";
import { brandColorsIn, colorsIn } from "../coverSettings";
import { isSvgCover, type MadeCover } from "../madeCovers";
import { useThemeBrand } from "../themes/themeBrand";
import type { CoverStudio } from "../useCoverStudio";
import { downloadPrintPdf } from "./printCover";

/** How sharp a print will be, in a line. */
const printLine = (
  cover: MadeCover,
  inches: { h: number; w: number }
): string => {
  if (cover.design) {
    return "The PDF has its words and shapes sharp, with bleed and crop marks.";
  }
  if (isSvgCover(cover)) {
    return "Sharp at any size. The PDF has bleed and crop marks.";
  }
  const check = printCheck({ h: cover.height, w: cover.width }, { inches });
  return check?.sharp
    ? `Prints sharp, at ${check.dots} dots an inch.`
    : `Too small for this size: it prints at ${check?.dots} dots an inch and will look soft. Draw it with an SVG model to keep it sharp.`;
};

/** For a cover made at a print size: its PDF, and how it will print. */
export function PrintCover({
  cover,
  studio,
}: {
  cover: MadeCover;
  studio: CoverStudio;
}) {
  const size = coverTemplate(cover.size);
  const { palette, values } = studio;
  const brand = useThemeBrand(
    useActiveBrand()?.kit ?? null,
    cover.design?.colors ?? colorsIn(values, brandColorsIn(values, palette)),
    Boolean(cover.design && size?.inches)
  );
  const [busy, setBusy] = useState(false);
  if (!size?.inches) {
    return null;
  }
  const download = async () => {
    setBusy(true);
    try {
      await downloadPrintPdf(cover, size, brand);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the PDF");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="print-note">
      <p>{printLine(cover, size.inches)}</p>
      <button
        className="studio__button"
        disabled={busy || Boolean(cover.design && !brand)}
        onClick={() => void download()}
        type="button"
      >
        {busy ? "Making the PDF…" : "Download print PDF"}
      </button>
    </div>
  );
}
