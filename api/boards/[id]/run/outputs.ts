import { describePalette } from "../../../../config/colorWords.js";
import { slotValueOf } from "../../../../config/componentNodes.js";
import { containedBy, type GraphWire } from "../../../../config/graph.js";
import { BUNDLE_TEXT } from "../../../../config/nodes/bundle.js";
import { clipUrlOf } from "../../../../config/nodes/clip.js";
import { DEFAULT_PLACEHOLDER } from "../../../../config/nodes/iterate.js";
import { HEX_COLOR } from "../../../../config/nodes/palette.js";
import { renderedUrlOf } from "../../../../config/nodes/rendered.js";
import { isRunnableNodeType } from "../../../../config/nodeTypes.js";
import type { BoardItemRow } from "../../../_lib/boards.js";
import { bundleOutputsOf } from "./bundle.js";
import { columnsOf, expandTemplate, LINES, splitValues } from "./expand.js";
import { asObject, listRowsOf, MAX_JOIN_DEPTH, toBox } from "./rows.js";

/**
 * What every item on a board hands to whatever it feeds.
 *
 * The resolver, kept together in one file because it is genuinely one thing:
 * `outputsOf` and `singleOutputOf` call down into the per-node readers, and two
 * of those readers — batch and iterate — call straight back up. Splitting the
 * family along node lines would make that mutual recursion an import cycle,
 * which ES modules permit and then break on load order. The pure string half
 * has no such tie and lives in run/expand.ts.
 *
 * Nothing here spends money or touches the network. Resolving a graph is
 * reading, and it must stay cheap enough to do on every run to decide whether a
 * run is needed at all.
 */

/**
 * Every prompt an Iterate node describes.
 *
 * The template with each value dropped into the placeholder. A value that would
 * produce the same prompt twice is still run twice — repeats in the list are
 * the author's business, not this function's.
 */
const iteratedOutputsOf = (
  row: BoardItemRow,
  rows: BoardItemRow[],
  wires: GraphWire[],
  depth: number
): string[] => {
  if (depth > MAX_JOIN_DEPTH) {
    return [];
  }
  /**
   * Each wire's text kept apart, because each wire fills its own slot.
   *
   * `single` is for the ports that hold one value — the template, and the line
   * appended to each prompt. A wire can carry several (a Palette node set to
   * send one color at a time carries one per swatch), and running them all
   * together into a single field produced a suffix five colors long stuck on
   * the end of every prompt.
   */
  const readPerWire = (port: string, single = false): string[] =>
    wires
      .filter(
        (wire) => wire.targetItemId === row.id && wire.targetPort === port
      )
      .map((wire) => {
        const source = rows.find(
          (candidate) => candidate.id === wire.sourceItemId
        );
        const sent = source
          ? outputsOf(source, rows, wires, depth + 1, wire.sourcePort)
          : [];
        return single ? (sent[0] ?? "") : sent.join("\n");
      })
      .filter((text) => text.trim());

  const config = asObject(row.config);
  // A wire beats the typed field, as a Generate node's prompt does: wiring is
  // the more deliberate act.
  const typedTemplate =
    typeof config.template === "string" ? config.template.trim() : "";
  const template = readPerWire("template", true).at(-1) ?? typedTemplate;
  if (!template) {
    return [];
  }
  const placeholder =
    typeof config.placeholder === "string" && config.placeholder.trim()
      ? config.placeholder.trim()
      : DEFAULT_PLACEHOLDER;

  const wiredLists = readPerWire("values");
  const typedList =
    typeof config.values === "string" && config.values.trim()
      ? [config.values]
      : [];
  const slots = template.split(placeholder).length - 1;
  const lists =
    wiredLists.length > 0
      ? // One wire per slot: the list on the first wire fills the first {}.
        wiredLists
          .map((raw) => splitValues(raw, config.split))
          .filter((list) => list.length > 0)
      : columnsOf(typedList[0] ?? "", slots, config.split);

  // Appended per prompt rather than once for all of them. A Palette node
  // sending one color at a time carries a list, and the point of that list is
  // that each prompt gets a different one — a single suffix repeated would be
  // the "together" mode with extra steps. A shorter list cycles, as everywhere
  // else here.
  const suffixes = readPerWire("suffix");
  const prompts = expandTemplate(template, placeholder, lists);
  if (suffixes.length === 0) {
    return prompts;
  }
  const parts = suffixes
    .flatMap((text) => text.split(LINES))
    .filter((t) => t.trim());
  return prompts.map(
    (prompt, index) => `${prompt}, ${parts[index % parts.length]?.trim() ?? ""}`
  );
};

