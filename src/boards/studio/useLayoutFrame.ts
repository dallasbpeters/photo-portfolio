import { toast } from "sonner";
import { portfolioService } from "../../services/portfolioService";
import type { StudioComposition } from "./composition";
import type { BrandCopy } from "./layouts/brandCopy";
import { layoutFrame } from "./layouts/layoutFrame";
import { layoutFontsReady } from "./layouts/layoutTool";
import type { ImageTool, RenderContext, StudioValues } from "./types";

const HOSTED = /^https:\/\//;

const upload = async (file: File): Promise<string> =>
  (await portfolioService.uploadImageFile(file, undefined, "boards/studio"))
    .url;

/** The chosen picture at an address that lasts: its own, else uploaded. */
const lastingPicture = async (
  hosted: string | null,
  local: string | null
): Promise<string | null> => {
  if (hosted && HOSTED.test(hosted)) {
    return hosted;
  }
  if (!local) {
    return null;
  }
  const blob = await (await fetch(local)).blob();
  return upload(
    new File([blob], "layout-picture", { type: blob.type || "image/png" })
  );
};

/**
 * Puts a layout on the board as a designed frame of its own layers
 * (layoutFrame.ts), rather than as one flat picture.
 */
export const useLayoutFrame = ({
  brand,
  brandSource,
  ctx,
  editing,
  imageUrl,
  onAddComposition,
  onGuide,
  source,
  tool,
  values,
}: {
  brand: BrandCopy | null;
  /** The brand's picture the tool started with, when none was chosen. */
  brandSource: string | null;
  ctx: RenderContext;
  /** Changing a placed picture: that stays a picture. */
  editing: boolean;
  imageUrl: string | null;
  onAddComposition?: (composition: StudioComposition) => void;
  /** Puts a placed frame on the brand guide; null without a brand or board. */
  onGuide?: ((frameId: string) => void) | null;
  source: string | null;
  tool: ImageTool;
  values: StudioValues;
}): {
  addFrame: (() => Promise<void>) | null;
  /** Add as frame, then put the frame on the brand guide: guideline layouts. */
  addToGuide: (() => Promise<void>) | null;
  /** The picture button's class: it steps back when a frame is the main way out. */
  mainClass: string;
} => {
  if (!(onAddComposition && tool.group === "Layouts" && !editing)) {
    return {
      addFrame: null,
      addToGuide: null,
      mainClass: "studio__button studio__button--primary",
    };
  }
  const picture = {
    hosted: imageUrl ? source : brandSource,
    local: imageUrl,
  };
  const addFrame = async (onPlaced?: (frameId: string) => void) => {
    try {
      await layoutFontsReady(values, brand);
      const layout = tool.params.find((p) => p.key === "layout");
      const label =
        layout?.type === "select"
          ? layout.options.find((o) => o.value === values.layout)?.label
          : undefined;
      const composition = await layoutFrame({
        ctx,
        pictureUrl: await lastingPicture(picture.hosted, picture.local),
        title: `${label ?? tool.name} ${ctx.width}×${ctx.height}`,
        tool,
        upload,
        values,
      });
      onAddComposition({ ...composition, onPlaced });
      toast.success(
        onPlaced
          ? "Added as a frame and to the brand guide"
          : "Added as a frame: double-click it to edit its layers"
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the frame");
    }
  };
  return {
    addFrame: () => addFrame(),
    addToGuide:
      onGuide && tool.id === "guide-layouts" ? () => addFrame(onGuide) : null,
    mainClass: "studio__button",
  };
};
