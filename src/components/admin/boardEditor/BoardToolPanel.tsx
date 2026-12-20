import { HugeiconsIcon } from "@hugeicons/react";
import BrowserIcon from "@hugeicons-pro/core-stroke-standard/BrowserIcon";
import ColorsIcon from "@hugeicons-pro/core-stroke-standard/ColorsIcon";
import Film01Icon from "@hugeicons-pro/core-stroke-standard/Film01Icon";
import FolderLibraryIcon from "@hugeicons-pro/core-stroke-standard/FolderLibraryIcon";
import FrameIcon from "@hugeicons-pro/core-stroke-standard/FrameIcon";
import Image01Icon from "@hugeicons-pro/core-stroke-standard/Image01Icon";
import LinkSquare01Icon from "@hugeicons-pro/core-stroke-standard/LinkSquare01Icon";
import MagicWand01Icon from "@hugeicons-pro/core-stroke-standard/MagicWand01Icon";
import NotebookIcon from "@hugeicons-pro/core-stroke-standard/NotebookIcon";
import PackageIcon from "@hugeicons-pro/core-stroke-standard/PackageIcon";
import PaintBoardIcon from "@hugeicons-pro/core-stroke-standard/PaintBoardIcon";
import PaintBucketIcon from "@hugeicons-pro/core-stroke-standard/PaintBucketIcon";
import RepeatIcon from "@hugeicons-pro/core-stroke-standard/RepeatIcon";
import SearchVisualIcon from "@hugeicons-pro/core-stroke-standard/SearchVisualIcon";
import SparklesIcon from "@hugeicons-pro/core-stroke-standard/SparklesIcon";
import TextIcon from "@hugeicons-pro/core-stroke-standard/TextIcon";
import VideoReplayIcon from "@hugeicons-pro/core-stroke-standard/VideoReplayIcon";
import WebDesign01Icon from "@hugeicons-pro/core-stroke-standard/WebDesign01Icon";
import { motion } from "motion/react";
import { type ReactNode, useState } from "react";
import type { NodeTypeId } from "../../../../config/nodeTypes.js";
import type { ChecklistBoard } from "../../../boards/brand/BrandChecklist";
import { ICON_PLACED_SIDE } from "../../../boards/brand/kitIconPlace";
import { BrandDock } from "../../../boards/panels/BrandDock";
import type { ShaderConfig } from "../../../boards/shaders/shaderConfig";
import { openStudio } from "../../../boards/studio/studioEvents";
import { NewSvgButton } from "../../../boards/svgEditor/NewSvgButton";
import { Button } from "../../ui/button";
import { Tooltip } from "../../ui/tooltip";
import type { ExternalImage, InsertTab } from "../BoardInsertPanel";
import "./boardEditorChrome.css";

/**
 * The insert rail down the left of the board.
 *
 * Lifted out of BoardEditor.tsx, which had no room left to grow. It is a list of
 * buttons and nothing else — every handler comes from a hook — so this file can
 * be read as "what you can add to a board" without working out what any of it
 * does.
 *
 * Placing a node costs nothing. Everything here arrives idle and unwired and
 * does not spend until it is run, which is Principle VI's rule that a paid
 * operation is never a side effect of editing.
 */
export interface BoardToolPanelProps {
  /** The board, for the Brand panel's checklist to link lines to frames. */
  checklistBoard?: ChecklistBoard;
  onAddFrame: () => void;
  onAddNode: (nodeType: NodeTypeId, config?: Record<string, unknown>) => void;
  /** Places a brand kit's shader stack. */
  onAddShader: (shader: ShaderConfig) => void;
  /** A new, empty SVG of this size, opened in the SVG editor. */
  onAddSvg: (width: number, height: number) => void;
  onAddWritable: (kind: "note" | "text") => void;
  /**
   * Drops a brand logo, library image or icon onto the board, at the usual
   * image size or the size given.
   */
  onInsertImage: (
    image: ExternalImage,
    size?: { height: number; width: number }
  ) => void;
  /** Opens or closes the image picker; with a tab, opens it on that tab. */
  onTogglePicker: (tab?: InsertTab) => void;
  /** The page builder's sections and components, for the selected page. */
  pageDock?: (onClose: () => void) => ReactNode;
}

