import type { KitShader } from "../../../config/kitShaders.js";
import { KitShaderPreview } from "../../boards/brand/KitShaderPreview";

/** The kit's reusable shader stacks, drawn with their saved settings. */
export function ShaderSection({ shaders }: { shaders: KitShader[] }) {
  if (shaders.length === 0) {
    return <p className="guide-empty">No shaders in this kit yet.</p>;
  }
  return (
    <div className="guide-shaders">
      {shaders.map((shader) => (
        <article className="guide-shader" key={shader.id}>
          <div className="guide-shader__preview">
            <KitShaderPreview shader={shader} />
          </div>
          <h3 className="guide-shader__name">{shader.name}</h3>
        </article>
      ))}
    </div>
  );
}
