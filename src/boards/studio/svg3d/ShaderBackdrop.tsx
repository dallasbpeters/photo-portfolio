import { isKitModel, type KitShader } from "../../../../config/kitShaders.js";
import { useActiveBrand } from "../../brand/ActiveBrand";
import { KitShaderPreview, shaderConfigOf } from "../../brand/KitShaderPreview";
import { ShaderView } from "../../shaders/ShaderView";

/**
 * A brand kit shader as the 3D SVG Studio's background: picked from the
 * kit's saved shaders, played live behind the solid in the preview, and
 * drawn behind it in the picture that is added (Svg3dTool's run).
 */

/** The kit's shader stacks: a 3D piece can't sit behind another. */
export const useKitStacks = (): KitShader[] =>
  (useActiveBrand()?.kit?.resolvedDoc.shaders ?? []).filter(
    (s) => !isKitModel(s)
  );

/** The tiles to pick one from. */
export function ShaderBackdropPick({
  onPick,
  picked,
}: {
  onPick: (id: string) => void;
  picked: string;
}) {
  const stacks = useKitStacks();
  if (stacks.length === 0) {
    return (
      <p className="svg3d__hint">
        No shaders in this brand yet. Make one in the Shader Builder and save it
        to the brand, and it can sit here.
      </p>
    );
  }
  return (
    <div className="svg3d__shaders">
      {stacks.map((shader) => (
        <button
          aria-pressed={shader.id === picked}
          className="svg3d__shader"
          key={shader.id}
          onClick={() => onPick(shader.id)}
          title={shader.name}
          type="button"
        >
          <span className="svg3d__shader-art">
            <KitShaderPreview shader={shader} />
          </span>
          <span className="svg3d__shader-name">{shader.name}</span>
        </button>
      ))}
    </div>
  );
}

/** The picked shader, live, filling the preview behind the stage. */
export function ShaderBackdrop({ shader }: { shader: KitShader }) {
  return (
    <div aria-hidden className="svg3d__backdrop">
      <ShaderView config={shaderConfigOf(shader)} />
    </div>
  );
}
