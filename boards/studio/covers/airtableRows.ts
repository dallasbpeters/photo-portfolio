import type { AirtableContent, AirtableRecord } from "../../../config/airtable";
import {
  type CoverColors,
  isCoverColor,
  type NamedColor,
} from "../../../config/coverScene";

/**
 * What a row of an Airtable table is to a cover. A row with a Scene is a whole
 * cover: its words, and its four colors by the names they have in the brand.
 * Any other row is its cells, used one at a time.
 *
 * Fields are found by name, so any table set up like this one works.
 */

export interface RowScene {
  /** Which brand it was written for, as the row says it. */
  brand: string;
  /** The colors' names, or hex values, for the parts the row gives. */
  colors: Partial<Record<keyof CoverColors, string>>;
  /** The scene in a line, to tell rows apart by. */
  idea: string;
  scene: string;
}

const FIELDS = {
  accent: /^accent( colou?r)?$/i,
  brand: /^brand$/i,
  ground: /^(ground|background)( colou?r)?$/i,
  idea: /^(idea|summary)$/i,
  main: /^main( colou?r)?$/i,
  scene: /^(exact )?(scene|prompt)$/i,
  second: /^second(ary)?( colou?r)?$/i,
} as const;

const textAt = (
  { fields }: AirtableContent,
  { values }: AirtableRecord,
  name: RegExp
): string => {
  const field = fields.find((f) => name.test(f.name.trim()));
  const value = field ? values[field.id] : undefined;
  return value?.kind === "text" ? value.text : "";
};

export const sceneOf = (
  content: AirtableContent,
  record: AirtableRecord
): RowScene | null => {
  const at = (name: RegExp) => textAt(content, record, name);
  const scene = at(FIELDS.scene);
  return scene
    ? {
        brand: at(FIELDS.brand),
        colors: {
          accent: at(FIELDS.accent),
          ground: at(FIELDS.ground),
          main: at(FIELDS.main),
          second: at(FIELDS.second),
        },
        idea: at(FIELDS.idea),
        scene,
      }
    : null;
};

const NOT_LETTERS = /[^a-z0-9]/g;

/** "Pretex[t]" and "Pretext" are one brand. */
const plain = (name: string): string =>
  name.toLowerCase().replace(NOT_LETTERS, "");

/** The rows, this brand's first. The rest keep the table's order. */
export const inBrandOrder = (
  content: AirtableContent,
  brand: string
): AirtableRecord[] => {
  const mine = (record: AirtableRecord) =>
    plain(textAt(content, record, FIELDS.brand)) === plain(brand);
  return [
    ...content.records.filter(mine),
    ...content.records.filter((record) => !mine(record)),
  ];
};

/**
 * The colors a row names, as hex. Each name is looked for in the palettes in
 * turn: the brand in use, then the ones close to it. A name found in none is
 * left out, and told.
 */
export const rowColors = (
  names: RowScene["colors"],
  palettes: readonly (readonly NamedColor[])[]
): { colors: Partial<CoverColors>; missing: string[] } => {
  const colors: Partial<CoverColors> = {};
  const missing: string[] = [];
  const known = palettes.flat();
  for (const part of ["main", "second", "accent", "ground"] as const) {
    const name = names[part]?.trim();
    if (!name) {
      continue;
    }
    const found = isCoverColor(name)
      ? name
      : known.find((color) => plain(color.name) === plain(name))?.value;
    if (found && isCoverColor(found)) {
      colors[part] = found;
    } else {
      missing.push(name);
    }
  }
  return { colors, missing };
};
