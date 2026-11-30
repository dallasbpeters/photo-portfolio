import { normalizeLayers, type ShaderConfig } from "../shaders/shaderConfig";
import { resolveShapes } from "../shaders/shapes";
import { type OffscreenSize, renderOffscreen } from "./renderOffscreen";

/**
 * A shader stack, rendered to a file.
 *
 * The half that turns a shader from somewhere a picture ends up into something
 * you can keep. `config/nodeTypes.ts` states the limitation this removes: a
 * shader item has no output port and nothing reads from it, because until now
 * there was no rendered file for anything to read.
 *
 * Rendered offscreen at a fixed size rather than captured from the item on the
 * board — see renderOffscreen for why. The wired picture is passed in so the
 * export matches what the canvas was showing rather than the bare stack.
 */

/** Big enough to print from, small enough to store without thinking about it. */
export const SHADER_EXPORT_SIZE = 2048;
/** The longest side a render is allowed: past this a GPU canvas may refuse. */
export const SHADER_EXPORT_MAX = 4096;

/**
 * The size to render a stack at: the wired picture's own shape, or a square.
 *
 * A stack with nothing wired in has no composition of its own to preserve — it
 * fills whatever frame it is given — so it is rendered square. One over a
 * picture is that picture restyled, and should come back at the picture's
 * size, capped so a poster does not ask the GPU for more than it will give.
 */
export const shaderExportSize = async (
  imageUrl: string | null
): Promise<OffscreenSize> => {
  if (!imageUrl) {
    return { height: SHADER_EXPORT_SIZE, width: SHADER_EXPORT_SIZE };
  }
  const picture = await new Promise<{ height: number; width: number } | null>(
    (resolve) => {
      const img = new Image();
      img.onload = () =>
        resolve({ height: img.naturalHeight, width: img.naturalWidth });
      img.onerror = () => resolve(null);
      img.src = imageUrl;
    }
  );
  if (!(picture && picture.width > 0 && picture.height > 0)) {
    return { height: SHADER_EXPORT_SIZE, width: SHADER_EXPORT_SIZE };
  }
  const k = Math.min(
    1,
    SHADER_EXPORT_MAX / Math.max(picture.width, picture.height)
  );
  return {
    height: Math.max(1, Math.round(picture.height * k)),
    width: Math.max(1, Math.round(picture.width * k)),
  };
};

/** A PNG of this stack at `size`, or at the wired picture's size when none is given. */
export const renderShaderStack = async (
  config: ShaderConfig,
  imageUrl: string | null,
  size?: OffscreenSize | number,
  /** Whether a frame is finished (renderOffscreen); any non-blank one if absent. */
  accept?: (blob: Blob) => Promise<boolean>
): Promise<Blob> => {
  const at =
    typeof size === "number"
      ? { height: size, width: size }
      : (size ?? (await shaderExportSize(imageUrl)));
  // SVG shapes made first: an offscreen render can't wait on them itself.
  const layers = await resolveShapes(normalizeLayers(config.layers));
  // The live view, not the lazy wrapper: an offscreen render draws once and
  // captures, so a Suspense fallback would be what it captured. Imported here
  // rather than at the top so the runtime stays out of every page that merely
  // could export a shader.
  const { ShaderView } = await import("../shaders/ShaderViewLive");
  return await renderOffscreen(
    <ShaderView config={{ ...config, layers }} imageUrl={imageUrl} />,
    at,
    accept
  );
};