/**
 * A palette node's line of text. Written as a sentence containing the hex
 * codes, the one shape that serves both mechanisms: a model that can only be
 * asked reads it as English, and Ideogram v3 has the codes lifted back out.
 */
export const paletteTextOf = (
  config: Record<string, unknown>
): string | null => {
  const raw = typeof config.colors === "string" ? config.colors : "";
  const colors = raw.match(HEX_COLOR);
  if (!colors || colors.length === 0) {
    return null;
  }
  const strict = config.strictness === "mostly" ? "predominantly" : "only";
  // Described rather than listed as hex, for the reason kitPromptText gives: a
  // model that letters well draws `#2e84f5` onto the picture. The exact values
  // still travel to `color_palette` where an endpoint accepts one.
  const said = describePalette(colors);
  return said ? `using ${strict} these colors: ${said}` : null;
};

/**
 * Every exact color feeding a node, from a Brand or a Palette wired into it.
 *
 * Read off the wires the way elementStyleOf is, by target and ignoring the port.
 * These are the values for `color_palette` — the one place a palette is honoured
 * exactly rather than described — so they stay hex all the way through while the
 * prompt talks in words.
 */
/** The exact colors one upstream node carries, in the order it holds them. */
const sourceHexesOf = (source: BoardItemRow): string[] => {
  const config = asObject(source.config);
  // A Brand node: the resolved kit's palette, folded on by withBrandKits.
  if (source.node_type === "brand" && Array.isArray(config.brandPalette)) {
    return config.brandPalette.filter(
      (value): value is string => typeof value === "string"
    );
  }
  // A Palette node: the colors typed on it.
  if (source.node_type === "palette" && typeof config.colors === "string") {
    return config.colors.match(HEX_COLOR) ?? [];
  }
  return [];
};

export const paletteHexesOf = (
  itemId: string,
  rows: BoardItemRow[],
  wires: GraphWire[]
): string[] => {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const found: string[] = [];
  for (const wire of wires) {
    if (wire.targetItemId !== itemId) {
      continue;
    }
    const source = byId.get(wire.sourceItemId);
    for (const value of source ? sourceHexesOf(source) : []) {
      if (!found.includes(value)) {
        found.push(value);
      }
    }
  }
  return found;
};

/**
 * What a palette sends: one constraint, or one color at a time. Separately is
 * what lets an Iterate node work through a palette —
 * a slot filled with each color in turn, one image per color — rather than
 * every color being pressed into a single image.
 */
const paletteOutputsOf = (config: Record<string, unknown>): string[] => {
  if (config.output !== "one at a time") {
    const line = paletteTextOf(config);
    return line ? [line] : [];
  }
  const raw = typeof config.colors === "string" ? config.colors : "";
  const strict = config.strictness === "mostly" ? "predominantly" : "only";
  // Each color as an instruction rather than as a bare code. "#5ccde9" on the
  // end of a prompt is a string a model has to guess the meaning of; "using
  // only this color: #5ccde9" says what to do with it, and reads the same way
  // as the together form so switching between them changes the number of
  // prompts rather than their grammar.
  return (raw.match(HEX_COLOR) ?? []).map(
    (hex) => `using ${strict} this color: ${hex}`
  );
};

/**
 * Everything wired into a Batch node, flattened in wire order. Recurses through
 * outputsOf rather than singleOutputOf, so a frame contributes all its pictures
 * rather than only its first — the whole point of putting one there.
 */
const batchOutputsOf = (
  row: BoardItemRow,
  rows: BoardItemRow[],
  wires: GraphWire[],
  depth: number
): string[] => {
  if (depth > MAX_JOIN_DEPTH) {
    return [];
  }
  const all = wires
    .filter(
      (wire) => wire.targetItemId === row.id && wire.targetPort === "image"
    )
    .flatMap((wire) => {
      const source = rows.find(
        (candidate) => candidate.id === wire.sourceItemId
      );
      return source
        ? outputsOf(source, rows, wires, depth + 1, wire.sourcePort)
        : [];
    });
  // Struck off by address rather than by position: a batch resolves fresh
  // every run, so an index would come to mean a different picture as soon as
  // anything upstream changed.
  const config = asObject(row.config);
  const excluded = new Set(
    Array.isArray(config.excluded)
      ? (config.excluded as unknown[]).filter(
          (url): url is string => typeof url === "string"
        )
      : []
  );
  const kept = all.filter((url) => !excluded.has(url));
  // "Only the first N", so a frame of forty can be tried three at a time
  // before committing to the rest. Zero means all of them.
  const raw = Number(config.limit);
  const limit = Number.isFinite(raw) ? Math.trunc(raw) : 0;
  return limit > 0 ? kept.slice(0, limit) : kept;
};

