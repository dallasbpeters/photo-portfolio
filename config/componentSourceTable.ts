import { escapeJsx, iconSvgJsx, type Markup } from "./componentSourceParts.js";
import { shadowCss } from "./conceptShadow.js";
import {
  type ConceptCellLook,
  type ConceptTable,
  type ConceptTableColumn,
  chipsOf,
  DEFAULT_BORDERS,
  progressLabelOf,
  progressOf,
  tableOf,
} from "./conceptTable.js";
import { type ReviewConceptElement, splitCardText } from "./reviewConcept.js";
import { cellColumn, progressCellBar } from "./tableCellStyles.js";
import { tableItemIcon } from "./tableItemIcons.js";

/**
 * A table for componentSource, drawn as the app draws one
 * (src/components/review/ConceptTablePreview): each column's cells by their
 * type — tags, chips, buttons, two-line text, progress — in the column's
 * color, or in the brand kit badge or button style the column follows.
 *
 * In a body `@@` stands for the block's class; in CSS `&` does.
 */

/** Rows a copied table carries as its sample. */
const SAMPLE_ROWS = 3;

const DEFAULT_LINE = "color-mix(in srgb, currentColor 14%, transparent)";

const tintOf = (column: ConceptTableColumn): string =>
  column.look?.color ?? column.color ?? "currentColor";

/** A kit style's look on a tag, chip or button: only what it sets. */
const lookCss = (look: ConceptCellLook): string =>
  [
    look.background && `background: ${look.background};`,
    look.borderColor
      ? `border: ${look.borderWidth ?? 1}px solid ${look.borderColor};`
      : look.borderWidth === 0 && "border: none;",
    look.radius !== undefined && `border-radius: ${look.radius}px;`,
    look.shadow && `box-shadow: ${shadowCss(look.shadow)};`,
    look.color && `color: ${look.color};`,
    look.fontSize !== undefined && `font-size: ${look.fontSize}px;`,
    look.fontWeight !== undefined && `font-weight: ${look.fontWeight};`,
    look.lineHeight !== undefined && `line-height: ${look.lineHeight};`,
    look.paddingY !== undefined && `padding-block: ${look.paddingY}px;`,
    look.paddingX !== undefined && `padding-inline: ${look.paddingX}px;`,
  ]
    .filter(Boolean)
    .join(" ");

const cellOf = (
  column: ConceptTableColumn,
  value: string,
  row: number,
  icons: ConceptTable["icons"]
): string => {
  const first = tableItemIcon(column, row, "start", icons);
  const last = tableItemIcon(column, row, "end", icons);
  const size = column.look?.iconSize ?? 16;
  const start = iconSvgJsx(first?.svg, size);
  const end = iconSvgJsx(last?.svg, size);
  const label = (text: string) =>
    start || end
      ? `<span className="@@__item-label">${start || ""}${escapeJsx(text)}${end || ""}</span>`
      : escapeJsx(text);
  switch (column.kind) {
    case "stacked": {
      const { body, title } = splitCardText(value);
      return `<span className="@@__stack"><span>${label(title)}</span>${body ? `<small>${escapeJsx(body)}</small>` : ""}</span>`;
    }
    case "tag":
      return value ? `<span className="@@__tag">${label(value)}</span>` : "";
    case "chips":
      return `<span className="@@__chips">${chipsOf(value)
        .map((chip) => `<span className="@@__chip">${label(chip)}</span>`)
        .join("")}</span>`;
    case "button":
      return value || start || end
        ? `<button className="@@__button" type="button"${value ? "" : ` aria-label={${JSON.stringify(column.label || first?.name || last?.name || "Action")}}`} data-style="${column.buttonStyle ?? "solid"}">${label(value)}</button>`
        : "";
    case "icon":
      return iconSvgJsx(icons?.[value], column.look?.fontSize ?? 20);
    case "progress": {
      const percent = Math.round(progressOf(value));
      const description = progressLabelOf(value);
      return `<span className="@@__progress"><span className="@@__progress-head"><span>${label(description)}</span>${column.look?.showValue === false ? "" : `<small>${percent}%</small>`}</span><span className="@@__bar" role="progressbar" aria-label=${JSON.stringify(description || `${percent}%`)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={${percent}}><span style={{ inlineSize: "${percent}%" }} /></span></span>`;
    }
    default:
      return label(value);
  }
};

