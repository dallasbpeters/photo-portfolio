import {
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { holdLayers } from "../../../../config/frameMembership.js";
import { containedBy } from "../../../../config/graph.js";
import { siteComponentsOf } from "../../../../config/pageComponents.js";
import {
  type PageDesign,
  pageDesignOf,
} from "../../../../config/pageDesign.js";
import { CreativeEditor } from "../../../boards/creative/CreativeEditor";
import { frameSvg } from "../../../boards/creative/exportSvg";
import { markDesigned } from "../../../boards/geometry/frameLock";
import { newItemId } from "../../../boards/io/newItemId";
import { pickImages } from "../../../boards/itemImages";
import { selectedIndex } from "../../../boards/itemOutput";
import {
  componentFrame,
  syncBoardComponents,
} from "../../../boards/pages/siteComponentBoard";
import { SiteComponentsContext } from "../../../boards/pages/siteComponents";
import {
  type ShaderConfig,
  withImage,
} from "../../../boards/shaders/shaderConfig";
import {
  placeStudioPicture,
  studioPictureEditing,
} from "../../../boards/studio/boardStudioPicture";
import {
  compositionOnBoard,
  type StudioComposition,
} from "../../../boards/studio/composition";
import {
  BoardImagesContext,
  BoardRecipesContext,
  boardImages,
  boardRecipes,
} from "../../../boards/studio/imageShelf";
import { mockupPictureOf } from "../../../boards/studio/mockup/mockupSource";
import { useMockupFramePicture } from "../../../boards/studio/mockup/useMockupFramePicture";
import { replaceFrameLayers } from "../../../boards/studio/replaceFrame";
import { StudioPanel } from "../../../boards/studio/StudioPanel";
import {
  onOpenStudio,
  onOpenStudioOnFrame,
} from "../../../boards/studio/studioEvents";
import { recipeOf } from "../../../boards/studio/types";
import { portfolioService } from "../../../services/portfolioService";
import type { BoardItem, BoardWire } from "../../../types";
import { BLANK_ITEM } from "./placement";
import { useAdFrames } from "./useAdFrames";

/** Between a designed frame and the page frame started beside it. */
const PAGE_GAP = 120;

/** The board item whose picture is at this address, if one is. */
const itemShowing = (
  items: BoardItem[],
  url: string | null
): BoardItem | undefined =>
  url
    ? items.find(
        (item) =>
          item.imageUrl === url ||
          item.thumbUrl === url ||
          item.config?.renderUrl === url ||
          pickImages(item.result).some((picked) => picked.url === url)
      )
    : undefined;

const BoardPageInsert = lazy(() =>
  import("../../../boards/pages/BoardPageInsert").then((m) => ({
    default: m.BoardPageInsert,
  }))
);

const PageCanvasEditor = lazy(() =>
  import("../../../boards/pages/PageCanvasEditor").then((m) => ({
    default: m.PageCanvasEditor,
  }))
);

/**
 * Everything a frame can be turned into on the editor's side: ad sizes
 * (useAdFrames) and the full-screen creative editor. One hook so the board
 * editor wires frames up in one place. It also hosts the Studio panel, which
 * places what it makes the same way a dropped file is placed.
 */
/**
 * The picture the Studio is given. A frame is always drawn as it is now: its
 * stored render (renderUrl) is only refreshed when the frame is wired into a
 * node, so it can be from an old version of the frame, or a design since
 * replaced, and is never shown. The picture drawn when the Studio opened is
 * used only while that same item is selected.
 */
const studioSourceFor = (
  selected: BoardItem | null | undefined,
  framePicture: string | null,
  opened: { id: string; url: string | null } | null,
  selectedImage: string | null
): string | null => {
  if (selected?.kind === "frame") {
    return framePicture;
  }
  const own = opened && opened.id === selected?.id ? opened.url : null;
  return own ?? selectedImage;
};

/** A frame used in the page builder: it reopens there, not in the designer. */
export const opensPageBuilder = (frame: BoardItem) =>
  frame.config?.pageBuilder === true || pageDesignOf(frame.config) !== null;

/** The selected item, when it is a page frame. */
const pageFrameOf = (item: BoardItem | null | undefined) =>
  item?.kind === "frame" && opensPageBuilder(item) ? item : null;

export const useFrameDesign = (
  items: BoardItem[],
  change: (next: BoardItem[]) => void,
  dropFiles: (
    files: File[],
    point: { x: number; y: number },
    options?: { keepSvg?: boolean }
  ) => unknown,
  /** A free spot near the middle of the screen (useDropPoint). */
  dropPoint?: (
    list: BoardItem[],
    width: number,
    height: number
  ) => { x: number; y: number },
  selectedItem?: BoardItem | null,
  /** Places a Studio shader stack live, wired to a board item when given. */
  addShader?: (stack: ShaderConfig, fromItemId: string | null) => void,
  /** The board's wires: a shader in a frame is drawn from what feeds it. */
  wires: BoardWire[] = []
) => {
  const { duplicateFrame, fitFrame, resetScale } = useAdFrames(items, change);
  const [designing, setDesigning] = useState<string | null>(null);
  const [pageMode, setPageMode] = useState(false);
  // The Studio, opened from the insert palette by event (studioEvents.ts).
  const [studio, setStudio] = useState<string | null>(null);
  // A frame a layout made, reopened in the Studio to change and rebuild.
  const [studioFrame, setStudioFrame] = useState<string | null>(null);
  // The picture of the item the Studio was opened on (the mockup button),
  // in place of the selection's.
  // The picture drawn for the item the Studio was opened on, and which item:
  // once another is selected it is that one's picture that is wanted.
  const [studioPicture, setStudioPicture] = useState<{
    id: string;
    url: string | null;
  } | null>(null);
  // A Studio picture on the board, reopened in the Studio to change it.
  const [studioItem, setStudioItem] = useState<string | null>(null);
  const live = useRef(items);
  live.current = items;
  const liveWires = useRef(wires);
  liveWires.current = wires;
  const addComposition = (
    composition: StudioComposition,
    openFrame = false
  ) => {
    const { current } = live;
    const point = dropPoint?.(
      current,
      composition.width,
      composition.height
    ) ?? { x: 0, y: 0 };
    const group = compositionOnBoard(composition, point, current);
    const next = [...current, ...group];
    live.current = next;
    change(next);
    const frameId = group[0]?.id;
    if (frameId) {
      composition.onPlaced?.(frameId);
    }
    if (openFrame) {
      setDesigning(frameId ?? null);
    }
  };
  useEffect(
    () =>
      onOpenStudio((toolId, itemId) => {
        setStudioFrame(null);
        setStudioPicture(null);
        setStudioItem(null);
        setStudio(toolId);
        const item = itemId
          ? live.current.find((each) => each.id === itemId)
          : undefined;
        // Its own tool, on a picture the Studio made: reopened to change it.
        if (item && recipeOf(item.config)?.tool === toolId) {
          setStudioItem(item.id);
          return;
        }
        // A frame is drawn fresh by useMockupFramePicture while it is selected.
        if (item && item.kind !== "frame") {
          mockupPictureOf(item, live.current, liveWires.current)
            .then(({ url }) => setStudioPicture({ id: item.id, url }))
            .catch((e) =>
              toast.error(
                e instanceof Error ? e.message : "Couldn't draw that frame"
              )
            );
        }
      }),
    []
  );
  useEffect(
    () =>
      onOpenStudioOnFrame((frameId) => {
        const recipe = recipeOf(
          live.current.find((item) => item.id === frameId)?.config
        );
        if (recipe) {
          setStudioFrame(frameId);
          setStudio(recipe.tool);
        }
      }),
    []
  );
  const frameRecipe = studioFrame
    ? recipeOf(items.find((item) => item.id === studioFrame)?.config)
    : null;
  const frameEditing =
    studioFrame && frameRecipe
      ? {
          frame: {
            onReplace: (composition: StudioComposition) => {
              const next = replaceFrameLayers(
                live.current,
                studioFrame,
                composition
              );
              live.current = next;
              change(next);
            },
          },
          onReplace: () => undefined,
          recipe: frameRecipe,
        }
      : undefined;
  const itemEditing = studioPictureEditing(
    studioItem ? items.find((item) => item.id === studioItem) : undefined,
    live,
    change
  );
  const editingFrame = items.find((item) => item.id === designing);
  /*
   * The page builder, from the frame editor. An empty frame becomes the page;
   * one with a design gets a new frame beside it, at its size, for the page —
   * a page frame opens only in the page builder, and turning a designed frame
   * into one would leave its layers where nothing could edit them.
   */
  const openPageBuilder = (frameId: string) => {
    const frame = live.current.find((item) => item.id === frameId);
    if (!frame || containedBy(frame, live.current).length === 0) {
      // Remembered on the frame, so a double-click reopens the page builder
      // even before anything is drawn on the page.
      if (frame && !opensPageBuilder(frame)) {
        const next = live.current.map((item) =>
          item.id === frameId
            ? {
                ...item,
                config: { ...item.config, designed: true, pageBuilder: true },
              }
            : item
        );
        live.current = next;
        change(next);
      }
      setPageMode(true);
      return;
    }
    const page: BoardItem = {
      ...BLANK_ITEM,
      body: `${frame.body || "Frame"} page`,
      config: { designed: true, pageBuilder: true },
      height: frame.height,
      id: newItemId(),
      kind: "frame",
      width: frame.width,
      x: frame.x + frame.width + PAGE_GAP,
      y: frame.y,
      z: 0,
    };
    const next = [...live.current, page];
    live.current = next;
    change(next);
    setDesigning(page.id);
    setPageMode(true);
  };
  /** A page frame's new design, on the board, with its height to match. */
  const writePage = (frameId: string, pageDesign: PageDesign) => {
    const edited = live.current.map((item) =>
      item.id === frameId
        ? {
            ...item,
            config: { ...item.config, designed: true, pageDesign },
            height: (item.width * pageDesign.height) / pageDesign.width,
          }
        : item
    );
    // A component's instances on other frames follow its changes.
    const next = pageDesign.component
      ? syncBoardComponents(edited, frameId)
      : edited;
    live.current = next;
    change(next);
  };
  /** The board's site components, as a page placing one sees them. */
  const siteValue = (frame: BoardItem) => ({
    components: siteComponentsOf(items),
    create: (pageDesign: PageDesign) => {
      const made = componentFrame(live.current, frame, pageDesign, BLANK_ITEM);
      const next = [...live.current, made];
      live.current = next;
      change(next);
      return made.id;
    },
    open: (id: string) => {
      setDesigning(id);
      setPageMode(true);
    },
  });
  const pageFrame = pageFrameOf(selectedItem);
  /** Sections and components, added to the selected page from the board. */
  const pageDock = (onClose: () => void) => (
    <SiteComponentsContext.Provider
      value={pageFrame ? siteValue(pageFrame) : null}
    >
      <Suspense fallback={null}>
        <BoardPageInsert
          frame={pageFrame}
          onChange={writePage}
          onClose={onClose}
        />
      </Suspense>
    </SiteComponentsContext.Provider>
  );
  let designer: ReactNode = null;
  if (editingFrame && (pageMode || opensPageBuilder(editingFrame))) {
    designer = (
      <SiteComponentsContext.Provider value={siteValue(editingFrame)}>
        <PageCanvasEditor
          frame={editingFrame}
          key={editingFrame.id}
          onChange={(pageDesign) => writePage(editingFrame.id, pageDesign)}
          onClose={() => {
            setDesigning(null);
            setPageMode(false);
          }}
        />
      </SiteComponentsContext.Provider>
    );
  } else if (designing) {
    designer = (
      <CreativeEditor
        frameId={designing}
        items={items}
        key={designing}
        onAddComposition={(composition) => addComposition(composition, true)}
        // Any change made here makes it a designed frame: one object on the
        // canvas from then on (frameLock.ts). Its layers stay in it wherever
        // they are moved (frameMembership.ts).
        onChange={(next) =>
          change(holdLayers(items, markDesigned(next, designing), designing))
        }
        onClose={() => setDesigning(null)}
        onDesignPage={() => openPageBuilder(designing)}
        onDropFiles={(files, point) => void dropFiles(files, point)}
      />
    );
  }
  // Every Studio image picker, here or in the frame editor, offers these.
  const pictures = useMemo(() => boardImages(items), [items]);
  const recipes = useMemo(() => boardRecipes(items), [items]);
  const framePicture = useMockupFramePicture(
    studio,
    selectedItem,
    live,
    liveWires
  );
  const selectedImage = selectedItem
    ? (selectedItem.imageUrl ??
      pickImages(selectedItem.result)[selectedIndex(selectedItem.config ?? {})]
        ?.url ??
      (typeof selectedItem.config?.renderUrl === "string"
        ? selectedItem.config.renderUrl
        : null))
    : null;
  const mockupSource = studioSourceFor(
    selectedItem,
    framePicture,
    studioPicture,
    selectedImage
  );
  const studioPanel = studio ? (
    <StudioPanel
      editing={frameEditing ?? itemEditing}
      initialTool={studio}
      // A fresh panel per frame or picture reopened, so its settings load.
      key={studioFrame ?? studioItem ?? "studio"}
      onAdd={(file, recipe) => {
        // Where a dropped file goes: a free spot near the middle of the view.
        const point = dropPoint?.(items, 480, 480) ?? { x: 0, y: 0 };
        if (recipe) {
          // Kept with how it was made, so it can be opened again to change.
          return placeStudioPicture(file, recipe, point, live, change);
        }
        // The Studio made it SVG on purpose: no "keep it vector?" question.
        void dropFiles(
          [file],
          { x: point.x + 240, y: point.y + 240 },
          { keepSvg: true }
        );
      }}
      onAddComposition={addComposition}
      onAddMany={(files) => {
        const point = dropPoint?.(items, 480, 480) ?? { x: 0, y: 0 };
        void dropFiles(files, { x: point.x + 240, y: point.y + 240 });
      }}
      onAddShader={
        addShader
          ? (stack, input) => {
              const from =
                input && input === selectedImage
                  ? selectedItem
                  : itemShowing(items, input);
              // A picture from a collection isn't on the board: the shader
              // carries its link itself, rather than a copy being placed.
              addShader(
                from || !input
                  ? stack
                  : {
                      ...stack,
                      layers: withImage(
                        stack.layers,
                        input,
                        stack.imageFit ?? "cover"
                      ),
                    },
                from?.id ?? null
              );
            }
          : undefined
      }
      onClose={() => {
        setStudio(null);
        setStudioFrame(null);
        setStudioPicture(null);
        setStudioItem(null);
      }}
      selectedImage={mockupSource}
    />
  ) : null;
  return {
    designer:
      designer || studioPanel ? (
        <BoardImagesContext.Provider value={pictures}>
          <BoardRecipesContext.Provider value={recipes}>
            <Suspense fallback={null}>{designer}</Suspense>
            {studioPanel}
          </BoardRecipesContext.Provider>
        </BoardImagesContext.Provider>
      ) : null,
    designFrame: (id: string) => {
      setPageMode(false);
      setDesigning(id);
    },
    duplicateFrame,
    fitFrame,
    /** A frame as one uploaded picture, from the board as it is now. */
    // A frame made the brand's logo is saved as a vector SVG, so it opens
    // in the SVG editor and stays sharp at any size (exportSvg.ts).
    frameImage: async (frameId: string) => {
      const frame = live.current.find((item) => item.id === frameId);
      if (!frame) {
        throw new Error("That frame is gone.");
      }
      const svg = await frameSvg(frame, live.current);
      const name = `${(frame.body ?? "logo").trim() || "logo"}.svg`;
      const { url } = await portfolioService.uploadImageFile(
        new File([svg], name, { type: "image/svg+xml" }),
        undefined,
        "brand-kits/logos"
      );
      return { height: frame.height, url, width: frame.width };
    },
    pageDock,
    /** Every picture on the board, for the pickers that offer them. */
    pictures,
    resetScale,
  };
};
