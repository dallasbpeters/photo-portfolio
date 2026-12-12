import { AlignCenter, AlignJustify, AlignLeft, AlignRight } from "lucide-react";
import { useContext } from "react";
import { takesBox } from "../../../config/conceptKinds.js";
import { SHADOW_PRESETS } from "../../../config/conceptShadow.js";
import { withTextOwn } from "../../../config/conceptTextStyle.js";
import {
  paintFallback,
  parsePaletteToken,
} from "../../../config/paletteBinding.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { ConceptFontField } from "../../components/admin/ConceptFontField";
import { paletteSwatches } from "../brand/ActiveBrand";
import { ColorWell } from "../ColorWell";
import { Choice, Group, Pixels, Row, StyleBrand } from "./PageStyleParts";

/**
 * How a layer looks, in the Style panel's own short groups, as BYQ's
 * builder orders them: Text, Fill, Corners and border, Effects. For a layer
 * that follows no kit style; one that does keeps the fields its style
 * allows (ReviewConceptElementFields).
 */

type Patch = Partial<ReviewConceptElement>;

/** Kinds that draw no words of their own. */
const NO_WORDS = new Set([
  "avatar",
  "canvas",
  "divider",
  "framer",
  "group",
  "icon",
  "image",
  "logo",
  "navbar",
  "progress",
  "shader",
  "skeleton",
]);

const WEIGHTS = [
  { label: "Regular", value: 400 },
  { label: "Medium", value: 500 },
  { label: "Semibold", value: 600 },
  { label: "Bold", value: 700 },
] as const;

const ALIGNS = [
  { icon: AlignLeft, label: "Left", value: "left" as const },
  { icon: AlignCenter, label: "Center", value: "center" as const },
  { icon: AlignRight, label: "Right", value: "right" as const },
  { icon: AlignJustify, label: "Justify", value: "justify" as const },
];

const SHADOWS = [
  { label: "None", value: "none" as const },
  { label: "Soft", value: "soft" as const },
  { label: "Strong", value: "strong" as const },
];

/** A border's own width on each side; a side left empty takes the one above. */
const SIDES = [
  ["borderTopWidth", "top", "T"],
  ["borderRightWidth", "right", "R"],
  ["borderBottomWidth", "bottom", "B"],
  ["borderLeftWidth", "left", "L"],
] as const;

/** Which preset a shadow is, or none of them. */
const shadowPreset = (element: ReviewConceptElement) => {
  const { shadow } = element;
  if (!shadow || shadow.opacity === 0) {
    return "none";
  }
  return SHADOWS.find(
    ({ value }) =>
      SHADOW_PRESETS[value].blur === shadow.blur &&
      SHADOW_PRESETS[value].opacity === shadow.opacity &&
      SHADOW_PRESETS[value].y === shadow.y
  )?.value;
};

function Colour({
  label,
  none = false,
  onChange,
  value,
}: {
  label: string;
  none?: boolean;
  onChange: (color: string) => void;
  value: string;
}) {
  // The page's kit colours as variables, as the layer's own fields offer.
  const swatches = paletteSwatches(useContext(StyleBrand)?.palette, "");
  const bound = parsePaletteToken(value);
  // A kit colour by its name. A token saved from another kit carries that
  // kit's id before the colour's own, so the end of it is what matches.
  const named = bound
    ? swatches?.find((s) => {
        const id = s.token && parsePaletteToken(s.token)?.[1];
        return Boolean(id) && (bound[1] === id || bound[1].endsWith(`-${id}`));
      })?.title
    : undefined;
  // Never the variable's own code: its name, else its colour.
  const shown =
    value === "transparent"
      ? "None"
      : paintFallback(named ?? bound?.[2] ?? value);
  return (
    <div className="style-panel__colour">
      <ColorWell
        allowNone={none}
        bindPalette
        label={label}
        onChange={onChange}
        swatches={swatches}
        value={value}
      />
      <span>{shown}</span>
    </div>
  );
}

