/**
 * A text layer a visitor may change on a published board (the board's edit
 * password, api/_lib/boardVisitorEdit.ts): marked in the frame editor with
 * "Visitors can edit", which keeps a name for the field in the layer's
 * config. Shared by the editor, the visitor's panel and the server, so all
 * three agree on what is open.
 */

/** The change a visitor sends for a text layer's words. */
export const TEXT_FIELD = "body";

const MAX_LABEL = 40;
const SPACES = /\s+/;

const bag = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null;

export const isVisitorText = (item: {
  config?: unknown;
  kind: string;
}): boolean =>
  (item.kind === "text" || item.kind === "note") &&
  bag(item.config)?.visitorEdit === true;

/** The field's name: as kept when it was opened, else the first words. */
export const visitorLabelOf = (item: {
  body?: string | null;
  config?: unknown;
}): string => {
  const kept = bag(item.config)?.visitorLabel;
  if (typeof kept === "string" && kept.trim()) {
    return kept.trim().slice(0, MAX_LABEL);
  }
  const words = (item.body ?? "").trim().split(SPACES).slice(0, 4).join(" ");
  return words.slice(0, MAX_LABEL) || "Text";
};

/** A layer's config with visitor editing turned on or off. */
export const withVisitorText = (
  item: { body?: string | null; config?: unknown },
  on: boolean
): Record<string, unknown> => {
  const {
    visitorEdit: _on,
    visitorLabel: _label,
    ...rest
  } = bag(item.config) ?? {};
  return on
    ? { ...rest, visitorEdit: true, visitorLabel: visitorLabelOf(item) }
    : rest;
};

/**
 * The layers with every text that has words opened to change. A slide deck
 * is its client's to reword, as a social post is, so the studio opens
 * nothing by hand; a layer already opened keeps the name it was given.
 */
export const withAllTextOpen = <
  T extends { body?: string | null; config?: unknown; kind: string },
>(
  items: T[]
): T[] =>
  items.map((item) => {
    const isWords =
      (item.kind === "text" || item.kind === "note") &&
      Boolean(item.body?.trim());
    return isWords && !isVisitorText(item)
      ? { ...item, config: withVisitorText(item, true) }
      : item;
  });
