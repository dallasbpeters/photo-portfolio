import { useContext, useState } from "react";
import type { FramerValue } from "../../../config/framerComponent.js";
import { cleanKitShader } from "../../../config/kitShaders.js";
import { KitShaderPreview } from "../brand/KitShaderPreview";
import { ShaderDesignerDialog } from "../shaders/ShaderDesignerDialog";
import { FramerBrandContext } from "./FramerImageField";
import { PageField } from "./PageFields";
import "./CardShaderField.css";

/**
 * A card's shader (Stage Menu's cards): what it is now, a button that opens
 * the shader designer, where it is picked and designed in one place, and one
 * that takes it off.
 */
export function CardShaderField({
  value,
  onChange,
}: {
  value: FramerValue | undefined;
  onChange: (v: FramerValue) => void;
}) {
  const kit = useContext(FramerBrandContext);
  const [open, setOpen] = useState(false);
  const current = cleanKitShader(value);
  return (
    <PageField label="Card shader">
      <div className="card-shader">
        <span className="card-shader__preview">
          {current ? <KitShaderPreview shader={current} /> : null}
        </span>
        <span className="card-shader__name">{current?.name ?? "None"}</span>
        <button
          className="page-builder__button"
          onClick={() => setOpen(true)}
          type="button"
        >
          {current ? "Design" : "Add shader"}
        </button>
        {current ? (
          <button
            className="page-builder__button"
            onClick={() => onChange(null)}
            type="button"
          >
            Remove
          </button>
        ) : null}
      </div>
      <ShaderDesignerDialog
        library={kit ? { name: "Brand", shaders: kit.shaders } : undefined}
        onClose={() => setOpen(false)}
        onDone={(next) => {
          onChange(next ? JSON.parse(JSON.stringify(next)) : null);
          setOpen(false);
        }}
        open={open}
        shader={current}
        title="Card shader"
      />
    </PageField>
  );
}
