import { useState } from "react";
import { normalizeTextStyle } from "../../../config/textStyle.js";
import type { BrandComponent } from "../components/model";
import { PageSelect } from "./PageFields";

export function CanvasTextLayout({
  component,
  lid,
  save,
}: {
  component: BrandComponent;
  lid?: string;
  save: (component: BrandComponent) => void;
}) {
  const [choice, setChoice] = useState("");
  const texts = component.layers.filter(
    (l) => l.kind === "text" || l.kind === "note"
  );
  const layer = lid
    ? texts.find((l) => l.lid === lid)
    : (texts.find((l) => l.lid === choice) ?? texts[0]);
  if (!layer) {
    return null;
  }
  const change = (key: "align" | "direction", value: string) =>
    save({
      ...component,
      layers: component.layers.map((l) =>
        l.lid === layer.lid
          ? {
              ...l,
              textStyle: normalizeTextStyle({ ...l.textStyle, [key]: value }),
            }
          : l
      ),
      pageFields: [
        ...new Set([...(component.pageFields ?? []), `${layer.lid}:${key}`]),
      ],
    });
  return (
    <>
      {!lid && texts.length > 1 && (
        <PageSelect
          label="Text layer"
          onChange={setChoice}
          options={texts.map((l, i) => ({
            label: l.body || `Text ${i + 1}`,
            value: l.lid,
          }))}
          value={layer.lid}
        />
      )}
      <PageSelect
        label="Text alignment"
        onChange={(value) => change("align", value)}
        options={[
          { label: "Automatic", value: "auto" },
          { label: "Left", value: "left" },
          { label: "Center", value: "center" },
          { label: "Right", value: "right" },
        ]}
        value={layer.textStyle?.align ?? "auto"}
      />
      <PageSelect
        label="Text direction"
        onChange={(value) => change("direction", value)}
        options={[
          { label: "Inherit", value: "auto" },
          { label: "Left to right", value: "ltr" },
          { label: "Right to left", value: "rtl" },
        ]}
        value={layer.textStyle?.direction ?? "auto"}
      />
    </>
  );
}
