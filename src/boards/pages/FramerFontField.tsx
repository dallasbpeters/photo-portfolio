import { Popover } from "@base-ui/react/popover";
import { ChevronDown } from "lucide-react";
import { useContext } from "react";
import { parseFontRef } from "../../../config/fontRef.js";
import type { FramerValue } from "../../../config/framerComponent.js";
import { fontSheet } from "../../../config/sectionFont.js";
import { Input } from "../../components/ui/input";
import { BoardFontPicker } from "../BoardFontPicker";
import type { BoardFontOption } from "../hooks/useBoardFontCatalog";
import { FramerBrandContext } from "./FramerImageField";
import { PageField, PageSelect } from "./PageFields";
import "./FramerFontField.css";

const fields = {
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
/** The System faces as the CSS families a section stores. */
const GENERIC: Record<string, string> = {
  "system:mono": "monospace",
  "system:sans": "sans-serif",
  "system:serif": "serif",
};

/** What the button says: the face, size, weight and alignment set. */
const summaryOf = (value: Record<string, FramerValue>, weight: string) => {
  const size = value.fontSize;
  const parts = [
    typeof value.fontFamily === "string" && value.fontFamily
      ? value.fontFamily
      : "Default font",
    typeof size === "number" ? `${size}px` : size,
    value.fontWeight || value.variant ? weight : "",
    value.textAlign && value.textAlign !== "inherit" ? value.textAlign : "",
  ];
  return parts.filter(Boolean).join(" · ");
};

/**
 * A font setting (a section's heading or body, a card's title, a Framer
 * font prop): one button naming what is set, which opens every text
 * property — family, size, spacing, line height, weight, style, alignment
 * — in a popover, so the panel stays short.
 */
export function FramerFontField({
  title,
  value,
  onChange,
}: {
  title: string;
  value: Record<string, FramerValue>;
  onChange: (v: Record<string, FramerValue>) => void;
}) {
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
  const summary = summaryOf(value, weight);
  // The family, from the one font picker: its name, and the stylesheet that
  // loads it on the page.
  const pickFont = (option: BoardFontOption) => {
    const next = { ...value };
    Reflect.deleteProperty(next, "fontStylesheet");
    const picked = option.value;
    if (!picked) {
      Reflect.deleteProperty(next, "fontFamily");
    } else if (picked.startsWith("system:")) {
      next.fontFamily = GENERIC[picked] ?? "sans-serif";
    } else {
      const refId = parseFontRef(picked) ? picked : `p:${picked}`;
      next.fontFamily = parseFontRef(refId)?.family ?? picked;
      const sheet = fontSheet(refId);
      if (sheet) {
        next.fontStylesheet = sheet;
      }
    }
    onChange(next);
  };
  const family = typeof value.fontFamily === "string" ? value.fontFamily : "";
  const kitFace = kit?.typefaces.find(
    (f) => (parseFontRef(f.ref)?.family ?? f.name) === family
  );
  const pickerValue =
    kitFace?.ref ??
    (Object.entries(GENERIC).find(([, css]) => css === family)?.[0] ||
      (family ? `g:${family}` : null));
  return (
    <div className="page-builder__field font-popover__row">
      <span>{title}</span>
      <Popover.Root>
        <Popover.Trigger
          aria-label={`${title}: ${summary}`}
          className="font-popover__trigger"
          title={summary}
        >
          <span>{summary}</span>
          <ChevronDown aria-hidden size={12} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner
            align="end"
            className="font-popover__positioner"
            side="left"
            sideOffset={8}
          >
            <Popover.Popup aria-label={title} className="font-popover">
              <Popover.Title className="font-popover__title">
                {title}
              </Popover.Title>
              <div className="page-builder__field">
                <span>Font family</span>
                <BoardFontPicker
                  kit={kit}
                  label="Font family"
                  onPick={pickFont}
                  system
                  value={pickerValue}
                  wide
                />
              </div>
              <FontFields
                set={set}
                setWeight={chooseWeight}
                value={value}
                weight={weight}
              />
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

/** Every text property, as fields: what the popover holds. */
function FontFields({
  set,
  setWeight,
  value,
  weight,
}: {
  set: (key: string, raw: string) => void;
  setWeight: (name: string) => void;
  value: Record<string, FramerValue>;
  weight: string;
}) {
  return (
    <div className="font-popover__fields">
      {Object.entries(fields).map(([key, label]) => (
        <PageField key={key} label={label}>
          <Input
            aria-label={label}
            onChange={(e) => set(key, e.target.value)}
            size="sm"
            tone="board"
            value={String(value[key] ?? "")}
          />
        </PageField>
      ))}
      <PageSelect
        label="Font weight"
        onChange={setWeight}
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
    </div>
  );
}
