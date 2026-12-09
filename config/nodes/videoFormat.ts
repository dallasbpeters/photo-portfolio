import type { SettingDef } from "../nodeTypes.js";
import { FAL_PARAM_SUPPORT } from "./falParams.generated.js";

/**
 * A Video node's shape (aspect_ratio) and quality (resolution), offered as
 * the chosen endpoint declares them in its own schema
 * (falParams.generated.ts), and sent only where it takes them with that
 * value: fal validates strictly and bills first, so an unknown field or
 * value is a 422 on a paid request. A model that takes neither shows
 * neither; an image-to-video one often has no shape, because the clip
 * follows its start frame.
 */

export type VideoFormatField = "aspect_ratio" | "resolution";

/** Where each field is kept on the node. */
const KEY: Record<VideoFormatField, string> = {
  aspect_ratio: "aspect",
  resolution: "resolution",
};

const AUTO = "auto";

/** The values this endpoint takes for the field, or null for none. */
export const videoFormatOptions = (
  model: string,
  field: VideoFormatField
): string[] | null => {
  const values = (FAL_PARAM_SUPPORT[model]?.[field] ?? []).filter(
    (v) => v !== AUTO
  );
  return values.length > 0 ? [...values] : null;
};

/** Every value any endpoint takes: what a saved node may hold. */
const everyValue = (field: VideoFormatField): string[] => [
  AUTO,
  ...[
    ...new Set(
      Object.values(FAL_PARAM_SUPPORT).flatMap((table) => table[field] ?? [])
    ),
  ]
    .filter((v) => v !== AUTO)
    .sort(),
];

const ASPECT_WORDS: Record<string, string> = {
  "1:1": "1:1 · square",
  "4:5": "4:5 · feed portrait",
  "9:16": "9:16 · vertical (TikTok, Stories, Reels)",
  "16:9": "16:9 · wide",
  auto: "Model's choice",
};

export const VIDEO_ASPECT: SettingDef = {
  default: AUTO,
  key: KEY.aspect_ratio,
  kind: "select",
  label: "Format",
  optionLabels: ASPECT_WORDS,
  options: everyValue("aspect_ratio"),
};

export const VIDEO_RESOLUTION: SettingDef = {
  default: AUTO,
  key: KEY.resolution,
  kind: "select",
  label: "Quality",
  optionLabels: { auto: "Model's choice" },
  options: everyValue("resolution"),
};

/** The node's choices as body fields, only where this endpoint takes them. */
export const videoFormatFields = (
  model: string,
  chosen: { aspect?: unknown; resolution?: unknown }
): Record<string, string> => {
  const fields: Record<string, string> = {};
  const pairs: [VideoFormatField, unknown][] = [
    ["aspect_ratio", chosen.aspect],
    ["resolution", chosen.resolution],
  ];
  for (const [field, value] of pairs) {
    if (
      typeof value === "string" &&
      value !== AUTO &&
      videoFormatOptions(model, field)?.includes(value)
    ) {
      fields[field] = value;
    }
  }
  return fields;
};