/**
 * A Combine node's value: whatever feeds it, joined. Its output is a function
 * of its inputs rather than of anything stored on it — unlike a Prompt node —
 * so it is computed on every read. The depth limit is a backstop only:
 * hasCycle already refuses a graph that loops.
 */
const joinedOutputOf = (
  row: BoardItemRow,
  rows: BoardItemRow[],
  wires: GraphWire[],
  depth: number
): string | null => {
  if (depth > MAX_JOIN_DEPTH) {
    return null;
  }
  const parts = wires
    .filter(
      (wire) => wire.targetItemId === row.id && wire.targetPort === "text"
    )
    .map((wire) => {
      const source = rows.find(
        (candidate) => candidate.id === wire.sourceItemId
      );
      return source
        ? singleOutputOf(source, rows, wires, depth + 1, wire.sourcePort)
        : null;
    })
    .filter((part): part is string => Boolean(part?.trim()));
  if (parts.length === 0) {
    return null;
  }
  const { separator } = asObject(row.config);
  return parts.join(typeof separator === "string" ? separator : ", ");
};

/** The newest picture a run or an edit stored on a row, if there is one. */
const storedImageOf = (row: BoardItemRow): string | null => {
  const result = asObject(row.result);
  return typeof result.url === "string" && result.url ? result.url : null;
};

/**
 * A value read off a node's own settings. Blank is absent: an empty field
 * leaves the wire silent rather than joining an empty string into a prompt.
 */
const settingTextOf = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value : null;

/**
 * What a node that has run hands over.
 *
 * Words if it produced words, otherwise the picture: the version the author
 * picked, or failing that the newest one. Choosing a version is choosing the
 * node's output, not merely what it displays.
 */
const resultOutputOf = (row: BoardItemRow): string | null => {
  const result = asObject(row.result);
  // A node that produced words hands the words along. The port type decides
  // what a string means, so text and a URL travel the same way.
  if (typeof result.text === "string" && result.text.trim()) {
    return result.text;
  }
  const history = Array.isArray(result.history)
    ? (result.history as { url?: string }[])
    : [];
  const { selectedVersion } = asObject(row.config);
  const selected = Number(selectedVersion);
  const chosen = Number.isFinite(selected) ? history[selected]?.url : undefined;
  if (typeof chosen === "string") {
    return chosen;
  }
  return typeof result.url === "string" ? result.url : null;
};

/**
 * What an item hands to whatever it feeds.
 *
 * A photograph resolves through its join rather than a stored copy, so
 * re-uploading it keeps the graph correct — the same reasoning rowToItemDto
 * already applies for display.
 */
