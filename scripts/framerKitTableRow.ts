/**
 * A kit table, one row at a time, for a CMS Collection List.
 *
 * The whole table takes its rows from a list in the panel, and Framer cannot
 * fill a list from CMS fields. So the table file also exports a row: a
 * Header goes above the Collection List, a Row is each item, with each
 * cell a text control a CMS field can fill. Rows given the same Widths line
 * up, as a table's rows do.
 */

const ROOT_STYLE = /<table\b[^>]*?style=\{sx\((STYLES\.\w+)/;
const ROOT_CLASS =
  /<table\b[^>]*?className=\{className \? `([\w-]+) \$\{className\}`/;
const STRING_CONTROL = "{ type: ControlType.String, ";

export interface RowInput {
  /** The table's code, as drawn from its props. */
  code: string;
  /** How many columns it has. */
  count: number;
  /** Each column's text control, one per column. */
  fields: string[];
  /** The header row's and header cell's attributes. */
  head: { cell: string; row: string };
  /** The column headings. */
  labels: string[];
  /** The last sample row's index: its cells have no line under them. */
  last: number;
  /** The table component's name. */
  name: string;
  /** The first sample row's words, by cell. */
  start: Record<string, string>;
}

/** The row component's code, or "" when the table's root cannot be read. */
export const tableRow = (input: RowInput): string => {
  const { code, count, fields, head, labels, last, name, start } = input;
  const rootStyle = ROOT_STYLE.exec(code)?.[1];
  if (!rootStyle) {
    return "";
  }
  const rootClass = ROOT_CLASS.exec(code)?.[1] ?? "";
  const cellNames = labels.map((_, c) => `props.c${c + 1}`).join(", ");
  const controls = fields.map((field, c) => {
    const key = `c${c + 1}`;
    const sample = JSON.stringify(start[key] ?? "");
    return `    ${field.replace(STRING_CONTROL, `${STRING_CONTROL}defaultValue: ${sample}, `)},`;
  });
  return `// Where a row's table has a border, a corner or a shadow: only the outside edges do.
const TABLE_ROW_EDGES: Record<string, any> = {
  Header: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderBottomWidth: 0, clipPath: "inset(-24px -24px 0 -24px)" },
  Row: { borderRadius: 0, borderTopWidth: 0, borderBottomWidth: 0, clipPath: "inset(0 -24px)" },
  "Last row": { borderTopLeftRadius: 0, borderTopRightRadius: 0, borderTopWidth: 0, clipPath: "inset(0 -24px -24px -24px)" },
};

function ${name}Row({ part = "Row", cells, widths = "" }: { part?: string; cells: string[]; widths?: string }) {
  const { tableStyles, tableCells } = tableParts();
  const kit = React.useContext(KitOverride);
  const shares = widths.split(/[\\s,]+/).map(Number).filter((share) => share > 0);
  const total = shares.length === ${count} ? shares.reduce((sum, share) => sum + share, 0) : 0;
  const from = part === "Last row" ? ${last} : 0;
  return (
    <table className=${JSON.stringify(rootClass)} style={sx(${rootStyle}, { tableLayout: "fixed" }, TABLE_ROW_EDGES[part] ?? TABLE_ROW_EDGES.Row, kit.style)} {...kit.attrs}>
      <colgroup>{cells.map((_v, c) => <col key={c} style={{ width: total ? (shares[c] / total) * 100 + "%" : 100 / ${count} + "%" }} />)}</colgroup>
      {part === "Header" ? (
        <thead${head.row}><tr>{cells.map((label, c) => <th key={c} scope="col"${head.cell}>{label}</th>)}</tr></thead>
      ) : (
        <tbody><tr>{cells.map((v, c) => <td key={c} style={tableStyles[from][c]}>{tableCells[c](v, from)}</td>)}</tr></tbody>
      )}
    </table>
  );
}

/**
 * One row of the table, for a CMS Collection List.
 *
 * @framerIntrinsicWidth 640
 * @framerIntrinsicHeight 44
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight auto
 */
export function ${name}RowFramer(props: any) {
    const cells = [${cellNames}].map((v: any) => (v === undefined || v === null ? "" : String(v)))
    return (
        <KitOverride.Provider value={{ attrs: {}, hover: {}, style: { ...props.style } }}>
            {KIT_CSS.trim() ? <style>{KIT_CSS}</style> : null}
            <${name}Row part={props.part} widths={props.widths} cells={cells} />
        </KitOverride.Provider>
    )
}

addPropertyControls(${name}RowFramer, {
    part: { type: ControlType.Enum, title: "Part", options: ["Header", "Row", "Last row"], optionTitles: ["Header", "Row", "Last row"], defaultValue: "Row", description: "Header goes above the Collection List, Row is each item, Last row closes the table." },
    widths: { type: ControlType.String, title: "Widths", defaultValue: "", placeholder: ${JSON.stringify(labels.map(() => "1").join(" "))}, description: "Each column's share of the width, left to right, as numbers. Give the header and the rows the same. Empty makes them equal." },
${controls.join("\n")}
})
`;
};
