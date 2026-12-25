import type { ReactElement, RefObject } from "react";
import { createContext, useContext, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";

import type { BoardItem } from "../types";
import { AffinityIcon } from "./AffinityIcon";
import { FrameBrandSlides } from "./brand/FrameBrandSlides";
import { FrameCardSide } from "./brand/FrameCardSide";
import { FrameGuidePage } from "./brand/FrameGuidePage";
import { FrameGuideSlot } from "./brand/FrameGuideSlot";
import { FrameKitDeliverable } from "./brand/FrameKitDeliverable";
import { FrameLogoButton } from "./brand/FrameLogoButton";
import { FrameSocialPosts } from "./brand/FrameSocialPosts";
import { tintOf } from "./creative/imageAnchor";
import { useFrameActions } from "./FrameOpenContext";
import { FilterTool } from "./filters/FilterTool";
import {
  FALLBACK_EDITOR,
  useVectorEditorName,
} from "./hooks/useVectorEditorName";
import { isVideoUrl } from "./io/isVideo";
import { savePicture } from "./io/savePicture";
import { saveTargetOf } from "./io/saveTarget";
import { isSvgUrl } from "./io/svgRaster";
import { SvgColors } from "./panels/SvgColors";
import { ToolPicker } from "./panels/ToolPicker";
import { ToolPrompt } from "./panels/ToolPrompt";
import { useAnchoredPanel } from "./panels/useAnchoredPanel";
import { FrameStudioButton } from "./studio/FrameStudioButton";
import { MOCKUP_TOOL_ID } from "./studio/mockup/settings";
import { openStudio } from "./studio/studioEvents";
import { openSvgEditor } from "./svgEditor/svgEditorEvents";
import { imageOf, toolContextOf } from "./tools/itemContext";
import { asksForWords, blockedReason, toolsForKind } from "./tools/registry";
import type { Tool } from "./tools/types";
import "./BoardToolBar.css";
import { HugeiconsIcon } from "@hugeicons/react";
import Link04Icon from "@hugeicons-pro/core-stroke-sharp/Link04Icon";
import ToolsIcon from "@hugeicons-pro/core-stroke-sharp/ToolsIcon";
import BrowserIcon from "@hugeicons-pro/core-stroke-standard/BrowserIcon";
import FourFinger03Icon from "@hugeicons-pro/core-stroke-standard/FourFinger03Icon";
import PaintBoardIcon from "@hugeicons-pro/core-stroke-standard/PaintBoardIcon";
import { uprightChrome } from "./geometry/uprightChrome";
import { ImageLinkButton } from "./ImageLinkButton";

/**
 * The tools for the item you have selected, on the item.
 *
 * The registry has been reachable from the right-click menu for a while, which
 * works but hides it: nobody right-clicks a photograph to find out what can be
 * done to it. A bar that appears on the thing you just clicked is how the tools
 * get discovered at all.
 *
 * Item chrome rather than a floating overlay, following BoardTextTools — a
 * child of the item's box, counter-scaled so it holds its size at any zoom, and
 * flipped below when there is no room above. That way it follows the item
 * through every pan, drag and zoom with no position arithmetic: the transform
 * that moves the item moves the bar.
 *
 * `boards/anchorBar.ts` solves the same problem in screen space and has no
 * callers. This is the approach that shipped; that one should go.
 */

/**
 * How many tools sit on the bar before the rest go behind "Tools…".
 *
 * Few, deliberately. The bar's job is to say "there are things you can do
 * here", not to be the whole registry — a row of twelve icons on a small
 * photograph is a menu that happens to be always open, and it covers the
 * picture it belongs to.
 */
const BAR_LIMIT = 3;

/** Which side of the bar its tooltips open on: away from the item. */
const TipSide = createContext<"bottom" | "top">("bottom");

/** A bar button's tooltip: the kit's, shown at once, away from the item. */
function BarTip({ children, tip }: { children: ReactElement; tip: string }) {
  const side = useContext(TipSide);
  return (
    <Tooltip content={tip} delay={0} side={side}>
      {children}
    </Tooltip>
  );
}

interface BoardToolBarProps {
  /** The item's element, measured to decide whether the bar fits above it. */
  anchor: RefObject<HTMLElement | null>;
  /** Cancels the canvas zoom, so the bar is one size at every zoom. */
  chromeScale: { transform: string };
  /** True while a tool is running on this item, so the bar can say so. */
  isRunning: boolean;
  item: BoardItem;
  /**
   * Opens the manual editor on this item. Absent when there is no board to save
   * to — the editor's whole purpose is producing a version to keep.
   */
  onEditManually?: () => void;
  /** Hands the picture to the desktop vector editor. See useAffinityBridge. */
  onOpenInEditor?: (itemId: string) => void;
  /** Changes the item (a picture's tint, from its Colors panel). */
  onPatch?: (patch: Partial<BoardItem>) => void;
  /** Runs the tool. The words come from the picker when the tool needs them. */
  onRun: (
    tool: Tool,
    prompt?: string,
    config?: Record<string, unknown>
  ) => void;
}

/**
 * Out to the desktop vector editor.
 *
 * Beside "Edit by hand" because it is the same choice one step further: the
 * built-in editor for a crop, a real vector app for anything that needs
 * drawing. It was only in the right-click menu, and only for results that
 * were already vector art — which is almost nothing a board makes.
 *
 * Named after whatever the bridge opens, so it reads "Boxy SVG" rather than
 * something generic; "Editor" only when the bridge is not running to ask.
 * Answers "should I exist" itself, so the bar it sits in gains no branch.
 */
function EditorButton({
  itemId,
  onOpen,
}: {
  itemId: string;
  onOpen?: (itemId: string) => void;
}) {
  const editor = useVectorEditorName();
  if (!onOpen) {
    return null;
  }
  // The fallback is a phrase, not a name — "Open in your editor" reads on a
  // tooltip and "your editor" does not read as a button's name.
  const label = editor === FALLBACK_EDITOR ? "Editor" : editor;
  return (
    <BarTip tip={`Open in ${editor} and save there to bring it back`}>
      <Button
        aria-label={`Open in ${label}`}
        onClick={() => onOpen(itemId)}
        size="xs"
        variant="ghost"
      >
        <AffinityIcon />
      </Button>
    </BarTip>
  );
}

/**
 * An SVG's own colors, changed on the item rather than in a vector app.
 * Answers "should I exist" itself (only for an SVG), and hangs its panel off
 * the bar on the bar's side, as the tool picker does.
 */
function SvgColorsTool({
  above,
  item,
  onPatch,
}: {
  above: boolean;
  item: BoardItem;
  onPatch?: (patch: Partial<BoardItem>) => void;
}) {
  const [open, setOpen] = useState(false);
  const url = imageOf(item);
  if (!(url && isSvgUrl(url))) {
    return null;
  }
  return (
    <>
      <BarTip tip="Change the colors this SVG is drawn in">
        <Button
          aria-expanded={open}
          aria-label="Colors"
          onClick={() => setOpen((was) => !was)}
          size="xs"
          variant="ghost"
        >
          <HugeiconsIcon icon={PaintBoardIcon} />
        </Button>
      </BarTip>
      {open ? (
        <div
          className={`board-toolbar__panel ${
            above
              ? "board-toolbar__panel--above"
              : "board-toolbar__panel--below"
          }`}
        >
          <SvgColors
            itemId={item.id}
            onClose={() => setOpen(false)}
            onTint={
              onPatch
                ? (tint) => onPatch({ config: { ...item.config, tint } })
                : undefined
            }
            tint={tintOf(item)}
            url={url}
          />
        </div>
      ) : null}
    </>
  );
}

/**
 * The SVG editor, opened over this item: points, curves, paint, clipping,
 * masking and boolean operations, edited where the picture sits. Only for
 * an SVG; a raster has "Edit by hand" instead.
 */
function EditSvgButton({
  anchor,
  item,
}: {
  anchor: RefObject<HTMLElement | null>;
  item: BoardItem;
}) {
  const url = imageOf(item);
  if (!(url && isSvgUrl(url))) {
    return null;
  }
  return (
    <BarTip tip="Edit this SVG here: points, curves, paint, clip, mask, combine">
      <Button
        onClick={() => {
          if (anchor.current) {
            openSvgEditor({ anchor: anchor.current, itemId: item.id, url });
          }
        }}
        size="xs"
        variant="ghost"
      >
        Edit SVG
      </Button>
    </BarTip>
  );
}

/** Opens the Mockup Studio on the item: any frame, or any picture. */
function MockupButton({ item }: { item: BoardItem }) {
  if (!(item.kind === "frame" || imageOf(item))) {
    return null;
  }
  return (
    <BarTip tip="Mock up on a device or in print, in the Mockup Studio">
      <Button
        aria-label="Mock up"
        onClick={() => openStudio(MOCKUP_TOOL_ID, item.id)}
        size="xs"
        variant="ghost"
      >
        <HugeiconsIcon icon={BrowserIcon} />
      </Button>
    </BarTip>
  );
}

/** A frame's public link, copied; nothing for other items or an unpublished board. */
function FrameLinkButton({ href }: { href: string | null }) {
  if (!href) {
    return null;
  }
  return (
    <BarTip tip={href}>
      <Button
        aria-label="Copy frame link"
        onClick={() => void copyFrameLink(href)}
        size="xs"
        variant="ghost"
      >
        <HugeiconsIcon icon={Link04Icon} />
      </Button>
    </BarTip>
  );
}

/** Saves the picture as it is on screen, filter included; nothing when the item has none. */
function SaveImageButton({
  item,
  shown,
}: {
  item: BoardItem;
  shown: ReturnType<typeof saveTargetOf>;
}) {
  if (!shown) {
    return null;
  }
  return (
    <BarTip tip={`Save this ${shown.noun}`}>
      <Button
        onClick={() => {
          void savePicture(item, shown);
        }}
        size="xs"
        variant="ghost"
      >
        Save
      </Button>
    </BarTip>
  );
}

/**
 * Whether a press should first ask for words rather than run.
 *
 * The area before the words, and both before the run. Asking what goes there
 * and *then* discovering nothing has been painted would throw the typed answer
 * away — the runner arms the brush and stops, so anything collected first would
 * be collected twice. So a tool still missing its mask runs (to arm the brush).
 */
const needsWordsFirst = (
  tool: Tool,
  context: { hasMask: boolean; hasPrompt: boolean }
): boolean =>
  !(tool.needsMask && !context.hasMask) &&
  asksForWords(tool, context.hasPrompt);

export function BoardToolBar({
  anchor,
  chromeScale,
  isRunning,
  item,
  onEditManually,
  onOpenInEditor,
  onPatch,
  onRun,
}: BoardToolBarProps) {
  const [picking, setPicking] = useState(false);
  /**
   * A tool from the bar that still needs words.
   *
   * The bar's buttons used to call `onRun` straight out, which meant Edit ran
   * on whatever the item happened to carry and was refused for having nothing —
   * "needs a description" with no field in sight. Both paths in now lead through
   * the same step: the picker sets this, and so does a button.
   */
  const [pending, setPending] = useState<Tool | null>(null);
  const { panelRef, placement } = useAnchoredPanel(anchor);
  const above = placement === "above";

  /*
   * This frame's link, when there is one. Null for every other kind of item and
   * for an unpublished board.
   */
  const { linkFor } = useFrameActions();
  const frameHref = item.kind === "frame" ? (linkFor?.(item.id) ?? null) : null;

  const context = toolContextOf(item);
  /*
   * The picture as it is now, which is the one worth saving.
   *
   * imageOf follows the same precedence the canvas draws with, so an item that
   * has been rotated, retouched or generated into saves the version on screen
   * rather than the one it arrived as.
   */
  const shown = saveTargetOf(item, imageOf(item));
  // A clip has a URL and so passes `hasImage`, but the photo editor draws its
  // source into a canvas — handed an mp4 it would open on nothing.
  const canEditByHand =
    Boolean(onEditManually) && !isVideoUrl(imageOf(item) ?? "");
  const applicable = toolsForKind(item.kind);
  // Runnable ones first: the bar is the quick path, and a row that leads with
  // something greyed out spends its space saying no. The blocked ones are still
  // reachable through the picker, which explains why.
  // A tool whose only obstacle is a missing prompt or a missing mask counts as
  // runnable here: pressing it collects the words, or hands over the brush, so
  // `collecting` answers the question the bar is actually asking — could this
  // get somewhere if I pressed it? Greying Replace out instead left the one
  // control that would ungrey it in a different toolbar, unrelated to it.
  const collecting = { ...context, hasMask: true, hasPrompt: true };
  const quick = applicable
    .filter((tool) => blockedReason(tool, collecting) === null)
    .slice(0, BAR_LIMIT);

  /** A press on the bar: run it, or take the next step towards running it. */
  const choose = (tool: Tool) => {
    if (needsWordsFirst(tool, context)) {
      setPending(tool);
      return;
    }
    onRun(tool);
  };

  // A node gets no bar: it is a recipe, and a generating one saves its results
  // from its own gallery. A Clip node is the exception. It holds a file and
  // has no download of its own, so without the bar its only way off the board
  // was a right-click nobody knew to try.
  const clipOnly = item.nodeType === "clip" && shown !== null;
  if (applicable.length === 0 && !clipOnly && item.kind !== "frame") {
    return null;
  }

  const panel = pending ? (
    <ToolPrompt
      onCancel={() => setPending(null)}
      onSubmit={(words, config) => {
        const tool = pending;
        setPending(null);
        onRun(tool, words, config);
      }}
      tool={pending}
    />
  ) : (
    <ToolPicker
      className="board-toolbar__picker"
      context={collecting}
      kind={item.kind}
      onClose={() => setPicking(false)}
      onPick={(tool, prompt, config) => {
        setPicking(false);
        if (prompt) {
          onRun(tool, prompt, config);
        } else {
          choose(tool);
        }
      }}
    />
  );

  return (
    // The press is stopped here for the same reason the delete button and the
    // resize handles stop theirs: without it the canvas reads a press on a
    // control as the start of a drag, and the item slides out from under the
    // pointer mid-click.
    <TipSide.Provider value={above ? "top" : "bottom"}>
      <div
        // Stacking and anchoring are in the stylesheet — see .board-toolbar.
        className={`board-toolbar ${
          above ? "board-toolbar--above" : "board-toolbar--below"
        }`}
        onPointerDown={(e) => e.stopPropagation()}
        ref={panelRef}
        style={uprightChrome(item, chromeScale.transform, above)}
      >
        {/* The bar stays put while a panel is open, and the panel hangs off it.
          Swapping the bar *for* the panel changed this element's height, which
          re-ran the above/below decision and moved the whole thing mid-click —
          the menu appearing somewhere unrelated to the button that opened it. */}
        <div className="board-toolbar__bar">
          {/*
           * A frame's own address, on the frame.
           *
           * First shipped as an icon beside the frame's name, which was the wrong
           * place twice over: it did not counter-scale, so at a board's usual zoom
           * it was a seven-pixel unlabelled square, and the name is board content
           * rather than chrome. Here it is labelled, one size at every zoom, and
           * in the row where an item's other actions already live.
           *
           * Only for a frame, and only once the board is published — an
           * unpublished one has no public URL, and a button handing over a link
           * that 404s is worse than no button. The context is read here rather
           * than threaded through the canvas; see FrameOpenContext.
           */}
          <FrameLinkButton href={frameHref} />
          <FrameLogoButton item={item} />
          <FrameStudioButton item={item} />
          <FrameGuidePage item={item} />
          <FrameBrandSlides item={item} />
          <FrameCardSide item={item} onPatch={onPatch} />
          <FrameSocialPosts item={item} />
          <FrameGuideSlot item={item} />
          <FrameKitDeliverable item={item} />
          {isRunning ? (
            <span className="board-toolbar__status">Working…</span>
          ) : (
            quick.map((tool) => (
              <BarTip key={tool.id} tip={tool.description}>
                <Button
                  // The icon comes from the registry as plain data, so the
                  // registry stays React-free. A tool without one shows its label.
                  aria-label={tool.label}
                  onClick={() => choose(tool)}
                  size="xs"
                  variant="ghost"
                >
                  {tool.icon ? (
                    <HugeiconsIcon icon={tool.icon} size={18} />
                  ) : (
                    tool.label
                  )}
                </Button>
              </BarTip>
            ))
          )}
          {/*
           * Saving the picture, on the picture.
           *
           * There was no way to get an ordinary image off a board at all. A
           * node's own result had a download button and nothing else did, so a
           * photograph, a reference, a drawing, or anything dragged in from
           * Drive could be looked at and worked on and never taken away — and
           * the way out was a right-click, which the canvas overrides.
           *
           * First in the bar, before the tools. It is the one action here that
           * does not change the item, and the only one anybody needs when they
           * have finished rather than started.
           */}
          <SaveImageButton item={item} shown={shown} />
          <ImageLinkButton item={item} shown={Boolean(shown)} />
          {/* Beside the AI tools rather than buried in the picker: the choice
            between describing a change and making it by hand is the first one,
            not one of thirty. Only for items that have a picture to open. */}
          {canEditByHand && context.hasImage ? (
            <BarTip tip="Crop, straighten and grade by hand">
              <Button
                aria-label="Edit by hand"
                onClick={() => onEditManually?.()}
                size="xs"
                variant="ghost"
              >
                <HugeiconsIcon icon={FourFinger03Icon} />
              </Button>
            </BarTip>
          ) : null}
          {/* A vector editor has nothing to do with an mp4. */}
          {shown?.noun === "clip" ? null : (
            <EditorButton itemId={item.id} onOpen={onOpenInEditor} />
          )}
          <EditSvgButton anchor={anchor} item={item} />
          <SvgColorsTool above={above} item={item} onPatch={onPatch} />
          <FilterTool above={above} item={item} onPatch={onPatch} />
          <MockupButton item={item} />
          {applicable.length > 0 ? (
            <BarTip tip="Every tool for this item">
              <Button
                aria-expanded={picking || pending !== null}
                aria-label="Tools"
                onClick={() => {
                  setPending(null);
                  setPicking((open) => !open);
                }}
                size="xs"
                variant="ghost"
              >
                <HugeiconsIcon icon={ToolsIcon} />
              </Button>
            </BarTip>
          ) : null}
        </div>

        {/* Hung directly off the bar, on whichever side the bar itself is on, so
          it always reads as belonging to the button that opened it. */}
        {picking || pending ? (
          <div
            className={`board-toolbar__panel ${
              above
                ? "board-toolbar__panel--above"
                : "board-toolbar__panel--below"
            }`}
          >
            {panel}
          </div>
        ) : null}
      </div>
    </TipSide.Provider>
  );
}

/**
 * Puts a frame's link on the clipboard, or shows it when that is refused.
 *
 * A denied clipboard permission is not an error worth a red toast — the link is
 * not a secret, so displaying it is a usable fallback rather than a dead end.
 */
const copyFrameLink = async (href: string): Promise<void> => {
  try {
    await navigator.clipboard.writeText(href);
    toast.success("Frame link copied");
  } catch {
    toast.message(href);
  }
};
