import type {
  ComponentPropsWithoutRef,
  Key,
  MouseEvent,
  ReactNode,
} from "react";
import "./Table.css";

export const TABLE_VARIANTS = ["primary"] as const;
export type TableVariant = (typeof TABLE_VARIANTS)[number];

export interface TableColumn<Row> {
  /** Cell content for a row. */
  cell: (row: Row) => ReactNode;
  header: ReactNode;
  key: string;
}

export interface TableProps<Row> {
  /** Accessible name; rendered as a visually hidden caption. */
  caption: string;
  className?: string;
  columns: TableColumn<Row>[];
  /** Shown in a single full-width row when there are no rows. */
  empty?: ReactNode;
  getRowKey: (row: Row, index: number) => Key;
  /**
   * Makes a whole row a target: a click anywhere on it that isn't on one of
   * its own controls. Keep a button in the row that does the same, for the
   * keyboard and screen readers; the row click is a shortcut for a pointer.
   */
  onRowClick?: (row: Row) => void;
  rows: Row[];
  variant?: TableVariant;
}

const OWN_CONTROLS = "a, button, input, select, textarea, label, [role=menu]";

const fromRowItself = (event: MouseEvent<HTMLElement>) =>
  !(event.target as Element).closest(OWN_CONTROLS) &&
  window.getSelection()?.isCollapsed !== false;

/** Table from the brand kit: dark header row, ruled body. */
export function Table<Row>({
  caption,
  className,
  columns,
  empty = "Nothing here yet.",
  getRowKey,
  onRowClick,
  rows,
  variant = "primary",
}: TableProps<Row>) {
  const classes = ["table", variant === "primary" ? "" : `table--${variant}`];
  if (className) {
    classes.push(className);
  }
  return (
    <table className={classes.filter(Boolean).join(" ")}>
      <caption className="table__caption">{caption}</caption>
      <thead className="table__head">
        <tr>
          {columns.map((column) => (
            <th className="table__th" key={column.key} scope="col">
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr className="table__row">
            <td className="table__td table__empty" colSpan={columns.length}>
              {empty}
            </td>
          </tr>
        ) : (
          rows.map((row, index) => (
            // The row's own button is the keyboard path; a row click is a
            // pointer shortcut to the same place.
            <tr
              className={
                onRowClick ? "table__row table__row--link" : "table__row"
              }
              key={getRowKey(row, index)}
              onClick={
                onRowClick
                  ? (event) => {
                      if (fromRowItself(event)) {
                        onRowClick(row);
                      }
                    }
                  : undefined
              }
            >
              {columns.map((column) => (
                <td className="table__td" key={column.key}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))
        )}
      </tbody>
    </table>
  );
}

/** Two-line cell: a name over a quieter detail line. */
export function TableStack({
  sub,
  title,
}: {
  sub?: ReactNode;
  title: ReactNode;
}) {
  return (
    <span className="table__stack">
      <span>{title}</span>
      {sub ? <small className="table__stack-sub">{sub}</small> : null}
    </span>
  );
}

export function TableCheckIcon() {
  return (
    <svg
      aria-hidden="true"
      className="table__status-icon"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="M18.2929 6.29285C18.6834 5.90238 19.3164 5.90238 19.7069 6.29285C20.0974 6.68337 20.0974 7.31639 19.7069 7.70692L9.70694 17.7069C9.31641 18.0974 8.68338 18.0974 8.29287 17.7069L4.29287 13.7069C3.90236 13.3164 3.90239 12.6834 4.29287 12.2929C4.6834 11.9023 5.31641 11.9023 5.70694 12.2929L8.99991 15.5858L18.2929 6.29285Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function TablePauseIcon() {
  return (
    <svg
      aria-hidden="true"
      className="table__status-icon"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="M5 20H9C9.55228 20 10 19.5523 10 19V5C10 4.44772 9.55228 4 9 4H5C4.44772 4 4 4.44772 4 5V19C4 19.5523 4.44772 20 5 20Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M15 20H19C19.5523 20 20 19.5523 20 19V5C20 4.44772 19.5523 4 19 4H15C14.4477 4 14 4.44772 14 5V19C14 19.5523 14.4477 20 15 20Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

export function TableReviewIcon() {
  return (
    <svg
      aria-hidden="true"
      className="table__meta-icon"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="M14 2.20004C13.3538 2.06886 12.6849 2 12 2C11.3151 2 10.6462 2.06886 10 2.20004M21.8 10C21.9311 10.6462 22 11.3151 22 12C22 12.6849 21.9311 13.3538 21.8 14M14 21.8C13.3538 21.9311 12.6849 22 12 22C11.3151 22 10.6462 21.9311 10 21.8M2.20004 14C2.06886 13.3538 2 12.6849 2 12C2 11.3151 2.06886 10.6462 2.20004 10M17.5 3.64702C18.6332 4.39469 19.6053 5.36678 20.353 6.5M20.353 17.5C19.6053 18.6332 18.6332 19.6053 17.5 20.353M6.5 20.353C5.36678 19.6053 4.39469 18.6332 3.64702 17.5M3.64702 6.5C4.39469 5.36678 5.36678 4.39469 6.5 3.64702"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

export function TableShortlistIcon() {
  return (
    <svg
      aria-hidden="true"
      className="table__meta-icon"
      fill="none"
      viewBox="0 0 24 24"
    >
      <path
        d="M11.3598 2.53349L9 4.5L5.5 4.5C4.94772 4.5 4.5 4.94772 4.5 5.5L4.5 9L2.53349 11.3598C2.22445 11.7307 2.22445 12.2693 2.53349 12.6402L4.5 15L4.5 18.5C4.5 19.0523 4.94772 19.5 5.5 19.5L9 19.5L11.3598 21.4665C11.7307 21.7756 12.2693 21.7756 12.6402 21.4665L15 19.5H18.5C19.0523 19.5 19.5 19.0523 19.5 18.5L19.5 15L21.4665 12.6402C21.7756 12.2693 21.7756 11.7307 21.4665 11.3598L19.5 9L19.5 5.5C19.5 4.94772 19.0523 4.5 18.5 4.5L15 4.5L12.6402 2.53349C12.2693 2.22445 11.7307 2.22445 11.3598 2.53349Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M9 13L11 15L15.5 9.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
    </svg>
  );
}

export type TableStatusTone = "success" | "neutral";

/** Outlined status tag: green for active, grey for paused. */
export function TableStatus({
  children,
  icon,
  tone = "success",
}: {
  children: ReactNode;
  icon?: ReactNode;
  tone?: TableStatusTone;
}) {
  let leading: ReactNode = icon;
  if (icon === undefined) {
    leading = tone === "success" ? <TableCheckIcon /> : <TablePauseIcon />;
  }
  return (
    <span
      className={
        tone === "success"
          ? "table__status"
          : `table__status table__status--${tone}`
      }
    >
      <span className="table__label">
        {leading}
        {children}
      </span>
    </span>
  );
}

/** Plain label with a green leading icon. */
export function TableMeta({
  children,
  icon,
}: {
  children: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <span className="table__meta">
      {icon}
      {children}
    </span>
  );
}

/** Text button for the row's action column. */
export function TableAction({
  className,
  type = "button",
  ...rest
}: ComponentPropsWithoutRef<"button">) {
  return (
    <button
      className={className ? `table__action ${className}` : "table__action"}
      type={type}
      {...rest}
    />
  );
}
