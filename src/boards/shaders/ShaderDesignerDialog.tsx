import { useState } from "react";
import {
  isKitModel,
  type KitShader,
  type KitShaderLayer,
} from "../../../config/kitShaders.js";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { useActiveBrand } from "../brand/ActiveBrand";
import { KitShaderPreview, shaderConfigOf } from "../brand/KitShaderPreview";
import { PasteShader } from "../studio/shader/PasteShader";
import { ShaderControls } from "./ShaderControls";
import { ShaderView } from "./ShaderView";
import {
  ALL_SHADERS,
  newLayerId,
  newShaderConfig,
  type ShaderConfig,
} from "./shaderConfig";
import "./ShaderDesignerDialog.css";

/**
 * Picking a shader and designing it are one job: a near full-screen dialog
 * with the shader drawn live on the left, and on the right where to start
 * (the brand's saved shaders, any of the library's sources, or one pasted
 * from shaders.com) above the full stack of layers and settings. Nothing
 * changes until Done; Cancel leaves the shader as it was.
 */

const SOURCES = ALL_SHADERS.filter((s) => !s.requiresChild);

const EMPTY: ShaderConfig = { imageFit: "cover", layers: [] };

/** What the designer works on, from a stored shader or none. */
const configOf = (shader: KitShader | null): ShaderConfig =>
  shader ? shaderConfigOf(shader) : EMPTY;

export function ShaderDesignerDialog({
  library,
  onClose,
  onDone,
  open,
  shader,
  title = "Design shader",
}: {
  /** The saved shaders to start from; the active brand's when absent. */
  library?: { name: string; shaders: KitShader[] };
  onClose: () => void;
  /** The designed shader, or null for none. */
  onDone: (shader: KitShader | null) => void;
  open: boolean;
  /** The shader in use now, or null. */
  shader: KitShader | null;
  title?: string;
}) {
  const brand = useActiveBrand();
  const kitName = library?.name ?? brand?.kit?.name ?? "Brand";
  const saved = (
    library?.shaders ??
    brand?.kit?.resolvedDoc.shaders ??
    []
  ).filter((s) => !isKitModel(s));
  const [config, setConfig] = useState<ShaderConfig>(() => configOf(shader));
  const [name, setName] = useState(shader?.name ?? "Shader");
  // Opened again: start from what is in use now, not the last draft. Only
  // on opening: the field hands in a fresh copy of the shader every render.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setConfig(configOf(shader));
      setName(shader?.name ?? "Shader");
    }
  }

  const startFrom = (next: ShaderConfig, label: string) => {
    setConfig(next);
    setName(label);
  };

  const done = () => {
    if (config.layers.length === 0) {
      onDone(null);
      return;
    }
    onDone({
      id: shader?.id ?? newLayerId(),
      ...(config.imageFit ? { imageFit: config.imageFit } : {}),
      layers: JSON.parse(JSON.stringify(config.layers)) as KitShaderLayer[],
      name,
    });
  };

  return (
    <Dialog
      onOpenChange={(next) => {
        if (!next) {
          onClose();
        }
      }}
      open={open}
    >
      <DialogContent size="full">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {open ? (
          <div className="shader-designer">
            <div className="shader-designer__stage">
              {config.layers.length ? (
                <ShaderView config={config} />
              ) : (
                <p className="shader-designer__empty">
                  No shader. Start from one on the right.
                </p>
              )}
            </div>
            <div className="shader-designer__side">
              {saved.length > 0 ? (
                <section className="shader-designer__section">
                  <h3 className="shader-designer__heading">
                    {kitName} shaders
                  </h3>
                  <div className="shader-designer__tiles">
                    {saved.map((kit) => (
                      <button
                        aria-pressed={config.kitShaderId === kit.id}
                        className="shader-designer__tile"
                        key={kit.id}
                        onClick={() => startFrom(shaderConfigOf(kit), kit.name)}
                        title={`Start from ${kit.name}`}
                        type="button"
                      >
                        <KitShaderPreview shader={kit} />
                        <span className="shader-designer__tile-name">
                          {kit.name}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              ) : null}
              <section className="shader-designer__section">
                <h3 className="shader-designer__heading">
                  Start from a source
                </h3>
                <div className="shader-designer__chips">
                  {SOURCES.map((source) => (
                    <button
                      className="shader-designer__chip"
                      key={source.name}
                      onClick={() =>
                        startFrom(
                          {
                            ...newShaderConfig(source.name),
                            imageFit: "cover",
                          },
                          source.name
                        )
                      }
                      type="button"
                    >
                      {source.name}
                    </button>
                  ))}
                </div>
                <PasteShader onLoad={(pasted) => startFrom(pasted, "Pasted")} />
              </section>
              <section className="shader-designer__section">
                <h3 className="shader-designer__heading">Layers</h3>
                <ShaderControls config={config} nested onChange={setConfig} />
              </section>
            </div>
            <div className="shader-designer__actions">
              <button
                className="shader-designer__button"
                onClick={() => setConfig(EMPTY)}
                type="button"
              >
                None
              </button>
              <span className="shader-designer__spacer" />
              <button
                className="shader-designer__button"
                onClick={onClose}
                type="button"
              >
                Cancel
              </button>
              <button
                className="shader-designer__button shader-designer__button--primary"
                onClick={done}
                type="button"
              >
                Done
              </button>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
