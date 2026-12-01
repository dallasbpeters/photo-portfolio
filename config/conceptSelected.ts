import { isConceptPaint } from "./conceptColor.js";

/**
 * A button group used to choose between views (Status | Source Updates): one
 * segment is the selected one. The look is the kit's: "fill" colors the
 * selected segment in place, "inset" draws it as a raised pill inside the
 * group's track. Each color is optional; unset, the selected segment keeps
 * the button's own and only its weight changes.
 *
 * Which segment is selected (selectedIndex) belongs to the instance, not the
 * style: a kit style says how selection looks, a use of it says which one.
 */
export const SELECTED_LOOKS = ["fill", "inset"] as const;
export type SelectedLook = (typeof SELECTED_LOOKS)[number];

export interface ConceptSelected {
  background?: string;
  borderColor?: string;
  color?: string;
  fontWeight?: 400 | 500 | 600 | 700;
  look: SelectedLook;
}

const WEIGHTS = [400, 500, 600, 700] as const;

const paint = <K extends string>(key: K, value: unknown) =>
  typeof value === "string" && isConceptPaint(value)
    ? ({ [key]: value } as Record<K, string>)
    : {};

export const cleanSelected = (value: unknown): ConceptSelected | undefined => {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const raw = value as Record<string, unknown>;
  return {
    ...paint("background", raw.background),
    ...paint("borderColor", raw.borderColor),
    ...paint("color", raw.color),
    ...(WEIGHTS.includes(raw.fontWeight as (typeof WEIGHTS)[number])
      ? { fontWeight: raw.fontWeight as ConceptSelected["fontWeight"] }
      : {}),
    look: SELECTED_LOOKS.includes(raw.look as SelectedLook)
      ? (raw.look as SelectedLook)
      : "fill",
  };
};

/** Which segment is selected: a whole number from 0, else the first. */
export const cleanSelectedIndex = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isInteger(value) && value >= 0
    ? Math.min(value, 31)
    : undefined;

/**
 * The selected segment's CSS custom properties, named for the group's class
 * (`--button-group-selected-background` in a kit), so code and the kit's own
 * components read the same values.
 */
export const selectedTokens = (
  selected: ConceptSelected
): [string, string][] => [
  ["selected-background", selected.background ?? "transparent"],
  ["selected-color", selected.color ?? "currentColor"],
  ["selected-border-color", selected.borderColor ?? "transparent"],
  ["selected-font-weight", String(selected.fontWeight ?? 600)],
  ["selected-inset", selected.look === "inset" ? "3px" : "0px"],
];

/**
 * The rule that draws the selected segment, for a selector that reaches it
 * and a var() prefix. "inset" pads the group into a track and rounds the
 * pill inside it; "fill" colors the segment edge to edge.
 */
export const selectedCss = (
  segment: string,
  v: (name: string) => string,
  look: SelectedLook
): string =>
  `${segment} { background: ${v("selected-background")} !important; color: ${v("selected-color")} !important; font-weight: ${v("selected-font-weight")} !important; box-shadow: inset 0 0 0 1px ${v("selected-border-color")}${look === "inset" ? ", 0 1px 2px rgb(0 0 0 / 0.08)" : ""} !important;${look === "inset" ? ` border-radius: calc(${v("radius")} - 2px) !important;` : ""} }`;

/** A button group's selected look and segment, cleaned; others get none. */
export const cleanGroupSelection = (
  kind: string,
  raw: { selected?: unknown; selectedIndex?: unknown }
): { selected?: ConceptSelected; selectedIndex?: number } => {
  const selected =
    kind === "buttonGroup" ? cleanSelected(raw.selected) : undefined;
  if (!selected) {
    return {};
  }
  const selectedIndex = cleanSelectedIndex(raw.selectedIndex);
  return selectedIndex === undefined
    ? { selected }
    : { selected, selectedIndex };
};
