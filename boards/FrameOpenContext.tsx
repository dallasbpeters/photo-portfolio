import { createContext, type ReactNode, useContext } from "react";
import { frameSlugs } from "../config/frameSlug";
import type { BoardItem } from "../types";
import type { FitMode } from "./panels/AdSizesPanel";

/**
 * What a frame can do besides sit there: be opened, and be linked to.
 *
 * A context rather than props, and the reason is the shape of what is being
 * asked. The frame's title is the only part of it that takes a pointer, which
 * puts the handle six levels down — page, canvas, item view, item content, frame
 * body — and neither the canvas nor the item view has any opinion about what
 * opening a frame *means*. Threading callbacks through them would have made two
 * of the largest files in the project grow to carry something they do not use.
 *
 * Both halves are optional and they are supplied in different places, which is
 * the point:
 *
 *   the editor    — a link, once the board is published, because that is where
 *                   somebody is standing when they want to share a group
 *   the public page — both, since a visitor can open one and pass it on
 *
 * A frame with neither is the ordinary case: an unpublished board, where the
 * name is simply a field to type in.
 */

/** A trailing slash on the board URL, which would double up on the join. */
const TRAILING_SLASH = /\/$/;

interface FrameActions {
  /** Opens a frame in the full-screen creative editor. */
  designFrame?: (frameId: string) => void;
  /**
   * Downloads a designed frame as one picture, or null for a frame that
   * isn't one (a plain group has no single picture to give).
   */
  downloadFor?: (frameId: string) => (() => void) | null;
  /** Copies the frame and everything on it, beside it. */
  duplicateFrame?: (frameId: string) => void;
  /** Resizes a frame to an ad size, or copies it out at several. */
  fitFrame?: (frameId: string, sizeIds: string[], mode: FitMode) => void;
  /**
   * A designed frame drawn as one picture and uploaded: its address and size.
   * How a frame becomes the brand's logo (FrameLogoButton).
   */
  frameImage?: (
    frameId: string
  ) => Promise<{ height: number; url: string; width: number }>;
  /** The absolute URL of a frame, or null when the board is not published. */
  linkFor?: (frameId: string) => string | null;
  /** Opens the frame as its own view. */
  open?: (frameId: string) => void;
  /** Scales a frame and its contents to the standard size for its name. */
  resetScale?: (frameId: string) => void;
  /**
   * Packs the frame's pictures into a dataset for fal's LoRA trainer.
   *
   * Here for the same reason as the other two: the canvas menu is five levels
   * below the editor and has no opinion about what training *means*, and
   * BoardCanvas.tsx is already too long to carry a callback it does not use.
   * Absent on the published page, where a visitor has no business spending
   * somebody else's fal credit.
   */
  trainOnFrame?: (frameId: string) => void;
}

const FrameContext = createContext<FrameActions>({});

export function FrameOpenProvider({
  children,
  designFrame,
  downloadFor,
  duplicateFrame,
  fitFrame,
  frameImage,
  linkFor,
  onOpenFrame,
  onTrainOnFrame,
  resetScale,
}: {
  children: ReactNode;
  designFrame?: FrameActions["designFrame"];
  downloadFor?: FrameActions["downloadFor"];
  duplicateFrame?: FrameActions["duplicateFrame"];
  fitFrame?: FrameActions["fitFrame"];
  frameImage?: FrameActions["frameImage"];
  linkFor?: (frameId: string) => string | null;
  onOpenFrame?: (frameId: string) => void;
  onTrainOnFrame?: (frameId: string) => void;
  resetScale?: FrameActions["resetScale"];
}) {
  return (
    <FrameContext.Provider
      value={{
        designFrame,
        downloadFor,
        duplicateFrame,
        fitFrame,
        frameImage,
        linkFor,
        open: onOpenFrame,
        resetScale,
        trainOnFrame: onTrainOnFrame,
      }}
    >
      {children}
    </FrameContext.Provider>
  );
}

/** What this frame can do. Empty on an unpublished board in the editor. */
export const useFrameActions = (): FrameActions => useContext(FrameContext);

/**
 * A frame's public URL, given the board's own.
 *
 * Shared by the editor and the published page so the link a frame offers is the
 * one the page resolves — `frameSlugs` is what guarantees they agree, and
 * computing it in two places with two different rules is how a copied link ends
 * up opening the wrong group.
 *
 * Null when the board has no public URL, which is what makes the copy button
 * disappear on an unpublished board rather than offering a link that 404s.
 */
export const frameLink = (
  boardUrl: string | null,
  items: BoardItem[],
  frameId: string
): string | null => {
  if (!boardUrl) {
    return null;
  }
  const slug = frameSlugs(
    items
      .filter((item) => item.kind === "frame")
      .map((frame) => ({ id: frame.id, name: frame.body }))
  ).get(frameId);
  return slug ? `${boardUrl.replace(TRAILING_SLASH, "")}/${slug}` : null;
};
