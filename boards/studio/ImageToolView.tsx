import type { IconSvgElement } from "@hugeicons/react";
import Add01Icon from "@hugeicons-pro/core-stroke-sharp/Add01Icon";
import BookOpen01Icon from "@hugeicons-pro/core-stroke-sharp/BookOpen01Icon";
import CssFile01Icon from "@hugeicons-pro/core-stroke-sharp/CssFile01Icon";
import Image01Icon from "@hugeicons-pro/core-stroke-sharp/Image01Icon";
import LayoutTemplateIcon from "@hugeicons-pro/core-stroke-sharp/LayoutTemplateIcon";
import PaintBucketIcon from "@hugeicons-pro/core-stroke-sharp/PaintBucketIcon";
import Png01Icon from "@hugeicons-pro/core-stroke-sharp/Png01Icon";
import RefreshIcon from "@hugeicons-pro/core-stroke-sharp/RefreshIcon";
import ShuffleIcon from "@hugeicons-pro/core-stroke-sharp/ShuffleIcon";
import Svg01Icon from "@hugeicons-pro/core-stroke-sharp/Svg01Icon";
import Tick02Icon from "@hugeicons-pro/core-stroke-sharp/Tick02Icon";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAddGuidePage } from "../brand/FrameGuidePage";
import { ActionButton } from "./ActionButton";
import { paletteFor } from "./chosenColors";
import type { StudioComposition } from "./composition";
import { LookTiles } from "./LookTiles";
import { useBrandCopy } from "./layouts/brandCopy";
import { photoUrlsOf } from "./layouts/layoutFrame";
import { renderPicked } from "./layouts/renderPicked";
import { MeshHandles } from "./MeshPoints";
import { fileForMade } from "./madeFile";
import { PresetBar } from "./PresetBar";
import { saveBlob, svgToPngBlob } from "./render";
import { newSeed } from "./rng";
import { StudioControls } from "./StudioControls";
import type { StudioFrame } from "./StudioPanel";
import { StudioPreview } from "./StudioPreview";
import { StudioSizeField } from "./StudioSizeField";
import { StudioToolSaves } from "./StudioToolSaves";
import { setValue } from "./setValue";
import { recipeFor, sizeIndexFor, sizesWith } from "./studioRecipe";
import { usePaintTiles } from "./TilePaint";
import { defaultsOf } from "./tools";
import type { ImageTool, StudioRecipe, StudioValues } from "./types";
import { useBrandLogo, useBrandPicture } from "./useBrandPicture";
import { useLayoutFrame } from "./useLayoutFrame";
import { usePhotos } from "./usePhotos";
import { WriteForBrand } from "./WriteForBrand";

/**
 * One image generator: live preview, size, its settings, and the ways out
 * (the board, PNG, SVG, CSS). Settings are kept per tool by the panel, so
 * switching tools and back keeps what was set.
 */

export const SIZES = [
  { h: 1080, label: "Square 1080", w: 1080 },
  { h: 1350, label: "Portrait 1080×1350", w: 1080 },
  { h: 1920, label: "Story 1080×1920", w: 1080 },
  { h: 1500, label: "Pinterest pin 1000×1500", w: 1000 },
  { h: 1080, label: "Wide 1920×1080", w: 1920 },
  // Print, at 300 dpi: for the brand sheets (Brand Layouts).
  { h: 600, label: "Business card 3.5×2 in", w: 1050 },
  { h: 3300, label: "Letter 8.5×11 in", w: 2550 },
  { h: 3508, label: "A4 210×297 mm", w: 2480 },
  { h: 2048, label: "Large square 2048", w: 2048 },
  // The profile and page banners (config/socialSizes.ts has the rest).
  { h: 396, label: "LinkedIn profile banner 1584×396", w: 1584 },
  { h: 256, label: "LinkedIn company cover 1512×256", w: 1512 },
  { h: 500, label: "X header 1500×500", w: 1500 },
  { h: 315, label: "Facebook cover 851×315", w: 851 },
  { h: 1440, label: "YouTube banner 2560×1440", w: 2560 },
] as const;

const loadImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("That picture couldn't be read"));
    img.src = url;
  });

/**
 * What the Studio is working on in place of adding a picture: a placed
 * Studio picture being changed, or a shape being filled (fill), which may
 * not have a recipe yet and takes a picture from any tool.
 */
export interface StudioEditing {
  /** A shape's fill: every tool fills it, and there's no background button. */
  fill?: boolean;
  /**
   * A frame made from a layout, reopened: "Update the frame" rebuilds its
   * layers in place from these settings.
   */
  frame?: { onReplace: (composition: StudioComposition) => void };
  onReplace: (file: File, recipe: StudioRecipe) => void;
  recipe: StudioRecipe | null;
  /** Offered first among the sizes: the shape's own, in the frame's pixels. */
  size?: { h: number; w: number };
}

/** The sizes on offer: the shape's own and the frame's first, when there. */
const offeredSizes = (
  editing: StudioEditing | undefined,
  frame: StudioFrame | undefined,
  target: StudioTarget | undefined
) => {
  const own = (label: string, at?: { h: number; w: number } | null) =>
    at ? [{ h: at.h, label: `${label} ${at.w}×${at.h}`, w: at.w }] : [];
  return [
    ...own("This shape", editing?.size),
    ...own("This frame", frame?.size),
    ...(target?.sizes ?? []),
    ...SIZES,
  ];
};

/** Whether the picture is in use (Systems Flow can work from text). */
const usesImage = (tool: ImageTool, values: StudioValues) =>
  tool.params.some((p) => p.type === "image" && (!p.when || p.when(values)));

/** Taking the picture from the frame, when the frame can give one. */
const fromFrameOf = (frame: StudioFrame | undefined) => {
  if (!frame?.snapshot) {
    return;
  }
  return {
    label: frame.selectionCount
      ? `Selection (${frame.selectionCount})`
      : "Whole frame",
    take: frame.snapshot,
    takeInPlace: frame.snapshotInPlace,
  };
};

/** Where a made picture goes, and saying so. */
const placeMade = async (
  file: File,
  recipe: StudioRecipe,
  {
    asBackground,
    editing,
    frame,
    inPlace,
    onAdd,
    size,
    toolName,
    where,
  }: {
    asBackground: boolean;
    editing: StudioEditing | undefined;
    frame: StudioFrame | undefined;
    inPlace: boolean;
    onAdd: (file: File, recipe: StudioRecipe) => Promise<void> | void;
    size: { h: number; w: number };
    toolName: string;
    where: string;
  }
) => {
  if (editing && !asBackground) {
    editing.onReplace(file, recipe);
    toast.success(
      editing.fill ? `${toolName} fills the shape` : `${toolName} updated`
    );
    return;
  }
  if (asBackground && frame) {
    await frame.onBackground(file, recipe);
    toast.success(`${toolName} set as the frame's background`);
    return;
  }
  // Made at the frame's size (or from the selection in place): it goes
  // over the whole frame, exactly, rather than fitted inside it.
  const frameSized = frame?.size?.w === size.w && frame?.size?.h === size.h;
  if ((inPlace || frameSized) && frame?.onOver) {
    await frame.onOver(file, recipe);
    toast.success(`${toolName} placed over the whole frame`);
    return;
  }
  await onAdd(file, recipe);
  toast.success(`${toolName} added to the ${where}`);
};

/** What the main button does: its icon and its name. */
const primaryAction = (
  editing: StudioEditing | undefined,
  where: string,
  label = `Add to ${where}`
): { icon: IconSvgElement; label: string } => {
  if (editing?.fill) {
    return { icon: PaintBucketIcon, label: "Fill the shape" };
  }
  return editing
    ? { icon: RefreshIcon, label: "Update the layer" }
    : { icon: Add01Icon, label };
};

