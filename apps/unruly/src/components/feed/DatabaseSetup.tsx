"use client";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import {
  type DatabaseTables,
  listTables,
  lookAtTable,
  type TableLook,
} from "@/app/database-actions";
import { Alert } from "@/components/kit/Alert";
import { Button } from "@/components/kit/Button";
import { Select } from "@/components/kit/Select";

/**
 * A database, step by step, with nothing to type but one link: connect,
 * pick the table from the database's own list, check what would be read
 * (the columns found, the newest three stories), then use it. The link is
 * a read-only login whoever runs the database gives you.
 */

function Step({
  children,
  off,
  title,
}: {
  children: React.ReactNode;
  off?: boolean;
  title: string;
}) {
  return (
    <li className="setup-steps__item" data-off={off ? "" : undefined}>
      <div className="setup-step">
        <strong className="setup-step__title">{title}</strong>
        {children}
      </div>
    </li>
  );
}

function ConnectStep({
  busy,
  changing,
  found,
  link,
  onChange,
  onChangeLink,
  onConnect,
}: {
  busy: boolean;
  changing: boolean;
  found: DatabaseTables | null;
  link: string;
  onChange: () => void;
  onChangeLink: (link: string) => void;
  onConnect: () => void;
}) {
  const id = useId();
  return (
    <Step title="Connect">
      {changing ? (
        <>
          <div className="field">
            <label htmlFor={id}>Connection link</label>
            <span className="field__hint">
              Ask whoever runs the database for a read-only link. It starts with
              postgresql://. The app only ever reads.
            </span>
            <input
              autoComplete="off"
              className="input input-primary"
              id={id}
              onChange={(e) => onChangeLink(e.target.value)}
              placeholder="postgresql://reader:…@host/database"
              type="password"
              value={link}
            />
          </div>
          <div className="actions">
            <Button
              disabled={busy || !link.trim()}
              onClick={onConnect}
              variant="primary"
            >
              {busy ? "Connecting…" : "Connect"}
            </Button>
          </div>
        </>
      ) : (
        <div className="actions">
          <span className="hint">
            {found?.host ? `Connected to ${found.host}.` : "A link is saved."}
          </span>
          <Button onClick={onChange} variant="teritiary">
            Use another link
          </Button>
        </div>
      )}
      {found?.problem ? <Alert title={found.problem} variant="danger" /> : null}
    </Step>
  );
}

function Fields({ look }: { look: TableLook }) {
  return (
    <p className="hint">
      Title from <code>{look.fields.title}</code>
      {look.fields.text ? (
        <>
          , text from <code>{look.fields.text}</code>
        </>
      ) : null}
      {look.fields.link ? (
        <>
          , link from <code>{look.fields.link}</code>
        </>
      ) : null}
      .
    </p>
  );
}

function CheckStep({
  look,
  onNewest,
}: {
  look: TableLook | null;
  onNewest: (column: string) => void;
}) {
  const ok = look && !look.problem;
  return (
    <Step off={!look} title="Check what the Wire would show">
      {look?.problem ? <Alert title={look.problem} variant="danger" /> : null}
      {ok ? <Fields look={look} /> : null}
      {ok && look.dates.length > 1 ? (
        <div className="field">
          <span>Newest first by</span>
          <Select
            label="Newest first by"
            onChange={onNewest}
            options={look.dates.map((d) => ({ label: d, value: d }))}
            value={look.newest ?? undefined}
          />
        </div>
      ) : null}
      {ok ? (
        <Alert
          title={
            look.titles.length
              ? "The newest stories:"
              : "The table is empty for now."
          }
          variant="primary"
        >
          {look.titles.length ? (
            <ul className="setting__titles">
              {look.titles.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          ) : null}
        </Alert>
      ) : null}
    </Step>
  );
}

export function DatabaseSetup({
  inUse,
  onUse,
  savedLink,
  savedTable,
}: {
  inUse: boolean;
  onUse: (values: Record<string, string>) => void;
  /** A link is saved already: start from its tables. */
  savedLink: boolean;
  savedTable: string | null;
}) {
  const [link, setLink] = useState("");
  const [changing, setChanging] = useState(!savedLink);
  const [found, setFound] = useState<DatabaseTables | null>(null);
  const [table, setTable] = useState<string | null>(null);
  const [look, setLook] = useState<TableLook | null>(null);
  const [busy, start] = useTransition();
  const opened = useRef(false);

  const pick = (name: string, url: string, newest?: string) => {
    setTable(name);
    start(async () => setLook(await lookAtTable(url, name, newest)));
  };
  const connect = (url: string) =>
    start(async () => {
      setLook(null);
      setTable(null);
      const result = await listTables(url);
      setFound(result);
      if (result.tables.some((t) => t.name === savedTable) && savedTable) {
        pick(savedTable, url);
      }
    });

  // A saved link: show its tables as the tab opens, once.
  useEffect(() => {
    if (savedLink && !opened.current) {
      opened.current = true;
      connect("");
    }
  });

  const ready = Boolean(look && !look.problem && table && look.newest);
  return (
    <ol className="setup-steps">
      <ConnectStep
        busy={busy && !found}
        changing={changing}
        found={found}
        link={link}
        onChange={() => setChanging(true)}
        onChangeLink={setLink}
        onConnect={() => connect(link)}
      />
      <Step off={!found?.tables.length} title="Pick the table with the stories">
        {found?.tables.length ? (
          <Select
            label="Table"
            onChange={(name) => pick(name, link)}
            options={found.tables.map((t) => ({
              label: t.kind === "view" ? `${t.name} (view)` : t.name,
              value: t.name,
            }))}
            placeholder="Choose a table"
            value={table ?? undefined}
          />
        ) : (
          <p className="hint">The tables show here once connected.</p>
        )}
        {busy && table && !look ? (
          <p className="hint">Reading the table…</p>
        ) : null}
      </Step>
      <CheckStep
        look={look}
        onNewest={(column) => table && pick(table, link, column)}
      />
      <Step off={!ready} title="Show them on the Wire">
        <div className="actions">
          <Button
            disabled={!ready}
            onClick={() =>
              onUse({
                ...(link.trim() ? { "feed.databaseUrl": link } : {}),
                "feed.orderBy": look?.newest ?? "",
                "feed.table": table ?? "",
              })
            }
            variant="primary"
          >
            {inUse ? "Save changes" : "Use this table"}
          </Button>
        </div>
      </Step>
    </ol>
  );
}
