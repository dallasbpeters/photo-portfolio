import { toast } from "sonner";
import { COVER_SIZES, type CoverSize } from "../../../config/coverScene";
import { portfolioService } from "../../../services/portfolioService";
import { saveBlob, svgToPngBlob } from "../render";
import { isSvgCover, type MadeCover } from "./madeCovers";
import { coverSrc } from "./patternCovers";

/** A made cover as a file: to download, to save, to put on a board. */

const FILE_NAME = /[^a-z0-9]+/g;

/** "checking-a-source", for the downloaded file. */
const fileNameOf = (cover: MadeCover): string =>
  cover.asked
    .toLowerCase()
    .replace(FILE_NAME, "-")
    .split("-")
    .filter(Boolean)
    .slice(0, 6)
    .join("-") || "cover";

/** The size nearest a cover's shape, so a change to it comes out the same. */
export const sizeOfCover = (cover: MadeCover): CoverSize => {
  const shape = cover.width / cover.height;
  const off = (s: CoverSize) => Math.abs(s.w / s.h - shape);
  return COVER_SIZES.reduce((best, s) => (off(s) < off(best) ? s : best));
};

export const coverBlob = async (cover: MadeCover): Promise<Blob> => {
  const res = await fetch(coverSrc(cover), { mode: "cors" });
  if (!res.ok) {
    throw new Error("That cover couldn't be loaded");
  }
  return await res.blob();
};

/** The cover's own file, or an SVG drawn as a PNG for where SVG won't do. */
export const downloadCover = async (cover: MadeCover, asPng = false) => {
  try {
    const blob = await coverBlob(cover);
    const name = fileNameOf(cover);
    if (asPng) {
      saveBlob(
        await svgToPngBlob(await blob.text(), cover.width, cover.height),
        `${name}.png`
      );
      return;
    }
    saveBlob(blob, `${name}.${isSvgCover(cover) ? "svg" : "png"}`);
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Couldn't download it");
  }
};

/** The cover's address. A pattern has none until it is stored. */
export const addressOf = async (cover: MadeCover): Promise<string> => {
  if (!cover.pattern) {
    return cover.url;
  }
  const file = new File([await coverBlob(cover)], "cover-pattern.svg", {
    type: "image/svg+xml",
  });
  const { url } = await portfolioService.uploadImageFile(
    file,
    undefined,
    "boards/uploads"
  );
  return url;
};
