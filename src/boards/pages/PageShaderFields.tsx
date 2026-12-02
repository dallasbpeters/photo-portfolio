import type { KitShader } from "../../../config/kitShaders.js";
import { ShaderControls } from "../shaders/ShaderControls";
import type { ShaderConfig } from "../shaders/shaderConfig";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";

/**
 * A shader on a page, designed where it sits: its stack of sources and
 * effects, each with its settings, the same controls the board's shader
 * panel has. Changes play live on the page.
 */
export function PageShaderFields({
  editor,
}: {
  editor: ReturnType<typeof usePageCanvas>;
}) {
  const { element, patchElement } = editor;
  const shader = element?.kind === "shader" ? element.shader : undefined;
  if (!shader || shader.model) {
    return null;
  }
  const config = {
    imageFit: shader.imageFit,
    layers: shader.layers,
  } as ShaderConfig;
  return (
    <PageSection title="Shader">
      <div className="page-builder__shader">
        <ShaderControls
          config={config}
          onChange={(next) =>
            // A shader keeps at least one layer; an empty one isn't kept.
            next.layers.length > 0 &&
            patchElement({
              shader: {
                ...shader,
                imageFit: next.imageFit ?? shader.imageFit,
                layers: next.layers as KitShader["layers"],
              },
            })
          }
        />
      </div>
    </PageSection>
  );
}
