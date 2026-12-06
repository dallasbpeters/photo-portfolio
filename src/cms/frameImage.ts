import { pageDesignOf } from "../../config/pageDesign.js";
import { exportWidthFor } from "../boards/creative/exportPng";
import { portfolioService } from "../services/portfolioService";
import type { BoardItem, BoardWire } from "../types";
import { pageFrameKey } from "./pageFrameKey";

/**
 * A canvas frame as a page picture: drawn as the board shows it, kept as
 * our own file, and marked with where it came from. A picture, not a live
 * frame, because a published page is public and the board is not; the
 * marks let the Pages editor draw it again when the frame changes
 * (useFrameFollow.ts).
 */

export interface FrameImageAttrs {
  alt: string;
  frameBoard: string;
  frameId: string;
  frameKey: string;
  src: string;
}

/**
 * Wide enough to stay sharp across the page's reading column on a 2x
 * screen. Drawn at the frame's own board size, a frame 720 px across was
 * stretched to 760 and went soft; the column wants about 1,520 px.
 */
const SHARP_WIDTH = 1600;
/** The longest side drawn, so a tall frame stays quick to draw and upload. */
const MAX_SIDE = 4800;

/** The frame as a PNG, as the board shows it, sharp at the page's width. */
const drawSharp = async (
  frame: BoardItem,
  items: BoardItem[],
  wires: BoardWire[]
): Promise<Blob> => {
  if (pageDesignOf(frame.config)) {
    const { renderFrameAsSeen } = await import(
      "../boards/studio/mockup/mockupSource"
    );
    return (await renderFrameAsSeen(frame, items, wires)).png;
  }
  const { renderFrameAt } = await import("../boards/io/frameRender");
  const base = Math.max(1, exportWidthFor(frame));
  const longest = base * Math.max(1, frame.height / Math.max(1, frame.width));
  const density = Math.min(
    Math.max(2, SHARP_WIDTH / base),
    MAX_SIDE / Math.max(1, longest)
  );
  return await renderFrameAt(frame, items, Math.max(1, density), wires);
};

/** The frame drawn now, uploaded, with the marks the page keeps. */
export const drawFrameImage = async (
  boardId: string,
  frame: BoardItem,
  items: BoardItem[],
  wires: BoardWire[]
): Promise<FrameImageAttrs> => {
  const png = await drawSharp(frame, items, wires);
  const name = frame.body || "Frame";
  const { url } = await portfolioService.uploadImageFile(
    new File([png], `${name}.png`, { type: "image/png" }),
    undefined,
    "pages/frames"
  );
  return {
    alt: name,
    frameBoard: boardId,
    frameId: frame.id,
    frameKey: pageFrameKey(frame, items),
    src: url,
  };
};