function TextGroup({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  // A type setting chosen here wins over the Text component it follows.
  const set = (patch: Patch) => onChange(withTextOwn(element, patch));
  return (
    <Group set={false} title="Text">
      <Row label="Font">
        <div className="style-panel__pair">
          <Pixels
            label="Font size"
            onChange={(fontSize) => set({ fontSize: fontSize ?? 16 })}
            value={element.fontSize}
          />
          <select
            aria-label="Font weight"
            className="style-panel__select"
            onChange={(e) =>
              set({
                fontWeight: Number(
                  e.target.value
                ) as ReviewConceptElement["fontWeight"],
              })
            }
            value={element.fontWeight}
          >
            {WEIGHTS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
        </div>
      </Row>
      <div className="style-panel__family">
        <ConceptFontField
          family={element.fontFamily}
          fontId={element.fontId}
          fontRef={element.fontRef}
          fontVar={element.fontVar}
          label="Family"
          onChange={set}
        />
      </div>
      <Row label="Line height">
        <label className="style-panel__px">
          <input
            aria-label="Line height"
            max={3}
            min={0.8}
            onChange={(e) =>
              Number.isFinite(e.target.valueAsNumber)
                ? set({ lineHeight: e.target.valueAsNumber })
                : undefined
            }
            step={0.05}
            type="number"
            value={element.lineHeight}
          />
          <span aria-hidden>×</span>
        </label>
      </Row>
      <Row
        label="Align"
        set={Boolean(element.textAlign && element.textAlign !== "left")}
      >
        <Choice
          label="Text align"
          onChange={(textAlign) => set({ textAlign })}
          options={ALIGNS}
          value={element.textAlign ?? "left"}
        />
      </Row>
      <Row label="Colour">
        <Colour
          label="Text colour"
          onChange={(color) => set({ color })}
          value={element.color}
        />
      </Row>
    </Group>
  );
}

export function PageStyleLook({
  element,
  onChange,
}: {
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  const box = takesBox(element.kind) || element.kind === "group";
  const filled = element.background !== "transparent";
  const border = element.borderWidth ?? 0;
  const preset = shadowPreset(element);
  return (
    <>
      {NO_WORDS.has(element.kind) ? null : (
        <TextGroup element={element} onChange={onChange} />
      )}
      <Group set={filled} title="Fill">
        <Row label="Colour" set={filled}>
          <Colour
            label="Fill colour"
            none
            onChange={(background) => onChange({ background })}
            value={element.background}
          />
        </Row>
        {element.group ? (
          <Row label="Overflow" set={Boolean(element.group.clip)}>
            <Choice
              label="Overflow"
              onChange={(mode) =>
                element.group &&
                onChange({
                  group: { ...element.group, clip: mode === "clip" },
                })
              }
              options={[
                { label: "Show", value: "show" as const },
                { label: "Clip", value: "clip" as const },
              ]}
              value={element.group.clip ? "clip" : "show"}
            />
          </Row>
        ) : null}
      </Group>
      {box ? (
        <Group set={element.radius > 0 || border > 0} title="Corners & border">
          <Row label="Radius" set={element.radius > 0}>
            <Pixels
              label="Radius"
              onChange={(radius) => onChange({ radius: radius ?? 0 })}
              value={element.radius}
            />
          </Row>
          <Row label="Border" set={border > 0}>
            <div className="style-panel__pair">
              <Pixels
                label="Border width"
                onChange={(borderWidth) =>
                  onChange({ borderWidth: borderWidth ?? 0 })
                }
                value={border}
              />
              <Colour
                label="Border colour"
                none
                onChange={(borderColor) => onChange({ borderColor })}
                value={element.borderColor ?? "transparent"}
              />
            </div>
          </Row>
          <Row
            label="Sides"
            set={SIDES.some(([key]) => element[key] !== undefined)}
          >
            <div className="style-panel__sides">
              {SIDES.map(([key, name, unit]) => (
                <Pixels
                  key={key}
                  label={`Border ${name}`}
                  onChange={(width) => onChange({ [key]: width })}
                  placeholder={String(border)}
                  unit={unit}
                  value={element[key]}
                />
              ))}
            </div>
          </Row>
        </Group>
      ) : null}
      {box ? (
        <Group set={preset !== "none"} title="Effects">
          <Row label="Shadow" set={preset !== "none"}>
            <Choice
              label="Shadow"
              onChange={(value) =>
                onChange({ shadow: { ...SHADOW_PRESETS[value] } })
              }
              options={SHADOWS}
              value={preset}
            />
          </Row>
        </Group>
      ) : null}
    </>
  );
}
