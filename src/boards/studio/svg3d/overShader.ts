import type { KitShader } from "../../../../config/kitShaders.js";
import { shaderConfigOf } from "../../brand/KitShaderPreview";
import { renderShaderStack } from "../../canvas/renderShaderStack";

const imageOf = (blob: Blob): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("The picture could not be read."));
    };
    img.src = url;
  });

/**
 * The 3D SVG Studio's picture with a kit shader behind it: the shader drawn
 * at the picture's size, a frame of its motion, then the solid (drawn on a
 * clear stage) over it.
 */
export const overShader = async (
  shader: KitShader,
  solid: Blob,
  size: { h: number; w: number }
): Promise<Blob> => {
  const [back, front] = await Promise.all([
    renderShaderStack(shaderConfigOf(shader), null, {
      height: size.h,
      width: size.w,
    }).then(imageOf),
    imageOf(solid),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = size.w;
  canvas.height = size.h;
  const g = canvas.getContext("2d");
  if (!g) {
    throw new Error("The picture could not be drawn.");
  }
  g.drawImage(back, 0, 0, size.w, size.h);
  g.drawImage(front, 0, 0, size.w, size.h);
  const out = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );
  if (!out) {
    throw new Error("The picture could not be drawn.");
  }
  return out;
};
