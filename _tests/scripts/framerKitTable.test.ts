import { describe, expect, it } from "vitest";
import { tableData } from "../../scripts/framerKitTable.js";

/**
 * A kit table in Framer is drawn from its panel, and it also exports a row:
 * a Header and a Row a CMS Collection List can repeat, with each cell a text
 * control a CMS field can fill.
 */

const KIT_TABLE = `function TablePrimary({ className }: TablePrimaryProps) {
  const [kitSt, kitOn] = useKitStates();
  const kit = React.useContext(KitOverride);
  return (
    <table {...kitOn("e0")} className={className ? \`table-primary \${className}\` : "table-primary"} style={sx(STYLES.s0, kit.style)} {...kit.attrs}>
      <thead style={sx(STYLES.s1)}>
        <tr>
          <th scope="col" style={sx(STYLES.s2)}>Project</th>
          <th scope="col" style={sx(STYLES.s2)}>Status</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style={sx(STYLES.s3)}>Website redesign</td>
          <td style={sx(STYLES.s3)}><span className="table-primary__tag" style={sx(STYLES.s6)}>Active</span></td>
        </tr>
        <tr>
          <td style={sx(STYLES.s4)}>Brand refresh</td>
          <td style={sx(STYLES.s4)}><span className="table-primary__tag" style={sx(STYLES.s6)}>Paused</span></td>
        </tr>
      </tbody>
    </table>
  );
}`;

describe("tableData", () => {
  const made = tableData(KIT_TABLE);

  it("draws the table from its panel, with the cells set up once", () => {
    expect(made).not.toBeNull();
    expect(made?.code).toContain("function tableParts() {");
    expect(made?.code).toContain(
      "const { tableStyles, tableCells } = tableParts();"
    );
    expect(made?.controls).toHaveLength(5);
  });

  it("takes its rows from a connected Collection List in CMS mode", () => {
    const code = made?.code ?? "";
    // The CMS return comes after the hooks, so they always run in the same order.
    expect(code).toContain(
      'const kit = React.useContext(KitOverride);\n  if (source === "CMS") {\n    return <TablePrimaryCms columns={columns.slice(0, 2)} widths={widths}>{cmsRows}</TablePrimaryCms>;'
    );
    expect(code).toContain("function TablePrimaryCms(");
    // Rows inside the table leave its outside edges to it.
    expect(code).toContain("inTable && IN_TABLE_EDGE");
    const controls = (made?.controls ?? []).join("\n");
    expect(controls).toContain(
      'source: { type: ControlType.Enum, title: "Rows From"'
    );
    expect(controls).toContain(
      'cmsRows: { type: ControlType.Array, title: "CMS Rows", control: { type: ControlType.ComponentInstance }'
    );
    expect(controls).toContain(
      'rows: { type: ControlType.Array, title: "Rows", hidden: (props: any) => props.source === "CMS",'
    );
  });

  it("exports a row a CMS Collection List can repeat", () => {
    const code = made?.code ?? "";
    expect(code).toContain("export function TablePrimaryRowFramer(props: any)");
    expect(code).toContain("addPropertyControls(TablePrimaryRowFramer, {");
    // Each cell is a text control, so a CMS field can fill it.
    expect(code).toContain(
      'c1: { type: ControlType.String, defaultValue: "Website redesign", title: "Project"'
    );
    expect(code).toContain(
      'c2: { type: ControlType.String, defaultValue: "Active", title: "Status"'
    );
    expect(code).toContain('options: ["Header", "Row", "Last row"]');
    // The row keeps the kit's own table look and its header cell.
    expect(code).toContain(
      'className="table-primary" style={sx(STYLES.s0, { tableLayout: "fixed" }'
    );
    expect(code).toContain('<th key={c} scope="col" style={sx(STYLES.s2)}>');
    // The last row's cells are the last sample row's: no line under them.
    expect(code).toContain('const from = part === "Last row" ? 1 : 0;');
  });
});
