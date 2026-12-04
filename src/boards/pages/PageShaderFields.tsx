import { useState } from "react";
import type { KitShader } from "../../../config/kitShaders.js";
import { cleanSectionFont } from "../../../config/sectionFont.js";
import { ColorWell } from "../ColorWell";
import { ShaderControls } from "../shaders/ShaderControls";
import { ShaderDesignerDialog } from "../shaders/ShaderDesignerDialog";
import type { ShaderConfig } from "../shaders/shaderConfig";
import { FramerFontField } from "./FramerFontField";
import { FramerBrandContext } from "./FramerImageField";
import { PageSection } from "./PageSection";
import { SectionTextField } from "./SectionTextField";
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
  const [designing, setDesigning] = useState(false);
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
      <SectionTextField
        save={(sectionText) => patchElement({ sectionText })}
        value={element?.sectionText ?? ""}
      />
      <FramerBrandContext.Provider value={editor.doc ?? null}>
        <FramerFontField
          onChange={(v) => patchElement({ sectionFont: cleanSectionFont(v) })}
          title="Section font"
          value={element?.sectionFont ?? {}}
        />
      </FramerBrandContext.Provider>
      <ColorWell
        label="Section text color"
        onChange={(color) =>
          patchElement({ sectionFont: { ...element?.sectionFont, color } })
        }
        value={String(element?.sectionFont?.color ?? element?.color)}
      />
      <button
        className="page-builder__button"
        onClick={() => setDesigning(true)}
        type="button"
      >
        Open designer
      </button>
      <ShaderDesignerDialog
        library={
          editor.doc
            ? { name: "Brand", shaders: editor.doc.shaders }
            : undefined
        }
        onClose={() => setDesigning(false)}
        onDone={(next) => {
          if (next) {
            patchElement({
              shader: {
                ...shader,
                imageFit: next.imageFit,
                layers: next.layers,
                name: next.name,
              },
            });
          }
          setDesigning(false);
        }}
        open={designing}
        shader={shader}
        title="Shader"
      />
      <ShaderControls
        config={config}
        nested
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