export function BoardToolPanel({
  checklistBoard,
  onAddFrame,
  onAddNode,
  onAddShader,
  onAddSvg,
  onAddWritable,
  onInsertImage,
  onTogglePicker,
  pageDock,
}: BoardToolPanelProps) {
  // The Brand panel lives with its button: nothing else on the board needs to
  // know whether it is open.
  const [showBrand, setShowBrand] = useState(false);
  const [showPage, setShowPage] = useState(false);
  return (
    <>
      {showPage && pageDock ? pageDock(() => setShowPage(false)) : null}
      {showBrand ? (
        <BrandDock
          checklistBoard={checklistBoard}
          onAddIcon={(icon) =>
            onInsertImage(
              {
                altText: icon.altText,
                creditName: null,
                creditUrl: null,
                imageUrl: icon.url,
                thumbUrl: icon.url,
              },
              { height: ICON_PLACED_SIDE, width: ICON_PLACED_SIDE }
            )
          }
          onAddShader={onAddShader}
          onClose={() => setShowBrand(false)}
          onInsert={(img) =>
            onInsertImage({
              ...img,
              altText: null,
              creditName: null,
              creditUrl: null,
            })
          }
        />
      ) : null}
      <motion.div
        animate={{ opacity: 1, x: 0 }}
        className="board-panel board-panel--column board-tool-rail"
        initial={{ opacity: 0, x: -100 }}
        transition={{ duration: 0.5 }}
      >
        <Tooltip content="Add Note" side="right">
          <Button
            onClick={() => onAddWritable("note")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={NotebookIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Add Text" side="right">
          <Button
            onClick={() => onAddWritable("text")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={TextIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Add Image" side="right">
          <Button
            onClick={() => onTogglePicker()}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={Image01Icon} size={14} />
          </Button>
        </Tooltip>
        <NewSvgButton onCreate={onAddSvg} />
        <Tooltip content="Collections" side="right">
          <Button
            onClick={() => onTogglePicker("collections")}
            size="icon"
            stacked
            title="Pictures saved in your collections"
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={FolderLibraryIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Brands" side="right">
          <Button
            aria-pressed={showBrand}
            onClick={() => setShowBrand((v) => !v)}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={PaintBoardIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Studio" side="right">
          <Button
            onClick={() => openStudio("gradient")}
            size="icon"
            stacked
            title="Gradients, patterns, palettes, type scales and more"
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={ColorsIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Generate" side="right">
          <Button
            onClick={() => onAddNode("generate")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={SparklesIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Video" side="right">
          <Button
            onClick={() => onAddNode("video")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={VideoReplayIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Clip" side="right">
          {/* Beside Video, which it feeds: a clip of your own to rework or extend.
          It arrives empty and takes its file on the node. */}
          <Button
            onClick={() => onAddNode("clip")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={Film01Icon} size={14} />
          </Button>
        </Tooltip>
        {/* A real browser: sign in, click through a site, screenshot the
          page, then mark it up for a review. */}
        <Tooltip content="Browser" side="right">
          <Button
            onClick={() => onAddNode("browser")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={BrowserIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Search" side="right">
          <Button
            onClick={() => onAddNode("describe")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={SearchVisualIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Combine" side="right">
          <Button
            onClick={() => onAddNode("join")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={LinkSquare01Icon} size={14} />
          </Button>
        </Tooltip>
        {/* Beside Combine: both gather what is wired in, and a Bundle is the
          one that keeps pictures, words and clips apart on their own ports. */}
        <Tooltip content="Bundle" side="right">
          <Button
            onClick={() => onAddNode("bundle")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={PackageIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Iterate" side="right">
          <Button
            onClick={() => onAddNode("iterate")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={RepeatIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Icon" side="right">
          <Button
            onClick={() => onAddNode("icon")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={MagicWand01Icon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Palette" side="right">
          <Button
            onClick={() => onAddNode("palette")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={PaintBoardIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Text" side="right">
          <Button
            onClick={() => onAddNode("prompt")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={TextIcon} size={14} />
          </Button>
        </Tooltip>
        {/* Next to Palette rather than at the end: a brand kit is the same kind of
          thing one rung up — a palette states colors, a brand states colors,
          voice, type and a look together. */}
        <Tooltip content="Brand" side="right">
          <Button
            onClick={() => onAddNode("brand")}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={PaintBucketIcon} size={14} />
          </Button>
        </Tooltip>
        <Tooltip content="Frame" side="right">
          <Button
            onClick={onAddFrame}
            size="icon"
            stacked
            type="button"
            variant="noborder"
          >
            <HugeiconsIcon aria-hidden icon={FrameIcon} size={14} />
          </Button>
        </Tooltip>
        {pageDock ? (
          <Tooltip content="Sections and components" side="right">
            <Button
              aria-label="Sections and components"
              aria-pressed={showPage}
              onClick={() => setShowPage((v) => !v)}
              size="icon"
              stacked
              title="Add sections and components to the selected page"
              type="button"
              variant="noborder"
            >
              <HugeiconsIcon aria-hidden icon={WebDesign01Icon} size={14} />
            </Button>
          </Tooltip>
        ) : null}
      </motion.div>
    </>
  );
}
