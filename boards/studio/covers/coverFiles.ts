import { toast } from "sonner";
import {
  COVER_SIZES,
  type CoverSize,
  coverSize,
} from "../../../config/coverScene";
import { nearestShape } from "../../../config/coverShapes";
import { portfolioService } from "../../../services/portfolioService";
import { saveBlob, svgToPngBlob } from "../render";
import { isSvgCover, type MadeCover } from "./madeCovers";
import { coverSrc } from "./patternCovers";

/** A made cover as a file: to download, to save, to put on a board. */

const FILE_NAME = /[^a-z0-9]+/g;

/** "checking-a-source", for the downloaded file. */
export const nameOfCover = (cover: MadeCover): string =>
  cover.asked
    .toLowerCase()
    .replace(FILE_NAME, "-")
    .split("-")
    .filter(Boolean)
    .slice(0, 6)
    .join("-") || "cover";

/**
 * The size a cover was made for, so a change to it comes out the same. One
 * from before that was kept has the covers' size nearest its shape.
 */
export const sizeOfCover = (cover: MadeCover): CoverSize =>
  cover.size
    ? coverSize(cover.size)
    : nearestShape(COVER_SIZES, { h: cover.height, w: cover.width });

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
    const name = nameOfCover(cover);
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
