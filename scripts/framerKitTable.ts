/**
 * A kit table in Framer takes its columns and rows from the panel.
 *
 * The kit writes a table as fixed markup: its sample rows, typed out. That is
 * right for code, where the markup is the start of someone's own table, and
 * wrong in Framer, where the panel is the only way in. This reads the fixed
 * markup back as a template (each column's cell, each row's cell style) and
 * writes the table again as one drawn from `columns` and `rows`, which start
 * at the kit's own sample.
 */
import { CMS_CONTROLS, tableRow } from "./framerKitTableRow.js";

interface Cell {
  /** What is inside the td. */
  inner: string;
  /** The td's style expression. */
  style: string;
}

export interface TableData {
  /** The component's code, drawn from its props. */
  code: string;
  /** The property controls, one per line. */
  controls: string[];
}

const SIGNATURE = /function (\w+)\(\{ className \}: (\w+)\) \{/;
const HEAD = /<thead([^>]*)>\s*<tr>([\s\S]*?)<\/tr>\s*<\/thead>/;
const BODY = /<tbody>([\s\S]*?)<\/tbody>/;
const TABLE = /<thead[\s\S]*<\/tbody>/;
const TH = /<th scope="col"([^>]*)>([^<>{}&]*)<\/th>/g;
const TR = /<tr>([\s\S]*?)<\/tr>/g;
const TD = /<td style=\{([^{}]*)\}>([\s\S]*?)<\/td>/g;
/** Words between two tags, or a whole cell of words. */
const WORDS = />([^<>{}&]+)</g;
const PLAIN = /^[^<>{}&]*$/;
const CHIP = /<span className="[^"]*__chip"[^>]*>[^<>{}&]*<\/span>/g;
const STACK_SMALL = /<small[^>]*>[^<>{}&]*<\/small>/;

