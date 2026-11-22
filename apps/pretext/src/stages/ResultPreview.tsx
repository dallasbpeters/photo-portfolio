import { Card } from "../kit/Card";
import { Table } from "../kit/Table";
import { Text } from "../kit/Text";
import type { ResultRow } from "./studyData";

const panel = [
  ["MCF-7", "Luminal A", "E545K (mutant)", "Wild-type", "ER+ / HER2−", "31"],
  ["T-47D", "Luminal A", "H1047R (mutant)", "Wild-type", "ER+ / HER2−", "36"],
  ["BT-474", "Luminal B", "K111N (mutant)", "Wild-type", "ER+ / HER2+", "58"],
  [
    "HCC1954",
    "HER2-enriched",
    "H1047R (mutant)",
    "Wild-type",
    "ER− / HER2+",
    "33",
  ],
  ["CAMA-1", "Luminal A", "Wild-type", "Loss", "ER+ / HER2−", "49"],
  [
    "MDA-MB-231",
    "Triple-negative",
    "Wild-type",
    "Wild-type",
    "ER− / HER2−",
    "26",
  ],
  ["MDA-MB-468", "Triple-negative", "Wild-type", "Null", "ER− / HER2−", "34"],
  ["SK-BR-3", "HER2-enriched", "Wild-type", "Wild-type", "ER− / HER2+", "47"],
];
const potency = [28, 39, 43, 64, 230, 455, 390, 248];
const tables = [
  {
    headers: [
      "Cell line",
      "Subtype",
      "PIK3CA status",
      "PTEN status",
      "ER / HER2",
      "Doubling time (h)",
    ],
    notes: [
      "ER = estrogen receptor; HER2 = human epidermal growth factor receptor 2; PIK3CA = PI3K catalytic subunit alpha.",
      "Cell line identity was confirmed by short tandem repeat (STR) profiling; all lines tested negative for mycoplasma.",
      "Doubling time was measured in exponential growth over 72 h under standard culture conditions.",
    ],
    rows: panel,
  },
  {
    headers: ["Cell line", "PIK3CA status", "IC50 (nM)"],
    notes: ["Median half-maximal inhibitory concentration after 72 hours."],
    rows: panel.map((line, i) => [line[0], line[2], String(potency[i])]),
  },
  {
    headers: ["Cell line", "Bliss excess", "Interaction"],
    notes: ["Bliss excess above 10 indicates synergy in this study."],
    rows: [
      ["MCF-7", "16", "Synergistic"],
      ["T-47D", "14", "Synergistic"],
      ["CAMA-1", "12", "Synergistic"],
      ["ZR-75-1", "4", "Additive"],
    ],
  },
  {
    headers: ["Cell line", "Vehicle (%)", "LMX-318 (%)"],
    notes: ["Annexin V–positive cells after 48 hours of treatment."],
    rows: [
      ["MCF-7", "8", "23"],
      ["T-47D", "7", "20"],
      ["CAMA-1", "9", "21"],
      ["MDA-MB-231", "8", "8"],
    ],
  },
  {
    headers: [
      "Concentration (nM)",
      "pAKT inhibition (%)",
      "pS6 inhibition (%)",
    ],
    notes: ["Phosphorylation measured relative to vehicle at two hours."],
    rows: [
      ["10", "31", "26"],
      ["30", "62", "56"],
      ["100", "88", "84"],
    ],
  },
];
const figures = [
  {
    labels: ["1 nM", "10 nM", "100 nM", "1000 nM"],
    metric: "Viability (%)",
    values: [98, 82, 29, 4],
  },
  {
    labels: panel.map((line) => line[0]),
    metric: "IC50 (nM)",
    values: potency,
  },
  {
    labels: tables[2].rows.map((line) => line[0]),
    metric: "Bliss excess",
    values: [16, 14, 12, 4],
  },
  {
    labels: tables[3].rows.map((line) => line[0]),
    metric: "Annexin V–positive (%)",
    values: [23, 20, 21, 8],
  },
  {
    labels: ["pAKT", "pS6"],
    metric: "Inhibition at 100 nM (%)",
    values: [88, 84],
  },
  {
    labels: [
      "pAKT · vehicle",
      "pAKT · treated",
      "pS6 · vehicle",
      "pS6 · treated",
    ],
    metric: "Relative band intensity (%)",
    values: [100, 12, 100, 16],
  },
  {
    labels: ["0 h", "2 h", "8 h", "24 h"],
    metric: "Target inhibition (%)",
    values: [0, 88, 85, 81],
  },
];

export function previewInfo(row: ResultRow) {
  const index = Number(row.label.split(" ")[1]) - 1;
  return row.kind === "table" ? tables[index] : null;
}

export function ResultPreview({ row }: { row: ResultRow }) {
  const table = previewInfo(row);
  if (table) {
    return (
      <Card title={row.label}>
        <div className="results-stack">
          <div className="results-table-scroll">
            <Table
              caption={row.title}
              columns={table.headers.map((header, i) => ({
                cell: (line: string[]) => line[i],
                header,
                key: header,
              }))}
              getRowKey={(line) => line[0]}
              rows={table.rows}
            />
          </div>
          <Text variant="label">Footnotes</Text>
          <ol>
            {table.notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ol>
        </div>
      </Card>
    );
  }
  if (row.kind === "table") {
    return (
      <Card title={row.label}>
        <Text>{row.finding}</Text>
      </Card>
    );
  }
  const figure = figures[Number(row.label.split(" ")[1]) - 1];
  return (
    <Card>
      <figure className="result-figure">
        <Text as="figcaption" variant="h3">
          {row.title}
        </Text>
        <Text variant="small">{figure.metric}</Text>
        {figure.labels.map((label, i) => (
          <div className="result-figure__row" key={label}>
            <span>{label}</span>
            <meter
              aria-label={label}
              max={Math.max(...figure.values)}
              min={0}
              value={figure.values[i]}
            />
            {figure.values[i]}
          </div>
        ))}
      </figure>
    </Card>
  );
}
