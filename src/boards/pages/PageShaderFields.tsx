import type { KitShader } from "../../../config/kitShaders.js";
import { ShaderControls } from "../shaders/ShaderControls";
import type { ShaderConfig } from "../shaders/shaderConfig";
import { PageSection } from "./PageSection";
import type { usePageCanvas } from "./usePageCanvas";

type Editor = ReturnType<typeof usePageCanvas>;

/**
 * The selected shader's layers and settings, in the page builder: the same
 * controls the board's shader panel shows, so a shader placed on a page can be
 * tuned there instead of only on the board it came from.
 *
 * The page keeps its own copy of the stack (the element's `shader`), so an
 * edit here changes this layer and leaves the kit's shader as it was.
 */
export function PageShaderFields({ editor }: { editor: Editor }) {
  const { element, patchElement } = editor;
  const shader = element?.kind === "shader" ? element.shader : undefined;
  // A 3D piece has no stack to edit; its settings live in the 3D studio.
  if (!shader || shader.model) {
    return null;
  }
  const config: ShaderConfig = {
    imageFit: shader.imageFit,
    layers: shader.layers as ShaderConfig["layers"],
  };
  return (
    <PageSection title="Shader">
      <ShaderControls
        config={config}
        onChange={(next) =>
          patchElement({
            shader: {
              ...shader,
              imageFit: next.imageFit,
              layers: next.layers as KitShader["layers"],
            },
          })
        }
      />
    </PageSection>
  );
}
