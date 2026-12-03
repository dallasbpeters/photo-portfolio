import { useContext, useId } from "react";
import { parseFontRef } from "../../../config/fontRef.js";
import type { FramerValue } from "../../../config/framerComponent.js";
import { fontSheet } from "../../../config/sectionFont.js";
import { Input } from "../../components/ui/input";
import { FramerBrandContext } from "./FramerImageField";
import { PageField, PageSelect } from "./PageFields";
import { PageSection } from "./PageSection";

const fields = {
  fontFamily: "Font family",
  fontSize: "Font size",
  letterSpacing: "Letter spacing",
  lineHeight: "Line height",
};
const variants = [
  "Thin",
  "Extra Light",
  "Light",
  "Regular",
  "Medium",
  "Semibold",
  "Bold",
  "Extra Bold",
  "Black",
];
export function FramerFontField({
  title,
  value,
  onChange,
}: {
  title: string;
  value: Record<string, FramerValue>;
  onChange: (v: Record<string, FramerValue>) => void;
}) {
  const list = useId();
  const kit = useContext(FramerBrandContext);
  const set = (key: string, raw: string) => {
    const next = { ...value };
    if (raw) {
      next[key] =
        key === "fontSize" && Number.isFinite(Number(raw)) ? Number(raw) : raw;
    } else {
      delete next[key];
    }
    if (key === "fontFamily") {
      Reflect.deleteProperty(next, "fontStylesheet");
      const face = kit?.typefaces.find(
        (f) => (parseFontRef(f.ref)?.family ?? f.name) === raw
      );
      const sheet = fontSheet(face?.ref ?? null);
      if (sheet) {
        next.fontStylesheet = sheet;
      }
    }
    onChange(next);
  };
  const weight = String(
    value.variant ?? variants[Number(value.fontWeight) / 100 - 1] ?? "Regular"
  );
  const chooseWeight = (name: string) => {
    const index = variants.indexOf(name);
    onChange({
      ...value,
      fontWeight: index < 0 ? (value.fontWeight ?? 400) : (index + 1) * 100,
      variant: name,
    });
  };
  return (
    <PageSection title={title}>
      {Object.entries(fields).map(([key, label]) => (
        <PageField key={key} label={label}>
          <Input
            aria-label={label}
            list={key === "fontFamily" ? list : undefined}
            onChange={(e) => set(key, e.target.value)}
            size="sm"
            tone="board"
            value={String(value[key] ?? "")}
          />
        </PageField>
      ))}
      <datalist id={list}>
        {kit?.typefaces.map((face) => (
          <option
            key={face.id ?? face.name}
            value={parseFontRef(face.ref)?.family ?? face.name}
          />
        ))}
      </datalist>
      <PageSelect
        label="Font weight"
        onChange={chooseWeight}
        options={[...new Set([...variants, weight])].map((v) => ({
          label: v,
          value: v,
        }))}
        value={weight}
      />
      <PageSelect
        label="Font style"
        onChange={(v) => set("fontStyle", v)}
        options={["normal", "italic", "oblique"].map((v) => ({
          label: v,
          value: v,
        }))}
        value={String(value.fontStyle ?? "normal")}
      />
      <PageSelect
        label="Text alignment"
        onChange={(v) => set("textAlign", v)}
        options={["inherit", "left", "center", "right", "justify"].map((v) => ({
          label: v,
          value: v,
        }))}
        value={String(value.textAlign ?? "inherit")}
      />
    </PageSection>
  );
}
