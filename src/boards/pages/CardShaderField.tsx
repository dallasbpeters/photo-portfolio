import { useContext } from "react";
import type { FramerValue } from "../../../config/framerComponent.js";
import { cleanKitShader, isKitModel } from "../../../config/kitShaders.js";
import { ALL_SHADERS, newShaderConfig } from "../shaders/shaderConfig";
import { FramerBrandContext } from "./FramerImageField";
import { PageSelect } from "./PageFields";

const sources = ALL_SHADERS.filter((s) => !s.requiresChild);
export function CardShaderField({
  value,
  onChange,
}: {
  value: FramerValue | undefined;
  onChange: (v: FramerValue) => void;
}) {
  const kit = useContext(FramerBrandContext);
  const shaders = (kit?.shaders ?? []).filter((s) => !isKitModel(s));
  const current = cleanKitShader(value);
  const options = [
    ...shaders.map((s) => ({ label: s.name, value: s.id })),
    ...sources.map((s) => ({ label: s.name, value: `stock-${s.name}` })),
  ];
  if (current && !options.some((s) => s.value === current.id)) {
    options.push({ label: current.name, value: current.id });
  }
  return (
    <PageSelect
      label="Card shader"
      onChange={(id) => {
        const stock = sources.find((s) => `stock-${s.name}` === id);
        const next = stock
          ? { ...newShaderConfig(stock.name), id, name: stock.name }
          : shaders.find((s) => s.id === id);
        onChange(next ? JSON.parse(JSON.stringify(next)) : null);
      }}
      options={[{ label: "None", value: "none" }, ...options]}
      value={current?.id ?? "none"}
    />
  );
}
