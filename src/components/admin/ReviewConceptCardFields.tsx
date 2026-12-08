import { useId } from "react";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { ConceptFocus } from "../../../config/conceptFocus.js";
import type { ConceptHover } from "../../../config/conceptHover.js";
import {
  type ConceptIconSvg,
  conceptIconName,
} from "../../../config/conceptIcon.js";
import {
  iconSizeOf,
  PROGRESS_LIMITS,
  takesEndIcon,
  takesIcon,
} from "../../../config/conceptKinds.js";
import {
  type ConceptShadow,
  glowShadow,
  isGlow,
  presetOf,
  SHADOW_LIMITS,
  SHADOW_PRESETS,
  type ShadowPreset,
  shadowOf,
} from "../../../config/conceptShadow.js";
import {
  type ConceptTabLook,
  TAB_LIMITS,
} from "../../../config/conceptTabs.js";
import { paletteIds, paletteToken } from "../../../config/paletteBinding.js";
import type { ReviewConceptElement } from "../../../config/reviewConcept.js";
import { IconPicker } from "../../cms/IconPicker";
import { Checkbox } from "../ui/checkbox";
import { Input } from "../ui/input";
import {
  ConceptField,
  ConceptGroup,
  ConceptSelect,
  NumberField,
} from "./ConceptControls";
import { ConceptProgressValueFields } from "./ConceptProgressValueFields";
import { ConceptColorField } from "./ReviewConceptBrand";

type Patch = Partial<ReviewConceptElement>;

const CUSTOM = "custom";

/** The optional icon of a card or an input: which one, how big, what color. */
export function ElementIconGroup({
  brandDoc,
  element,
  onChange,
  showColor = true,
  showEndIcon = true,
  showIcon = true,
  showSize = true,
  showSummaryIcon = true,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
  showColor?: boolean;
  showEndIcon?: boolean;
  showIcon?: boolean;
  showSize?: boolean;
  showSummaryIcon?: boolean;
}) {
  const kind = element.kind[0]?.toUpperCase() + element.kind.slice(1);
  // Buttons, badges and tags have a slot each side of their text.
  const singleIconLabel =
    element.kind === "accordion" ? "Disclosure icon" : "Icon";
  const twoSlots = takesEndIcon(element.kind);
  return (
    <ConceptGroup name={twoSlots ? "Icons" : "Icon"}>
      {element.kind === "accordion" && showSummaryIcon && (
        <ConceptField label="Leading summary icon" wide>
          <IconPicker
            label="Leading summary icon"
            library="full"
            onChange={(icon, svg) =>
              onChange({
                summaryIconName: icon ?? undefined,
                summaryIconSvg: svg as ConceptIconSvg | undefined,
              })
            }
            size="sm"
            svg={element.summaryIconSvg}
            value={conceptIconName(element.summaryIconName)}
          />
        </ConceptField>
      )}
      {showIcon ? (
        <ConceptField label={twoSlots ? "Start icon" : singleIconLabel} wide>
          <IconPicker
            label={twoSlots ? `${kind} start icon` : `${kind} icon`}
            library="full"
            onChange={(icon, svg) =>
              onChange({
                iconName: icon ?? undefined,
                iconSvg: svg as ConceptIconSvg | undefined,
              })
            }
            size="sm"
            svg={element.iconSvg}
            value={conceptIconName(element.iconName)}
          />
        </ConceptField>
      ) : null}
      {twoSlots && showEndIcon ? (
        <ConceptField label="End icon" wide>
          <IconPicker
            label={`${kind} end icon`}
            library="full"
            onChange={(icon, svg) =>
              onChange({
                iconEndName: icon ?? undefined,
                iconEndSvg: svg as ConceptIconSvg | undefined,
              })
            }
            size="sm"
            svg={element.iconEndSvg}
            value={conceptIconName(element.iconEndName)}
          />
        </ConceptField>
      ) : null}
      {showSize ? (
        <NumberField
          label="Icon size"
          max={96}
          onChange={(iconSize) => onChange({ iconSize })}
          value={iconSizeOf(element)}
        />
      ) : null}
      {showColor ? (
        <ConceptColorField
          ariaLabel={`${element.kind} icon color`}
          brandDoc={brandDoc}
          label="Icon color"
          onChange={(iconColor) => onChange({ iconColor })}
          value={element.iconColor ?? element.color}
        />
      ) : null}
    </ConceptGroup>
  );
}

