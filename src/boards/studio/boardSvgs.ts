import { useContext } from "react";
import { isSvgUrl } from "../io/svgRaster";
import { BoardImagesContext } from "./imageShelf";

/**
 * Every SVG on the board, for the pickers that take one: a shader's shape,
 * Logo Type's shape. An SVG uploaded to the board has a .svg address; one
 * drawn on the board (its SVG editor) is kept as a data: address. Both count.
 */

export interface BoardSvg {
  label: string;
  url: string;
}

const FILE_NAME = /([^/?#]+)\.svg(?:[?#].*)?$/i;
const UPLOAD_SUFFIX = /-[A-Za-z0-9]{20,}$/;

/** A board SVG's name: its file name without the upload's suffix. */
export const boardSvgName = (url: string, i: number): string => {
  const match = url.startsWith("data:") ? undefined : url.match(FILE_NAME);
  let file = "";
  try {
    file = decodeURIComponent(match?.[1] ?? "");
  } catch {
    file = match?.[1] ?? "";
  }
  return file.replace(UPLOAD_SUFFIX, "") || `Board SVG ${i + 1}`;
};

export const boardSvgsOf = (
  urls: readonly string[],
  skip: readonly string[] = []
): BoardSvg[] =>
  [...new Set(urls)]
    .filter((u) => isSvgUrl(u) && !skip.includes(u))
    .map((url, i) => ({ label: boardSvgName(url, i), url }));

/** The board's SVGs, leaving out any address in `skip` (the kit's, say). */
export const useBoardSvgs = (skip: readonly string[] = []): BoardSvg[] =>
  boardSvgsOf(useContext(BoardImagesContext), skip);