/** The app's table CSS, under the block's class. */
const TABLE_CSS = `& { width: 100%; border-spacing: 0; border-collapse: separate; padding: 0; contain: paint; }
&__item-label { display: inline-flex; gap: 0.35em; align-items: center; }
&__item-label svg { flex: none; width: 1em; height: 1em; }
& th, & td { padding: 8px 12px; vertical-align: middle; text-align: start; }
& th { font-size: 0.85em; font-weight: 600; color: var(--&-head-color, color-mix(in srgb, currentColor 65%, transparent)); }
& thead { background: var(--&-head-background, transparent); }
&__stack { display: grid; gap: 0.15em; }
&__stack > small { font-size: 0.85em; color: color-mix(in srgb, currentColor 72%, transparent); }
&__tag, &__chip { display: inline-flex; align-items: center; padding: 0.15em 0.6em; font-size: 0.8em; font-weight: 600; line-height: 1.4; color: var(--&-tint); white-space: nowrap; border-radius: 999px; }
&__tag { background: color-mix(in srgb, var(--&-tint) 16%, transparent); }
&__chip { border: 1px solid color-mix(in srgb, var(--&-tint) 40%, transparent); }
&__chips { display: inline-flex; flex-wrap: wrap; gap: 0.35em; }
&__button { display: inline-flex; align-items: center; padding: 0.35em 0.9em; font: inherit; font-size: 0.85em; font-weight: 600; line-height: 1.3; white-space: nowrap; cursor: pointer; border: 1px solid var(--&-tint); border-radius: 0.4em; }
&__button[data-style="solid"] { color: #fff; background: var(--&-tint); }
&__button[data-style="outline"] { color: var(--&-tint); background: transparent; }
&__progress { display: flex; flex-direction: column; gap: 0.35em; width: 100%; min-inline-size: 8rem; }
&__progress small { font-size: inherit; font-variant-numeric: tabular-nums; }
&__progress-head { display: flex; gap: 1em; justify-content: space-between; }
&__bar { display: block; block-size: 6px; overflow: hidden; background: color-mix(in srgb, currentColor 12%, transparent); border-radius: 999px; }
&__bar > span { display: block; block-size: 100%; background: var(--&-tint); border-radius: inherit; }`;

/** Lines between rows, around every cell, or none; and the outline. */
const linesCss = (el: ReviewConceptElement): string => {
  const borders = tableOf(el).borders ?? DEFAULT_BORDERS;
  const line = `${borders.width}px solid ${borders.color ?? DEFAULT_LINE}`;
  const rules: string[] = [];
  if (borders.lines === "rows") {
    rules.push(`& th, & td { border-bottom: ${line}; }`);
  } else if (borders.lines === "grid") {
    rules.push(
      `& th, & td { border-block-end: ${line}; border-inline-end: ${line}; }`,
      `& th:first-child, & td:first-child { border-inline-start: ${line}; }`,
      `& thead th { border-block-start: ${line}; }`
    );
  }
  if (borders.outline) {
    rules.push(`& { outline: ${line}; outline-offset: -${borders.width}px; }`);
  }
  return rules.join("\n");
};

/** Each tinted column's color, and its kit style's look on its cells. */
function cellRules(column: ConceptTableColumn, cell: string) {
  const rules = [`${cell} { --&-tint: ${tintOf(column)}; }`];
  if (column.kind === "icon") {
    rules.push(`${cell} > svg { color: ${tintOf(column)}; }`);
  }
  if (column.look?.iconSize || column.look?.iconColor) {
    const size = column.look.iconSize ? `${column.look.iconSize}px` : "1em";
    rules.push(
      `${cell} &__item-label svg { width: ${size}; height: ${size}; color: ${column.look.iconColor ?? "inherit"}; }`
    );
  }
  const look = column.look ? lookCss(column.look) : "";
  if (look) {
    if (column.kind === "text" || column.kind === "stacked") {
      rules.push(`${cell} { ${look} }`);
    } else {
      rules.push(
        `${cell} :is(&__tag, &__chip, &__button, &__progress) { ${look} }`
      );
    }
  }
  if (column.kind === "progress") {
    const bar = progressCellBar(column);
    rules.push(
      `${cell} &__progress { background: transparent; border-radius: 0; }`,
      `${cell} &__bar { block-size: ${bar.height}px; border-radius: ${bar.radius}px; background: ${bar.track}; }`,
      `${cell} &__bar > span { background: ${bar.color}; }`
    );
  }
  return rules;
}

function columnsCss(table: ConceptTable) {
  return table.columns
    .flatMap((column, index) => {
      const td = `td:nth-child(${index + 1})`;
      if (!(column.cells && Object.keys(column.cells).length)) {
        return cellRules(column, `& ${td}`);
      }
      return table.rows.slice(0, SAMPLE_ROWS).flatMap((_, row) => {
        const selector = `& tbody > tr:nth-child(${row + 1}) > ${td}`;
        const rules = cellRules(cellColumn(column, row), selector);
        const box = column.cells?.[row]?.box;
        if (box) {
          rules.push(`${selector} { ${lookCss(box)} }`);
        }
        return rules;
      });
    })
    .join("\n");
}

export const tableMarkup = (el: ReviewConceptElement): Markup => {
  const table = tableOf(el);
  const head = table.columns
    .map((column) => `    <th scope="col">${escapeJsx(column.label)}</th>`)
    .join("\n");
  const rows = table.rows
    .slice(0, SAMPLE_ROWS)
    .map(
      (row, rowIndex) =>
        `  <tr>\n${table.columns
          .map(
            (column, i) =>
              `    <td>${cellOf(cellColumn(column, rowIndex), row[i] ?? "", rowIndex, table.icons)}</td>`
          )
          .join("\n")}\n  </tr>`
    )
    .join("\n");
  return {
    body: `<thead>\n  <tr>\n${head}\n  </tr>\n</thead>\n<tbody>\n${rows}\n</tbody>`,
    css: [
      TABLE_CSS,
      linesCss(el),
      columnsCss(table),
      "& > tbody > tr:last-child > td { border-block-end: 0 !important; }",
    ]
      .filter(Boolean)
      .join("\n"),
    tag: "table",
    tokens: [
      ["padding", "0"],
      ...(table.header?.background
        ? ([["head-background", table.header.background]] as [string, string][])
        : []),
      ...(table.header?.color
        ? ([["head-color", table.header.color]] as [string, string][])
        : []),
    ],
  };
};