/** The table's return, just after its hooks: where CMS mode returns instead. */
const CMS_RETURN =
  /(const kit = React\.useContext\(KitOverride\);\n)(\s*)return \(\n(?=\s*<table\b)/;

/** Where a part taken out of a cell goes back in. */
const HOLE = "{@@HOLE@@}";
const HOLES = /(?:\{@@HOLE@@\})+/;

/** A brace or an angle the kit wrote as words: such a cell is left as it is. */
const ESCAPED = /\{"[{}<>]"\}/;

type Kind = "chips" | "fixed" | "plain" | "stack" | "words";

const kindOf = (inner: string): Kind => {
  if (PLAIN.test(inner)) {
    return "plain";
  }
  if (inner.includes("__progress") || ESCAPED.test(inner)) {
    return "fixed";
  }
  if (inner.includes("__chips")) {
    return "chips";
  }
  if (inner.includes("__stack")) {
    return "stack";
  }
  return [...inner.matchAll(WORDS)].length === 1 ? "words" : "fixed";
};

const wordsOf = (inner: string): string[] =>
  PLAIN.test(inner)
    ? [inner.trim()]
    : [...inner.matchAll(WORDS)].map((found) => found[1].trim());

/** A cell's words as the panel holds them: one box per cell. */
const startOf = (kind: Kind, inner: string): string => {
  const words = wordsOf(inner).filter(Boolean);
  if (kind === "stack") {
    return words.join("\n");
  }
  return kind === "chips" ? words.join(", ") : (words[0] ?? "");
};

/** A column's cell as a function of its words (`v`) and its row (`from`). */
const drawOf = (kind: Kind, column: Cell[]): string => {
  const [{ inner }] = column;
  switch (kind) {
    case "plain":
      return "(v: string) => v";
    case "words":
      return `(v: string) => v ? ${inner.replace(WORDS, ">{v}<")} : null`;
    case "chips": {
      const [chip] = inner.match(CHIP) ?? [];
      if (!chip) {
        return fixedOf(column);
      }
      const one = chip
        .replace("<span ", "<span key={i} ")
        .replace(WORDS, ">{chip}<");
      const list = `{v.split(",").map((chip) => chip.trim()).filter(Boolean).map((chip, i) => ${one})}`;
      return `(v: string) => ${inner.replace(CHIP, HOLE).replace(HOLES, list)}`;
    }
    case "stack": {
      const small = STACK_SMALL.exec(inner)?.[0];
      let seen = 0;
      const drawn = (small ? inner.replace(small, HOLE) : inner).replace(
        WORDS,
        () => {
          seen += 1;
          return seen === 1 ? ">{a}<" : ">{b}<";
        }
      );
      const body = small
        ? drawn.replace(HOLE, `{b ? ${small.replace(WORDS, ">{b}<")} : null}`)
        : drawn;
      return `(v: string) => { const [a, ...rest] = v.split("\\n"); const b = rest.join(" ").trim(); return ${body} }`;
    }
    default:
      return fixedOf(column);
  }
};

/** A cell the panel cannot say (a progress bar, an icon): the kit's own. */
function fixedOf(column: Cell[]): string {
  return `(_v: string, from: number) => [${column
    .map((cell) => (PLAIN.test(cell.inner) ? "null" : `<>${cell.inner}</>`))
    .join(", ")}][from] ?? null`;
}

const ABOUT: Record<Kind, string> = {
  chips: "Its chips, with a comma between them.",
  fixed: "This cell is the kit's own; words here change nothing.",
  plain: "The cell's words.",
  stack: "The first line is the title. The second line is the small words.",
  words: "The cell's words. With none, the cell is empty.",
};

/** The table's code with `columns` and `rows`, or null when it is not one we can read. */
export const tableData = (code: string): TableData | null => {
  const signature = SIGNATURE.exec(code);
  const head = HEAD.exec(code);
  const body = BODY.exec(code);
  if (!(signature && head && body)) {
    return null;
  }
  const heads = [...head[2].matchAll(TH)];
  const rows = [...body[1].matchAll(TR)].map((row) =>
    [...row[1].matchAll(TD)].map(
      (cell): Cell => ({ inner: cell[2].trim(), style: cell[1] })
    )
  );
  const count = heads.length;
  if (!(count && rows.length) || rows.some((row) => row.length !== count)) {
    return null;
  }
  const labels = heads.map((found) => found[2].trim());
  const columns = labels.map((_, c) => rows.map((row) => row[c]));
  const kinds = columns.map((column) => kindOf(column[0].inner));
  const start = rows.map((row) =>
    Object.fromEntries(
      row.map((cell, c) => [`c${c + 1}`, startOf(kinds[c], cell.inner)])
    )
  );
  const last = rows.length - 1;
  const [, name, props] = signature;
  const drawn = `<thead${head[1]}>
        <tr>
          {columns.slice(0, ${count}).map((label, c) => <th key={c} scope="col"${heads[0][1]}>{label}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => {
          // The last row has no line under it; rows past the sample look like the one before it.
          const from = r === rows.length - 1 ? ${last} : Math.min(r, ${Math.max(last - 1, 0)});
          return (
            <tr key={r}>
              {columns.slice(0, ${count}).map((_label, c) => <td key={c} style={tableStyles[from][c]}>{tableCells[c](String(row?.["c" + (c + 1)] ?? ""), from)}</td>)}
            </tr>
          );
        })}
      </tbody>`;
  const parts = `// Each sample row's cell styles, and each column's cell: the kit's own markup, with the panel's words.
function tableParts() {
  const tableStyles: any[][] = [${rows.map((row) => `[${row.map((cell) => cell.style).join(", ")}]`).join(", ")}];
  const tableCells: ((v: string, from: number) => any)[] = [
${columns.map((column, c) => `    ${drawOf(kinds[c], column)},`).join("\n")}
  ];
  return { tableStyles, tableCells };
}
`;
  const fields = labels.map(
    (label, c) =>
      `c${c + 1}: { type: ControlType.String, title: ${JSON.stringify(label || `Column ${c + 1}`)}${kinds[c] === "stack" ? ", displayTextArea: true" : ""}, description: ${JSON.stringify(ABOUT[kinds[c]])} }`
  );
  const out = code
    .replace(TABLE, () => drawn)
    .replace(
      signature[0],
      () =>
        `const TABLE_COLUMNS: string[] = ${JSON.stringify(labels)};\nconst TABLE_ROWS: Record<string, string>[] = ${JSON.stringify(start)};\n\n${parts}\nfunction ${name}({ className, columns = TABLE_COLUMNS, rows = TABLE_ROWS, source = "Panel", cmsRows, widths = "" }: ${props} & { columns?: string[]; rows?: Record<string, string>[]; source?: string; cmsRows?: React.ReactNode; widths?: string }) {\n  const { tableStyles, tableCells } = tableParts();\n`
    );
  const rowCode = tableRow({
    code: out,
    count,
    fields,
    head: { cell: heads[0][1], row: head[1] },
    labels,
    last,
    name,
    start: start[0] ?? {},
  });
  // With a row to draw them, the table can take its rows from a Collection List.
  const cms = rowCode !== "" && CMS_RETURN.test(out);
  const drawnFrom = cms
    ? out.replace(
        CMS_RETURN,
        (_all, kit: string, indent: string) =>
          `${kit}${indent}if (source === "CMS") {\n${indent}  return <${name}Cms columns={columns.slice(0, ${count})} widths={widths}>{cmsRows}</${name}Cms>;\n${indent}}\n${indent}return (\n`
      )
    : out;
  return {
    code: `${drawnFrom}\n${rowCode}`,
    controls: [
      ...(cms ? CMS_CONTROLS : []),
      `    columns: { type: ControlType.Array, title: "Columns", maxCount: ${count}, control: { type: ControlType.String }, defaultValue: ${JSON.stringify(labels)}, description: "The headings, left to right. Take one off the end and its column goes." },`,
      `    rows: { type: ControlType.Array, title: "Rows",${cms ? ' hidden: (props: any) => props.source === "CMS",' : ""} control: { type: ControlType.Object, controls: { ${fields.join(", ")} } }, defaultValue: ${JSON.stringify(start)}, description: "The rows, top to bottom. Each row has one box for each column." },`,
    ],
  };
};