const SHADOW_FIELDS = [
  ["x", "X"],
  ["y", "Y"],
  ["blur", "Blur"],
  ["spread", "Spread"],
  ["opacity", "Opacity %"],
] as const;

/**
 * A preset to start from, then every part of the shadow. Tuning any field
 * turns the preset to Custom.
 */
export function ShadowGroup({
  brandDoc,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  const shadow = shadowOf(element);
  const preset = presetOf(shadow);
  const set = (patch: Partial<ConceptShadow>) =>
    onChange({ shadow: { ...shadow, ...patch } });
  return (
    <ConceptGroup compact name="Shadow">
      <ConceptField label="Preset">
        <ConceptSelect
          label="Shadow preset"
          onChange={(name) => {
            if (name === CUSTOM) {
              set({ custom: true });
            } else {
              onChange({ shadow: SHADOW_PRESETS[name as ShadowPreset] });
            }
          }}
          options={[
            { label: "None", value: "none" },
            { label: "Soft", value: "soft" },
            { label: "Strong", value: "strong" },
            { label: "Custom", value: CUSTOM },
          ]}
          value={preset ?? CUSTOM}
        />
      </ConceptField>
      {SHADOW_FIELDS.map(([key, label]) => (
        <NumberField
          key={key}
          label={label}
          max={SHADOW_LIMITS[key][1]}
          min={SHADOW_LIMITS[key][0]}
          onChange={(value) => set({ [key]: value })}
          value={shadow[key]}
        />
      ))}
      <ConceptColorField
        ariaLabel="card shadow color"
        brandDoc={brandDoc}
        label="Color"
        onChange={(color) => set({ color })}
        value={shadow.color}
      />
    </ConceptGroup>
  );
}

/** A checkbox's box: its checked color and its size. */
export function CheckboxGroup({
  brandDoc,
  element,
  onChange,
  showAccent = true,
  showSize = true,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
  showAccent?: boolean;
  showSize?: boolean;
}) {
  return (
    <ConceptGroup compact name="Checkbox">
      {showAccent ? (
        <ConceptColorField
          ariaLabel="checkbox accent color"
          brandDoc={brandDoc}
          label="Accent"
          onChange={(accentColor) => onChange({ accentColor })}
          value={element.accentColor ?? "#3538cd"}
        />
      ) : null}
      {showSize ? (
        <NumberField
          label="Box size"
          max={40}
          min={10}
          onChange={(checkSize) => onChange({ checkSize })}
          value={element.checkSize ?? 16}
        />
      ) : null}
    </ConceptGroup>
  );
}

/** Tabs: the active tab's indicator and color, the others' color, height. */
export function TabsGroup({
  brandDoc,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  const look = element.tabLook ?? {};
  const set = (patch: ConceptTabLook) =>
    onChange({ tabLook: { ...look, ...patch } });
  return (
    <ConceptGroup compact name="Tabs">
      <ConceptColorField
        ariaLabel="tabs indicator color"
        brandDoc={brandDoc}
        label="Indicator"
        onChange={(indicatorColor) => set({ indicatorColor })}
        value={look.indicatorColor ?? element.color}
      />
      <NumberField
        label="Indicator size"
        max={TAB_LIMITS.indicatorSize[1]}
        min={TAB_LIMITS.indicatorSize[0]}
        onChange={(indicatorSize) => set({ indicatorSize })}
        value={look.indicatorSize ?? 2}
      />
      <ConceptColorField
        ariaLabel="active tab color"
        brandDoc={brandDoc}
        label="Active"
        onChange={(activeColor) => set({ activeColor })}
        value={look.activeColor ?? element.color}
      />
      <ConceptColorField
        ariaLabel="inactive tab color"
        brandDoc={brandDoc}
        label="Inactive"
        onChange={(inactiveColor) => set({ inactiveColor })}
        value={look.inactiveColor ?? element.color}
      />
      <NumberField
        label="Height"
        max={TAB_LIMITS.height[1]}
        min={TAB_LIMITS.height[0]}
        onChange={(height) => set({ height })}
        value={look.height ?? 40}
      />
      <NumberField
        label="Tab padding X"
        onChange={(paddingX) => onChange({ paddingX })}
        value={element.paddingX}
      />
      <NumberField
        label="Row padding X"
        onChange={(rowPaddingX) => set({ rowPaddingX })}
        value={look.rowPaddingX ?? 0}
      />
    </ConceptGroup>
  );
}

/** A toast's action (label and color; none when empty) and its close button. */
export function ToastGroup({
  brandDoc,
  element,
  onChange,
  showAction = true,
  showAccent = true,
  showClose = true,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
  showAction?: boolean;
  showAccent?: boolean;
  showClose?: boolean;
}) {
  const closeId = useId();
  return (
    <ConceptGroup name={element.kind === "alert" ? "Alert" : "Toast"}>
      {showAction ? (
        <ConceptField label="Action">
          <Input
            aria-label="Toast action"
            onChange={(event) => onChange({ toastAction: event.target.value })}
            placeholder="None"
            size="sm"
            value={element.toastAction ?? ""}
          />
        </ConceptField>
      ) : null}
      {showAccent ? (
        <ConceptColorField
          ariaLabel="toast action color"
          brandDoc={brandDoc}
          label="Action color"
          onChange={(accentColor) => onChange({ accentColor })}
          value={element.accentColor ?? element.color}
        />
      ) : null}
      {showClose ? (
        <label className="review-concepts__check" htmlFor={closeId}>
          <Checkbox
            checked={element.toastClose !== false}
            id={closeId}
            onChange={(event) => onChange({ toastClose: event.target.checked })}
          />
          <span>Close button</span>
        </label>
      ) : null}
    </ConceptGroup>
  );
}

/**
 * A progress bar: how far along (content, so not in a kit style), the bar's
 * color and height, and whether the percentage shows. The track is the
 * Color group's fill.
 */
export function ProgressGroup({
  brandDoc,
  element,
  lookOnly = false,
  onChange,
  showAccent = true,
  showHeight = true,
  showProgress = true,
  showValue = true,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  lookOnly?: boolean;
  onChange: (patch: Patch) => void;
  showAccent?: boolean;
  showHeight?: boolean;
  showProgress?: boolean;
  showValue?: boolean;
}) {
  const valueId = useId();
  return (
    <ConceptGroup compact name="Progress">
      {lookOnly || !showProgress ? null : (
        <ConceptProgressValueFields element={element} onChange={onChange} />
      )}
      {showHeight ? (
        <NumberField
          label="Bar height"
          max={PROGRESS_LIMITS.barHeight[1]}
          min={PROGRESS_LIMITS.barHeight[0]}
          onChange={(barHeight) => onChange({ barHeight })}
          value={element.barHeight ?? 8}
        />
      ) : null}
      {showAccent ? (
        <ConceptColorField
          ariaLabel="progress bar color"
          brandDoc={brandDoc}
          label="Bar"
          onChange={(accentColor) => onChange({ accentColor })}
          value={element.accentColor ?? element.color}
        />
      ) : null}
      {showValue ? (
        <label className="review-concepts__check" htmlFor={valueId}>
          <Checkbox
            checked={element.showValue !== false}
            id={valueId}
            onChange={(event) => onChange({ showValue: event.target.checked })}
          />
          <span>{element.progressCount ? "Show count" : "Show %"}</span>
        </label>
      ) : null}
    </ConceptGroup>
  );
}

const HOVER_SHADOWS = [
  { label: "Same", value: "same" },
  { label: "None", value: "none" },
  { label: "Soft", value: "soft" },
  { label: "Strong", value: "strong" },
  { label: "Glow", value: "glow" },
];

/** The kit's primary colour for a glow, bound to its palette entry. */
const glowColor = (brandDoc?: BrandKitDoc | null): string => {
  const palette = brandDoc?.palette ?? [];
  const ids = paletteIds(palette);
  const at = Math.max(
    0,
    palette.findIndex((p) => p.role === "primary" || p.role === "accent")
  );
  const entry = palette[at];
  return entry ? paletteToken(ids[at] as string, entry.value) : "#2b59e8";
};

/** The hover shadow's choice in the list: a preset, or a glow. */
const hoverShadowChoice = (shadow: ConceptShadow | undefined): string => {
  if (!shadow) {
    return "same";
  }
  return isGlow(shadow) ? "glow" : (presetOf(shadow) ?? "same");
};

/**
 * How the element changes under the pointer. "None" leaves a color as it
 * is; a tab row offers only the text color, for the tabs not selected.
 */
export function HoverGroup({
  brandDoc,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  const hover = element.hover ?? {};
  const set = (patch: Partial<ConceptHover>) => {
    const next = Object.fromEntries(
      Object.entries({ ...hover, ...patch }).filter(
        ([, value]) => value !== undefined && value !== "transparent"
      )
    ) as ConceptHover;
    onChange({ hover: Object.keys(next).length > 0 ? next : undefined });
  };
  const color = (
    key: "background" | "borderColor" | "color" | "iconColor",
    label: string
  ) => (
    <ConceptColorField
      allowNone
      ariaLabel={`hover ${label.toLowerCase()}`}
      brandDoc={brandDoc}
      label={label}
      onChange={(value) => set({ [key]: value })}
      value={hover[key] ?? "transparent"}
    />
  );
  if (element.kind === "tabs") {
    return (
      <ConceptGroup compact name="Hover">
        {color("color", "Text")}
      </ConceptGroup>
    );
  }
  return (
    <ConceptGroup compact name="Hover">
      {color("background", "Fill")}
      {color("color", "Text")}
      {color("borderColor", "Border")}
      {takesIcon(element.kind) ? color("iconColor", "Icon") : null}
      <ConceptField label="Shadow">
        <ConceptSelect
          label="Hover shadow"
          onChange={(name) => {
            if (name === "glow") {
              set({ shadow: glowShadow(glowColor(brandDoc)) });
              return;
            }
            set({
              shadow:
                name === "same"
                  ? undefined
                  : SHADOW_PRESETS[name as ShadowPreset],
            });
          }}
          options={HOVER_SHADOWS}
          value={hoverShadowChoice(hover.shadow)}
        />
      </ConceptField>
    </ConceptGroup>
  );
}

/** How a control looks while it has keyboard focus. */
export function FocusGroup({
  brandDoc,
  element,
  onChange,
}: {
  brandDoc?: BrandKitDoc | null;
  element: ReviewConceptElement;
  onChange: (patch: Patch) => void;
}) {
  const focus = element.focus ?? {};
  const set = (patch: Partial<ConceptFocus>) => {
    const next = Object.fromEntries(
      Object.entries({ ...focus, ...patch }).filter(
        ([, value]) => value !== undefined && value !== "transparent"
      )
    ) as ConceptFocus;
    onChange({ focus: Object.keys(next).length > 0 ? next : undefined });
  };
  const color = (
    key: "background" | "borderColor" | "color" | "iconColor",
    label: string
  ) => (
    <ConceptColorField
      allowNone
      ariaLabel={`focus ${label.toLowerCase()}`}
      brandDoc={brandDoc}
      label={label}
      onChange={(value) => set({ [key]: value })}
      value={focus[key] ?? "transparent"}
    />
  );
  return (
    <ConceptGroup compact name="Focus">
      <ConceptColorField
        allowNone
        ariaLabel="focus ring color"
        brandDoc={brandDoc}
        label="Ring"
        onChange={(ringColor) => set({ ringColor })}
        value={focus.ringColor ?? "transparent"}
      />
      <NumberField
        label="Ring width"
        max={8}
        min={0}
        onChange={(ringWidth) => set({ ringWidth })}
        value={focus.ringWidth ?? 2}
      />
      {color("background", "Fill")}
      {color("color", "Text")}
      {color("borderColor", "Border")}
      {takesIcon(element.kind) ? color("iconColor", "Icon") : null}
      <ConceptField label="Shadow">
        <ConceptSelect
          label="Focus shadow"
          onChange={(name) =>
            set({
              shadow:
                name === "same"
                  ? undefined
                  : SHADOW_PRESETS[name as ShadowPreset],
            })
          }
          options={HOVER_SHADOWS}
          value={(focus.shadow && presetOf(focus.shadow)) ?? "same"}
        />
      </ConceptField>
    </ConceptGroup>
  );
}