/**
 * Where a made picture goes, when not the board or a frame: the image
 * picker's "image" (StudioImagePick), with the main button's own words.
 */
export interface StudioTarget {
  label: string;
  /** A page of its own, with room for the main buttons' names. */
  named?: boolean;
  /** The place's own sizes, offered first: the Covers page's. */
  sizes?: readonly { h: number; label: string; w: number }[];
  where: string;
}

const whereOf = (target: StudioTarget | undefined, frame: unknown) =>
  target?.where ?? (frame ? "frame" : "board");

type LayoutFrame = ReturnType<typeof useLayoutFrame>;

/** A layout tool's ways onto the board: as a frame, and onto the guide. */
function LayoutButtons({
  addFrame,
  addToGuide,
  updating,
}: {
  addFrame: LayoutFrame["addFrame"];
  addToGuide: LayoutFrame["addToGuide"];
  updating: boolean;
}) {
  return (
    <>
      {addFrame ? (
        <ActionButton
          className="studio__button studio__button--primary"
          icon={LayoutTemplateIcon}
          label={updating ? "Update the frame" : "Add as frame"}
          onClick={() => void addFrame()}
          tip="a frame of editable layers: words, shapes, the picture"
        />
      ) : null}
      {addToGuide ? (
        <ActionButton
          icon={BookOpen01Icon}
          label="Add to brand guide"
          onClick={() => void addToGuide()}
          tip="adds it as a frame and shows that frame on the brand guide page, live"
        />
      ) : null}
    </>
  );
}