export const singleOutputOf = (
  row: BoardItemRow,
  rows: BoardItemRow[],
  wires: GraphWire[],
  depth = 0,
  /** Which output the wire left from; only a Bundle has more than one. */
  port?: string
): string | null => {
  // A Bundle's text arrives joined, as a Combine node's does; its pictures and
  // clips arrive one at a time through outputsOf, which keeps them apart.
  // A kit node sends what was set on the slot the wire leaves.
  if (row.kind === "component") {
    return slotValueOf(row.config, port);
  }
  if (row.node_type === "bundle") {
    const sent = bundleOutputsOf(row, rows, wires, depth, port, outputsOf);
    return port === BUNDLE_TEXT ? sent.join("\n") || null : (sent[0] ?? null);
  }
  if (row.node_type === "join") {
    return joinedOutputOf(row, rows, wires, depth);
  }
  if (row.node_type === "palette") {
    return paletteTextOf(asObject(row.config));
  }
  /*
   * A picture that has been worked on hands over the work, not the original.
   *
   * An edit — by hand, by a tool, or through Affinity — is written back as a
   * new version on `result`, exactly as a generation is. Reading `photo_url`
   * first meant a photograph that had been rotated, retouched or masked sent
   * its untouched original down every wire, while the canvas beside it drew the
   * edit. The same precedence ItemMedia uses, and it has to be the same.
   */
  if (row.kind === "photo") {
    return storedImageOf(row) ?? row.photo_url ?? null;
  }
  if (row.kind === "reference") {
    return storedImageOf(row) ?? row.image_url;
  }
  if (row.kind === "note" || row.kind === "text") {
    return row.body;
  }
  // An element hands over its key image — one wire, one job. Resolved onto the
  // row by withElements. Its words travel too, but not through here: see
  // elementTextOf, which reads them off the same wire.
  if (row.node_type === "element") {
    return row.image_url;
  }
  /*
   * A Brand node hands over the kit as prompt material.
   *
   * Read from `brandText`, which withBrandKits resolved from the library before
   * the walk began — never from the node's own config, which holds only an id.
   * Empty means no kit chosen, or a kit since deleted; both contribute nothing
   * rather than a stale brand, and returning null keeps the wire silent instead
   * of joining an empty string into somebody's prompt.
   */
  if (row.node_type === "brand") {
    return settingTextOf(asObject(row.config).brandText);
  }
  // A source node produces its value without ever running, so it is read from
  // its settings rather than from a result it will never have.
  if (!isRunnableNodeType(row.node_type)) {
    const config = asObject(row.config);
    return settingTextOf(config.text ?? config.prompt);
  }
  // A node the browser renders hands over its render as soon as the flush
  // has written it — before its own run has stored a result — so the node it
  // feeds can run in the same pass. See config/nodes/rendered.ts.
  const rendered = renderedUrlOf(row.node_type, asObject(row.config));
  if (rendered) {
    return rendered;
  }
  // Everything left is a node that runs, so what it hands over is whatever the
  // run left on it.
  return resultOutputOf(row);
};

/**
 * Everything an item hands downstream.
 *
 * A list rather than one value, because a frame emits every image sitting on
 * it — one wire out of a frame is a dozen jobs. Everything else contributes at
 * most one, so the list is how both fit the same wire.
 */
export const outputsOf = (
  row: BoardItemRow,
  rows: BoardItemRow[],
  wires: GraphWire[],
  depth = 0,
  /** Which output the wire left from; only a Bundle has more than one. */
  port?: string
): string[] => {
  if (row.node_type === "bundle") {
    return bundleOutputsOf(row, rows, wires, depth, port, outputsOf);
  }
  // A Batch node is a window onto its inputs: everything wired into it, in
  // wire order, passed straight through. Plural like a frame, and for the same
  // reason — one wire out of it is many runs.
  if (row.node_type === "batch") {
    return batchOutputsOf(row, rows, wires, depth);
  }
  // The two nodes whose output is plural by design.
  if (row.node_type === "iterate") {
    return iteratedOutputsOf(row, rows, wires, depth);
  }
  // A List hands over exactly what is written on it, one row at a time. The
  // rows are the node's whole value, so nothing is computed and nothing is
  // read from upstream — filling it from a wire is an edit, made once, not a
  // resolution performed on every read.
  if (row.node_type === "list") {
    return listRowsOf(asObject(row.config).items);
  }
  if (row.node_type === "palette") {
    return paletteOutputsOf(asObject(row.config));
  }
  // A Clip hands on its file. Mirrors outputClipsOf on the canvas.
  if (row.node_type === "clip") {
    const clip = clipUrlOf(row.config);
    return clip ? [clip] : [];
  }
  if (row.kind === "component") {
    const sent = slotValueOf(row.config, port);
    return sent ? [sent] : [];
  }
  if (row.kind !== "frame") {
    const single = singleOutputOf(row, rows, wires);
    return single ? [single] : [];
  }
  // A designed frame is handed over flattened: the browser draws it before
  // the run (src/boards/io/frameRender.ts) and keeps it on the frame.
  const render = asObject(row.config).renderUrl;
  if (typeof render === "string" && render) {
    return [render];
  }
  // Resolved exactly as the canvas resolves it: see containedBy.
  return containedBy(toBox(row), rows.map(toBox))
    .map((box) => rows.find((candidate) => candidate.id === box.id))
    .map((contained) =>
      contained ? singleOutputOf(contained, rows, wires) : null
    )
    .filter((url): url is string => url !== null);
};
