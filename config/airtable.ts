/**
 * Client content from the studio's Airtable (api/_lib/airtable.ts): a brand
 * kit points at one table, and its rows fill text and picture layers.
 */

export interface AirtableBase {
  id: string;
  name: string;
}

export interface AirtableField {
  id: string;
  name: string;
  type: string;
}

export interface AirtableTable {
  fields: AirtableField[];
  id: string;
  name: string;
  primaryFieldId: string;
}

/** A cell, as a layer can use it. A picture's preview expires in hours. */
export type AirtableValue =
  | { kind: "picture"; pictureId: string; preview: string }
  | { kind: "text"; text: string };

export interface AirtableRecord {
  id: string;
  /** By field id. Empty cells are left out. */
  values: Record<string, AirtableValue>;
}

/** The kit's table, as the panel shows it. */
export interface KitAirtable {
  baseId: string;
  label: string;
  tableId: string;
}

export interface AirtableContent {
  fields: AirtableField[];
  primaryFieldId: string;
  records: AirtableRecord[];
}

/** What a row is called: its primary field. */
export const rowTitle = (
  { primaryFieldId }: AirtableContent,
  { values }: AirtableRecord
): string => {
  const primary = values[primaryFieldId];
  return primary?.kind === "text" ? primary.text : "Untitled row";
};

/** A layer filled from a cell (config.airtable). */
export interface AirtableLink {
  fieldId: string;
  kitId: string;
  /** For a picture: the one copied to Blob, so a new one is copied again. */
  pictureId?: string;
  recordId: string;
}

export const airtableLinkOf = (config: unknown): AirtableLink | null => {
  const link = (config as { airtable?: unknown } | null)?.airtable;
  if (
    link &&
    typeof link === "object" &&
    "fieldId" in link &&
    "kitId" in link &&
    "recordId" in link &&
    typeof link.fieldId === "string" &&
    typeof link.kitId === "string" &&
    typeof link.recordId === "string"
  ) {
    const picture = (link as { pictureId?: unknown }).pictureId;
    return {
      fieldId: link.fieldId,
      kitId: link.kitId,
      recordId: link.recordId,
      ...(typeof picture === "string" ? { pictureId: picture } : {}),
    };
  }
  return null;
};