/** Copies the tool's CSS, and says so for a moment. */
function CssButton({ css }: { css: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <ActionButton
      icon={copied ? Tick02Icon : CssFile01Icon}
      label={copied ? "CSS copied" : "Copy CSS"}
      onClick={() => {
        void navigator.clipboard?.writeText(css);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
    />
  );
}

export function ImageToolView({
  editing,
  frame,
  onAdd,
  onAddComposition,
  onResize,
  onResizeReset,
  onValues: onValuesIn,
  palette,
  selectedImage,
  target,
  tool,
  values: stored,
}: {
  /** A placed picture being changed: its settings, and where the result goes. */
  editing?: StudioEditing;
  /** Working for a frame in the editor: its size first, and a background button. */
  frame?: StudioFrame;
  onAdd: (file: File, recipe: StudioRecipe) => Promise<void> | void;
  /** Where the picture goes, when not the board or a frame. */
  target?: StudioTarget;
  /** Layout tools: put the layout on the board as a designed frame. */
  onAddComposition?: (composition: StudioComposition) => void;
  onResize?: (e: React.PointerEvent<HTMLElement>) => void;
  onResizeReset?: () => void;
  onValues: (values: StudioValues) => void;
  palette: string[];
  selectedImage?: string | null;
  tool: ImageTool;
  values: StudioValues | undefined;
}) {
  const values = stored ?? defaultsOf(tool.params);
  const brand = useBrandCopy();
  // A tool may carry some settings across a change (a layout's words).
  const onValues = (next: StudioValues) =>
    onValuesIn(tool.adjust ? tool.adjust(values, next, brand) : next);
  const offered = offeredSizes(editing, frame, target);
  const recipeNow = editing?.recipe ?? undefined;
  const sizes = sizesWith(offered, recipeNow);
  const [sizeIndex, setSizeIndex] = useState(() =>
    sizeIndexFor(sizes, recipeNow)
  );
  // A typed size (Custom) wins over the one picked from the list.
  const [custom, setCustom] = useState<{ h: number; w: number } | null>(null);
  const size = custom ?? sizes[sizeIndex] ?? SIZES[0];
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  // Where the picture came from, so the placed layer can be edited later.
  const [source, setSource] = useState<string | null>(
    editing?.recipe?.image ?? null
  );
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  // Picked as the selection in place: it goes back over the frame exactly.
  const [inPlace, setInPlace] = useState(false);

  // Editing: the picture it was made from, fetched to a local copy so its
  // pixels can be read (ImagePick does the same).
  const startImage = editing?.recipe?.image;
  useEffect(() => {
    if (!startImage) {
      return;
    }
    let alive = true;
    fetch(startImage, { mode: "cors" })
      .then((res) => res.blob())
      .then((blob) => alive && setImageUrl(URL.createObjectURL(blob)))
      .catch(() => toast.error("The picture it was made from couldn't load"));
    return () => {
      alive = false;
    };
  }, [startImage]);

  useEffect(() => {
    if (!imageUrl) {
      setImage(null);
      return;
    }
    let alive = true;
    loadImage(imageUrl)
      .then((img) => alive && setImage(img))
      .catch((e: Error) => toast.error(e.message));
    return () => {
      alive = false;
    };
  }, [imageUrl]);

  const set = (key: string, value: boolean | number | string) =>
    onValues(setValue(tool.params, values, key, value));
  // A tool edited a part at a time shows that part, and writes to it.
  const shown = tool.edit ? tool.edit.view(values) : values;
  const setShown = (key: string, value: boolean | number | string) =>
    tool.edit ? onValues(tool.edit.write(values, key, value)) : set(key, value);
  const paint = usePaintTiles({
    keyName: image
      ? (tool.params.find((p) => p.type === "tiles")?.key ?? null)
      : null,
    onChange: set,
    size,
    values,
  });

  // With no picture chosen, a tool may start from the brand's own.
  const fromBrand = useBrandPicture(
    imageUrl ? null : (tool.brandImage?.(values, brand) ?? null)
  );
  const shownImage = image ?? fromBrand.image;
  const logo = useBrandLogo(tool, values, brand);
  const photos = usePhotos(photoUrlsOf(values));
  // A tool with its own color pickers draws with those, not the brand's set.
  const paletteKey = paletteFor(tool.params, values, palette).join();
  const ctx = useMemo(
    () => ({
      brand,
      height: size.h,
      image: shownImage,
      images: photos,
      logo: logo.image,
      logoUrl: logo.source,
      palette: paletteKey.split(","),
      renderTool: (
        id: string,
        picked: StudioValues,
        at: { h: number; w: number }
      ) =>
        renderPicked(id, picked, at, {
          brand,
          brandPalette: palette,
          self: tool.id,
        }),
      width: size.w,
    }),
    [brand, size, shownImage, paletteKey, palette, photos, tool.id, logo]
  );
  const onGuide = useAddGuidePage();
  const { addFrame, addToGuide, mainClass } = useLayoutFrame({
    brand,
    brandSource: fromBrand.source,
    ctx,
    // A reopened frame is rebuilt, not a picture swapped: it keeps Add as frame.
    editing: Boolean(editing) && !editing?.frame,
    imageUrl,
    onAddComposition: editing?.frame?.onReplace ?? onAddComposition,
    onGuide,
    source,
    tool,
    updating: Boolean(editing?.frame),
    values,
  });
  // Built when it's wanted (the board, a download), not on every change:
  // the preview draws itself (StudioPreview).
  const svgNow = () => tool.render(values, ctx);
  const sources = useMemo(
    () => tool.sources?.(values, ctx) ?? [],
    [tool, values, ctx]
  );
  const css = tool.css?.(values, ctx) ?? null;
  const fileName = `${tool.id}-${size.w}x${size.h}`;

  const shuffle = () => {
    if (tool.params.some((p) => p.type === "seed")) {
      set("seed", newSeed());
    }
  };

  const where = whereOf(target, frame);

  const add = async (asBackground = false) => {
    try {
      const file = await fileForMade(tool, svgNow(), size, fileName);
      const recipe = await recipeFor(tool.id, values, size, {
        local: usesImage(tool, values) ? imageUrl : null,
        source: imageUrl ? source : (fromBrand.source ?? source),
      });
      await placeMade(file, recipe, {
        asBackground,
        editing,
        frame,
        inPlace,
        onAdd,
        size,
        toolName: tool.name,
        where,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add it");
    }
  };

  return (
    <>
      <div {...paint.previewProps}>
        <StudioPreview ctx={ctx} tool={tool} values={values} />
        {paint.overlay}
        <MeshHandles
          colors={ctx.palette}
          onChange={set}
          params={tool.params}
          size={size}
          values={values}
        />
        {onResize ? (
          <span
            aria-hidden
            className="studio__corner studio__corner--preview"
            onDoubleClick={onResizeReset}
            onPointerDown={onResize}
            title="Drag to resize the preview and panel · double-click to reset"
          />
        ) : null}
      </div>
      {paint.bar}
      <p className="studio__blurb">{tool.blurb}</p>
      <StudioSizeField
        custom={custom}
        index={sizeIndex}
        onCustom={setCustom}
        onIndex={setSizeIndex}
        sizes={sizes}
      />
      <PresetBar
        defaults={defaultsOf(tool.params)}
        looks={tool.looks?.filter((l) => !l.group)}
        onLoad={onValues}
        tool={tool.id}
        values={values}
      />
      <WriteForBrand
        onValues={onValues}
        size={size}
        tool={tool}
        values={values}
      />
      <LookTiles
        ctx={ctx}
        defaults={defaultsOf(tool.params)}
        onLoad={onValues}
        tool={tool}
        values={values}
      />
      <StudioControls
        brand={brand}
        fromFrame={fromFrameOf(frame)}
        image={imageUrl}
        onChange={setShown}
        onImage={(url, from, taken) => {
          setImageUrl(url);
          setSource(from ?? null);
          setInPlace(Boolean(taken));
          // In place: made at the frame's own size, so it lines up exactly.
          if (taken && frame?.size) {
            const at = sizes.findIndex(
              (o) => o.w === frame.size?.w && o.h === frame.size?.h
            );
            setCustom(null);
            setSizeIndex(Math.max(0, at));
          }
        }}
        palette={palette}
        params={tool.params}
        sections={tool.sections}
        selectedImage={selectedImage}
        sources={sources}
        values={shown}
      />
      <div className="studio__actions">
        <LayoutButtons
          addFrame={addFrame}
          addToGuide={addToGuide}
          updating={Boolean(editing?.frame)}
        />
        {editing?.frame ? null : (
          <ActionButton
            className={mainClass}
            {...primaryAction(editing, where, target?.label)}
            named={target?.named}
            onClick={() => void add()}
          />
        )}
        {frame && !editing?.fill ? (
          <ActionButton
            icon={Image01Icon}
            label="Set as background"
            onClick={() => void add(true)}
            tip="fills the frame, behind every layer"
          />
        ) : null}
        {tool.params.some((p) => p.type === "seed") ? (
          <ActionButton
            icon={ShuffleIcon}
            label="Shuffle"
            named={target?.named}
            onClick={shuffle}
          />
        ) : null}
        <ActionButton
          icon={Png01Icon}
          label="Download PNG"
          onClick={() =>
            void svgToPngBlob(svgNow(), size.w, size.h).then((b) =>
              saveBlob(b, `${fileName}.png`)
            )
          }
        />
        <ActionButton
          icon={Svg01Icon}
          label="Download SVG"
          onClick={() =>
            saveBlob(
              new Blob([svgNow()], { type: "image/svg+xml" }),
              `${fileName}.svg`
            )
          }
        />
        <StudioToolSaves ctx={ctx} toolId={tool.id} values={values} />
        {css ? <CssButton css={css} /> : null}
      </div>
    </>
  );
}
