import { ImageIcon, Layers } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { isKitModel } from "../../../../config/kitShaders.js";
import { useActiveBrand } from "../../brand/ActiveBrand";
import { KitShaderPreview, shaderConfigOf } from "../../brand/KitShaderPreview";
import { renderShaderStack } from "../../canvas/renderShaderStack";
import { ShaderControls } from "../../shaders/ShaderControls";
import { ShaderView } from "../../shaders/ShaderView";
import { isShaderConfig, type ShaderConfig } from "../../shaders/shaderConfig";
import { ImagePick } from "../ImagePick";
import type { StudioEditing } from "../ImageToolView";
import type { StudioFrame } from "../StudioPanel";
import type { StudioRecipe } from "../types";
import { PasteShader } from "./PasteShader";
import "./ShaderTool.css";

/**
 * Shaders in the Studio: anything in the frame run through the shader library.
 *
 * The input is a picture of what is selected in the frame editor (text,
 * shapes, pictures, a component, a stack), taken again each time it is
 * picked, or any picture the Studio can pick. The stack is built here with
 * the board's own shader controls, from nothing or from one of the brand's
 * saved shaders. On the board it lands as a live shader, wired to the board
 * picture it was made from; in a frame, as a picture that keeps its stack,
 * so "Edit in Studio" opens it as it was.
 */

export const SHADER_TOOL_ID = "shader";

// Cover, like a shader placed from a picture's menu (useBoardVectorTools):
// the picture fills the shader, which is what a shader on the board is for.
const EMPTY: ShaderConfig = { imageFit: "cover", layers: [] };
const FALLBACK = { h: 1200, w: 1200 };

/** The stack a Studio shader picture was made with. */
const stackOf = (recipe: StudioRecipe | null | undefined): ShaderConfig => {
  const raw = recipe?.values.stack;
  if (typeof raw !== "string") {
    return EMPTY;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return isShaderConfig(parsed) ? parsed : EMPTY;
  } catch {
    return EMPTY;
  }
};

/** A picture's pixel size, read once it loads. */
const useNaturalSize = (url: string | null) => {
  const [size, setSize] = useState<{ h: number; w: number } | null>(null);
  useEffect(() => {
    if (!url) {
      setSize(null);
      return;
    }
    const img = new Image();
    img.onload = () => setSize({ h: img.naturalHeight, w: img.naturalWidth });
    img.src = url;
  }, [url]);
  return size;
};

