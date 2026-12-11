import {
  CARD_SETTING_CHOICES,
  cardSettingValue,
} from "../../../../config/cardSettingValue.js";
import {
  CARD_SETTINGS,
  type CardSettingKey,
} from "../../../../config/cmsCardSettings.js";
import type { CmsValue } from "../../../../config/cmsModel.js";
import type { ReviewConceptElement } from "../../../../config/reviewConcept.js";
import { ColorWell } from "../../ColorWell";
import { PageField, PageNumber, PageSelect } from "../PageFields";

/** Settings of the card itself: shown even before the card has a value. */
const OWN = new Set<CardSettingKey>([
  "borderColor",
  "borderWidth",
  "cardColor",
  "iconColor",
  "iconSize",
  "paddingX",
  "paddingY",
  "radius",
  "ring",
  "textColor",
]);

/**
 * A card setting not read from the CMS, set by hand right where its field
 * would be chosen: either the field or the setting, never neither. A part
 * the card doesn't show (a media setting with no media) has nothing to set.
 */
export function CmsDesignedSetting({
  element,
  onChange,
  setting,
}: {
  element: ReviewConceptElement;
  onChange: (next: ReviewConceptElement) => void;
  setting: CardSettingKey;
}) {
  const value = cardSettingValue(element, setting);
  if (value === null && !OWN.has(setting)) {
    return null;
  }
  const { label, reads, set } = CARD_SETTINGS[setting];
  const change = (next: CmsValue) => onChange(set(element, next));
  if (reads === "number") {
    return (
      <PageNumber
        label={label}
        max={2000}
        onChange={change}
        value={typeof value === "number" ? value : 0}
      />
    );
  }
  if (reads === "choice") {
    const options = CARD_SETTING_CHOICES[setting] ?? [];
    return (
      <PageSelect
        label={label}
        onChange={change}
        options={options}
        value={typeof value === "string" ? value : (options[0]?.value ?? "")}
      />
    );
  }
  if (reads === "toggle") {
    return (
      <PageSelect
        label={label}
        onChange={(on) => change(on === "on")}
        options={[
          { label: "On", value: "on" },
          { label: "Off", value: "off" },
        ]}
        value={value ? "on" : "off"}
      />
    );
  }
  return (
    <PageField label={label}>
      <ColorWell
        bindPalette
        label={label}
        onChange={change}
        value={typeof value === "string" && value ? value : "#000000"}
      />
    </PageField>
  );
}
