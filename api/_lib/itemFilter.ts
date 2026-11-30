/**
 * A picture's live filter (src/boards/filters/filterModel.ts), as the board
 * save keeps it in `config.filter`: which filter, its strength, the controls
 * changed from it, and, for a filter the owner saved, its own definition.
 *
 * Checked and bounded like every other key the save keeps. The filter is
 * only ever drawn in the browser; it is never handed to a model. Without
 * this the save dropped it, so a filter showed on the canvas that set it and
 * nowhere else: not on reload, not on the brand guide, not on a shared board.
 */

const ID = /^[\w:.-]{1,80}$/;
const KEY = /^[\w-]{1,60}$/;
const MAX_VALUES = 40;
const MAX_TEXT = 60;
/** A saved filter's definition: a few effects with their settings. */
const MAX_CUSTOM_BYTES = 32_000;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** The controls changed from the filter's own: plain values only. */
const valuesOf = (raw: unknown): Record<string, number | string | boolean> => {
  const values: Record<string, number | string | boolean> = {};
  if (!isRecord(raw)) {
    return values;
  }
  for (const [key, value] of Object.entries(raw).slice(0, MAX_VALUES)) {
    if (!KEY.test(key)) {
      continue;
    }
    if (typeof value === "number" && Number.isFinite(value)) {
      values[key] = value;
    } else if (typeof value === "boolean") {
      values[key] = value;
    } else if (typeof value === "string" && value.length <= MAX_TEXT) {
      values[key] = value;
    }
  }
  return values;
};

/** A saved filter's definition, when it has the shape of one and is small. */
const customOf = (raw: unknown): Record<string, unknown> | null => {
  if (
    !(
      isRecord(raw) &&
      typeof raw.id === "string" &&
      ID.test(raw.id) &&
      Array.isArray(raw.effects) &&
      Array.isArray(raw.controls)
    )
  ) {
    return null;
  }
  const json = JSON.stringify(raw);
  return json.length <= MAX_CUSTOM_BYTES
    ? (JSON.parse(json) as Record<string, unknown>)
    : null;
};

export const parseItemFilter = (
  raw: unknown
): Record<string, unknown> | null => {
  if (!(isRecord(raw) && typeof raw.id === "string" && ID.test(raw.id))) {
    return null;
  }
  const custom = customOf(raw.custom);
  const mix =
    typeof raw.mix === "number" && Number.isFinite(raw.mix)
      ? Math.min(1, Math.max(0, raw.mix))
      : null;
  return {
    id: raw.id,
    values: valuesOf(raw.values),
    ...(mix === null ? {} : { mix }),
    ...(custom ? { custom } : {}),
  };
};