export function ShaderTool({
  editing,
  frame,
  onAdd,
  onAddLive,
  selectedImage,
}: {
  editing?: StudioEditing;
  frame?: StudioFrame;
  onAdd: (file: File, recipe?: StudioRecipe) => Promise<void> | void;
  /** On the board: the stack placed live, with the input's lasting address. */
  onAddLive?: (stack: ShaderConfig, input: string | null) => void;
  selectedImage?: string | null;
}) {
  const brand = useActiveBrand();
  // Stacks only: a 3D piece from the 3D SVG Studio has none to start from.
  const saved = (brand?.kit?.resolvedDoc.shaders ?? []).filter(
    (s) => !isKitModel(s)
  );
  const [config, setConfig] = useState<ShaderConfig>(() =>
    stackOf(editing?.recipe)
  );
  const [source, setSource] = useState<string | null>(selectedImage ?? null);
  // Where the input lives, when it lasts (a board picture): what a live
  // shader is wired to. Null for an upload or a drawing of the frame.
  const [lasting, setLasting] = useState<string | null>(selectedImage ?? null);
  const [inPlace, setInPlace] = useState(false);
  const [busy, setBusy] = useState(false);
  const natural = useNaturalSize(source);

  // Opened over a selection in the frame: that selection is the input.
  const snapshot = frame?.snapshot;
  const selected = (frame?.selectionCount ?? 0) > 0;
  useEffect(() => {
    if (!(snapshot && selected)) {
      return;
    }
    let live = true;
    snapshot()
      .then((blob) => {
        if (live) {
          setSource(URL.createObjectURL(blob));
          setLasting(null);
          setInPlace(false);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [snapshot, selected]);

  const size = (inPlace ? frame?.size : null) ?? natural ?? FALLBACK;
  const recipe = (): StudioRecipe => ({
    image: null,
    size,
    tool: SHADER_TOOL_ID,
    values: { stack: JSON.stringify(config) },
  });

  const render = async () => {
    const blob = await renderShaderStack(config, source, {
      height: size.h,
      width: size.w,
    });
    return new File([blob], "shader.png", { type: "image/png" });
  };

  const run = async (to: (file: File, made: StudioRecipe) => unknown) => {
    setBusy(true);
    try {
      await to(await render(), recipe());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't draw the shader");
    } finally {
      setBusy(false);
    }
  };

  const replacing = editing?.recipe?.tool === SHADER_TOOL_ID;
  const add = () => {
    if (replacing && editing) {
      return run(editing.onReplace);
    }
    if (inPlace && frame?.onOver) {
      return run(frame.onOver);
    }
    // On the board, and from a board picture or none: live, not a picture.
    if (onAddLive && !frame && (lasting || !source)) {
      onAddLive(config, lasting);
      return;
    }
    return run(onAdd);
  };

  const fromFrame = snapshot
    ? {
        label: selected
          ? `Selection (${frame?.selectionCount})`
          : "Whole frame",
        take: snapshot,
        takeInPlace: frame?.snapshotInPlace,
      }
    : undefined;

  let addLabel = busy ? "Drawing…" : "Add to the board";
  if (!busy && replacing) {
    addLabel = "Update the layer";
  } else if (!busy && frame) {
    addLabel = "Add to frame";
  }

  return (
    <div className="shader-tool">
      <p className="studio__blurb">
        Run anything through a shader. Select layers in the frame (text, shapes,
        pictures) and they are the input; or pick any picture.
      </p>
      <div
        className="studio__preview shader-tool__preview"
        style={{ aspectRatio: `${size.w} / ${size.h}` }}
      >
        <ShaderView config={config} imageUrl={source} />
      </div>

      <ImagePick
        current={source}
        fromFrame={fromFrame}
        label="Input"
        onPick={(url, from, place) => {
          setSource(url);
          setLasting(from ?? null);
          setInPlace(Boolean(place));
        }}
        selectedImage={selectedImage}
      />

      {saved.length > 0 ? (
        <section className="shader-tool__library">
          <span className="shader-tool__heading">
            <Layers size={13} /> {brand?.kit?.name} shaders
          </span>
          <div className="shader-tool__saved">
            {saved.map((shader) => (
              <button
                className="shader-tool__tile"
                key={shader.id}
                onClick={() => setConfig(shaderConfigOf(shader))}
                title={`Start from ${shader.name}`}
                type="button"
              >
                <KitShaderPreview shader={shader} />
                <span className="shader-tool__tile-name">{shader.name}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <PasteShader
        onLoad={(pasted) => {
          setConfig(pasted);
          // A pasted shader brings its own content (shaders.com draws it with
          // nothing behind). The selected picture, put inside it, sat over
          // that content: a glass bent the picture instead of its swirl.
          setSource(null);
          setLasting(null);
          setInPlace(false);
        }}
      />

      <section className="shader-tool__library">
        <span className="shader-tool__heading">Shader stack</span>
        <ShaderControls
          config={config}
          imageUrl={source}
          onChange={setConfig}
        />
      </section>

      <div className="studio__actions">
        <button
          className="studio__button studio__button--primary"
          disabled={busy || config.layers.length === 0}
          onClick={() => void add()}
          type="button"
        >
          {addLabel}
        </button>
        {frame && !replacing ? (
          <button
            className="studio__button"
            disabled={busy || config.layers.length === 0}
            onClick={() => void run(frame.onBackground)}
            title="Fills the frame, behind every layer"
            type="button"
          >
            <ImageIcon size={14} /> Set as background
          </button>
        ) : null}
        <button
          className="studio__button"
          disabled={config.layers.length === 0}
          onClick={() => setConfig(EMPTY)}
          type="button"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
