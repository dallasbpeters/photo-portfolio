import {
  Table,
  TableAction,
  TableMeta,
  TableReviewIcon,
  TableShortlistIcon,
  TableStack,
  TableStatus,
  type TableStatusTone,
} from "../kit/Table";
import "./SurfaceGallery.css";

interface Row {
  detail: string;
  meta: string;
  name: string;
  shortlist: boolean;
  status: string;
  tone: TableStatusTone;
}

const ROWS: Row[] = [
  {
    detail: "Test Project",
    meta: "Ready to review",
    name: "XMLS-RF5",
    shortlist: false,
    status: "Active",
    tone: "success",
  },
  {
    detail: "Test Project",
    meta: "0 Short listed",
    name: "Example Document",
    shortlist: true,
    status: "Paused",
    tone: "neutral",
  },
];

const COLUMNS = [
  {
    cell: (row: Row) => <TableStack sub={row.detail} title={row.name} />,
    header: "Project",
    key: "project",
  },
  {
    cell: (row: Row) => <TableStatus tone={row.tone}>{row.status}</TableStatus>,
    header: "Status",
    key: "status",
  },
  {
    cell: (row: Row) => (
      <TableMeta
        icon={row.shortlist ? <TableShortlistIcon /> : <TableReviewIcon />}
      >
        {row.meta}
      </TableMeta>
    ),
    header: "Tags",
    key: "tags",
  },
  {
    cell: (row: Row) => (
      <TableAction aria-label={`Open ${row.name}`}>Open</TableAction>
    ),
    header: "Action",
    key: "action",
  },
];

/** Table: the kit's sample rows, and the empty state. */
export function TableGallery() {
  return (
    <section aria-labelledby="table-gallery-title" className="surface-gallery">
      <h2 className="surface-gallery__title" id="table-gallery-title">
        Table
      </h2>

      <ul className="surface-gallery__stack">
        <li className="surface-gallery__cell">
          <Table
            caption="Projects"
            columns={COLUMNS}
            getRowKey={(row) => row.name}
            rows={ROWS}
            variant="primary"
          />
          <span className="surface-gallery__label">variant="primary"</span>
        </li>
        <li className="surface-gallery__cell">
          <Table
            caption="No projects"
            columns={COLUMNS}
            empty="No projects yet."
            getRowKey={(row) => row.name}
            rows={[]}
          />
          <span className="surface-gallery__label">empty</span>
        </li>
        <li className="surface-gallery__cell surface-gallery__cell--start">
          <div className="surface-gallery__row">
            <TableStatus tone="success">Active</TableStatus>
            <TableStatus tone="neutral">Paused</TableStatus>
            <TableAction disabled>Open</TableAction>
          </div>
          <span className="surface-gallery__label">
            TableStatus success / neutral, TableAction disabled
          </span>
        </li>
      </ul>
    </section>
  );
}
