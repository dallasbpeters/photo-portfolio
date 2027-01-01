import type { CoverTemplate } from "../../../../config/coverTemplates";
import { exportPrintPdf } from "../../../creative/exportPrint";
import { saveBlob } from "../../render";
import { nameOfCover } from "../coverFiles";
import type { MadeCover } from "../madeCovers";
import type { ThemeBrand } from "../themes/themeBrand";
import { coverFrame, storedAddress } from "./coverFrames";

/**
 * A cover as the PDF a print shop takes: cut to its size, with bleed and crop
 * marks. Its words and shapes are drawn as shapes, so they stay sharp.
 */
export const downloadPrintPdf = async (
  cover: MadeCover,
  size: CoverTemplate,
  brand: ThemeBrand | null
): Promise<void> => {
  const url = await storedAddress(cover);
  const { frame, layers } = coverFrame(cover, size, { brand, url });
  const { blob } = await exportPrintPdf(frame, layers, null, {
    bleed: true,
    cmyk: false,
    marks: true,
  });
  saveBlob(blob, `${nameOfCover(cover)}-print.pdf`);
};
