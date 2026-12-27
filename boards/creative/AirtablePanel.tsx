import {
  GripVertical,
  Link2Off,
  RefreshCw,
  Search,
  Sheet,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "../../components/ui/button";
import { OptionSelect } from "../../components/ui/option-select";
import {
  type AirtableContent,
  type AirtableLink,
  type AirtableValue,
  airtableLinkOf,
} from "../../config/airtable";
import { airtableApi } from "../../services/airtableApi";
import type { BoardItem } from "../../types";
import { useDraggablePanel } from "../hooks/useDraggablePanel";
import { usePanelSize } from "../hooks/usePanelSize";
import type { AirtableState } from "./useAirtable";
import "./AirtablePanel.css";

/**
 * The brand's Airtable table, in its own panel over the frame editor
 * (docs/plans/airtable.md). Drag it by its header; size it by its corner.
 * Rows on the left, the chosen row's fields on the right; one column when
 * the panel is narrow. Click a field: text comes in as a text layer, a
 * picture as a picture layer, linked to the cell. With a layer of that kind
 * selected, the field fills it instead.
 */

/** What a click places, with the cell it stays linked to. */
export type AirtablePlace =
  | { kind: "picture"; link: AirtableLink; url: string }
  | { kind: "text"; link: AirtableLink; text: string };

const errorOf = (err: unknown, fallback: string): string =>
  err instanceof Error ? err.message : fallback;

const titleOf = (
  content: AirtableContent,
  values: Record<string, AirtableValue>
): string => {
  const primary = values[content.primaryFieldId];
  return primary?.kind === "text" ? primary.text : "Untitled row";
};

function LinkTable({
  kitId,
  onLinked,
}: {
  kitId: string;
  onLinked: () => void;
}) {
  const bases = useSWR(["airtable-bases", kitId], () =>
    airtableApi.bases(kitId)
  );
  const [baseId, setBaseId] = useState("");
  const tables = useSWR(
    baseId ? ["airtable-tables", kitId, baseId] : null,
    () => airtableApi.tables(kitId, baseId)
  );
  const [tableId, setTableId] = useState("");
  const [saving, setSaving] = useState(false);
  if (bases.error) {
    return (
      <p className="airtable-panel__hint">
        {errorOf(bases.error, "Could not load the bases")}
      </p>
    );
  }
  const save = async () => {
    setSaving(true);
    try {
      await airtableApi.saveLink(kitId, baseId, tableId);
      onLinked();
    } catch (err) {
      toast.error(errorOf(err, "Could not link the table"));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="airtable-panel__link">
      <p className="airtable-panel__hint">
        Pick the table that holds this brand's content.
      </p>
      <OptionSelect
        aria-label="Airtable base"
        onValueChange={(next) => {
          setBaseId(next);
          setTableId("");
        }}
        options={(bases.data ?? []).map((b) => ({
          label: b.name,
          value: b.id,
        }))}
        placeholder={bases.data ? "Base" : "Loading bases…"}
        size="sm"
        tone="board"
        value={baseId}
      />
      {baseId ? (
        <OptionSelect
          aria-label="Airtable table"
          onValueChange={setTableId}
          options={(tables.data ?? []).map((t) => ({
            label: t.name,
            value: t.id,
          }))}
          placeholder={tables.data ? "Table" : "Loading tables…"}
          size="sm"
          tone="board"
          value={tableId}
        />
      ) : null}
      <div className="airtable-panel__actions">
        <Button
          disabled={!(baseId && tableId) || saving}
          onClick={() => void save()}
          size="sm"
        >
          {saving ? "Linking…" : "Link table"}
        </Button>
      </div>
    </div>
  );
}

function FieldCard({
  busy,
  name,
  onPlace,
  value,
}: {
  busy: boolean;
  name: string;
  onPlace: () => void;
  value: AirtableValue;
}) {
  return (
    <button
      className="airtable-panel__field"
      disabled={busy}
      onClick={onPlace}
      title={
        value.kind === "text"
          ? "Add as text, or fill the selected text"
          : "Add as a picture, or fill the selected picture"
      }
      type="button"
    >
      <span className="airtable-panel__field-name">{name}</span>
      {value.kind === "text" ? (
        <span className="airtable-panel__field-text">{value.text}</span>
      ) : (
        <img
          alt={name}
          className="airtable-panel__field-picture"
          height={120}
          src={value.preview}
          width={160}
        />
      )}
    </button>
  );
}

/** The rows and the chosen row's fields. */
function TableRows({
  content,
  items,
  kitId,
  onChange,
  onPlace,
  selected,
}: {
  content: AirtableContent;
  items: BoardItem[];
  kitId: string;
  onChange: (items: BoardItem[]) => void;
  onPlace: (place: AirtablePlace) => void;
  selected: BoardItem | null;
}) {
  const [recordId, setRecordId] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const { fields, records } = content;
  const record = records.find((r) => r.id === recordId) ?? records[0];
  const wanted = query.trim().toLowerCase();
  const shown = wanted
    ? records.filter((r) =>
        titleOf(content, r.values).toLowerCase().includes(wanted)
      )
    : records;
  const selectedLink = selected ? airtableLinkOf(selected.config) : null;

  const place = async (fieldId: string, value: AirtableValue) => {
    if (!record) {
      return;
    }
    const cell: AirtableLink = { fieldId, kitId, recordId: record.id };
    if (value.kind === "text") {
      onPlace({ kind: "text", link: cell, text: value.text });
      return;
    }
    setBusy(true);
    try {
      const { url } = await airtableApi.picture(
        kitId,
        record.id,
        value.pictureId
      );
      onPlace({
        kind: "picture",
        link: { ...cell, pictureId: value.pictureId },
        url,
      });
    } catch (err) {
      toast.error(errorOf(err, "Could not get the picture"));
    } finally {
      setBusy(false);
    }
  };

  const unlink = (layer: BoardItem) => {
    const { airtable: _gone, ...rest } = layer.config ?? {};
    onChange(
      items.map((item) =>
        item.id === layer.id ? { ...item, config: rest } : item
      )
    );
  };

  if (!records.length) {
    return <p className="airtable-panel__hint">The table has no rows yet.</p>;
  }

  return (
    <div className="airtable-panel__split">
      <nav aria-label="Rows" className="airtable-panel__rows">
        <label className="airtable-panel__search">
          <Search aria-hidden size={13} />
          <input
            aria-label="Find a row"
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Find in ${records.length} rows`}
            type="search"
            value={query}
          />
        </label>
        <ul className="airtable-panel__row-list">
          {shown.map((r) => (
            <li key={r.id}>
              <button
                aria-pressed={r.id === record?.id}
                className="airtable-panel__row"
                onClick={() => setRecordId(r.id)}
                type="button"
              >
                {titleOf(content, r.values)}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <section aria-label="Fields" className="airtable-panel__fields">
        <p className="airtable-panel__hint">
          Click a field to add it. Select a layer first to fill it.
        </p>
        {selected && selectedLink ? (
          <div className="airtable-panel__linked">
            <span>
              {`Selected layer: linked to ${
                fields.find((f) => f.id === selectedLink.fieldId)?.name ??
                "a field"
              }`}
            </span>
            <Button onClick={() => unlink(selected)} size="sm" variant="ghost">
              <Link2Off />
              Unlink
            </Button>
          </div>
        ) : null}
        <div className="airtable-panel__field-grid">
          {record
            ? fields.map((field) => {
                const value = record.values[field.id];
                return value ? (
                  <FieldCard
                    busy={busy}
                    key={field.id}
                    name={field.name}
                    onPlace={() => void place(field.id, value)}
                    value={value}
                  />
                ) : null;
              })
            : null}
        </div>
      </section>
    </div>
  );
}

const SIZE = { height: 520, width: 720 };
const LEAST = { height: 280, width: 320 };

export function AirtablePanel({
  air,
  items,
  onChange,
  onClose,
  onPlace,
  selected,
}: {
  air: AirtableState;
  items: BoardItem[];
  onChange: (items: BoardItem[]) => void;
  onClose: () => void;
  onPlace: (place: AirtablePlace) => void;
  selected: BoardItem | null;
}) {
  const drag = useDraggablePanel("creative-airtable:position");
  const size = usePanelSize("creative-airtable:size", drag.pin, SIZE, LEAST);
  const [changing, setChanging] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const { content, kitId, link, linked, studio } = air;

  // Back on screen after the window shrinks.
  const fit = useRef(drag.fit);
  fit.current = drag.fit;
  useEffect(() => {
    const refit = () => fit.current(panel.current);
    window.addEventListener("resize", refit);
    return () => window.removeEventListener("resize", refit);
  }, []);

  const hint = (words: string) => (
    <p className="airtable-panel__hint">{words}</p>
  );
  const body = (() => {
    if (!link.data) {
      return hint("Loading…");
    }
    if (!linked || changing) {
      return studio ? (
        <LinkTable
          kitId={kitId}
          onLinked={() => {
            setChanging(false);
            void link.mutate();
          }}
        />
      ) : (
        hint("This brand has no Airtable table yet.")
      );
    }
    if (content.error) {
      return hint(errorOf(content.error, "Could not load the Airtable rows"));
    }
    if (!content.data) {
      return hint("Loading the rows…");
    }
    return (
      <TableRows
        content={content.data}
        items={items}
        kitId={kitId}
        onChange={onChange}
        onPlace={onPlace}
        selected={selected}
      />
    );
  })();

  return (
    <aside
      aria-label="Airtable"
      className={
        drag.dragging
          ? "airtable-panel airtable-panel--dragging"
          : "airtable-panel"
      }
      ref={panel}
      style={{ ...drag.style, ...size.style }}
    >
      <header className="airtable-panel__head" {...drag.handleProps}>
        <GripVertical aria-hidden className="airtable-panel__grip" size={14} />
        <strong className="airtable-panel__title">Airtable</strong>
        {linked ? (
          <span className="airtable-panel__table">{linked.label}</span>
        ) : null}
        <span className="airtable-panel__spacer" />
        {linked && studio && !changing ? (
          <Button onClick={() => setChanging(true)} size="sm" variant="ghost">
            Change table
          </Button>
        ) : null}
        {linked ? (
          <Button
            aria-label="Refresh from Airtable"
            onClick={() => void content.mutate()}
            size="icon-sm"
            title="Refresh from Airtable"
            variant="ghost"
          >
            <RefreshCw />
          </Button>
        ) : null}
        <Button
          aria-label="Close Airtable"
          onClick={onClose}
          size="icon-sm"
          variant="ghost"
        >
          <X />
        </Button>
      </header>
      <div className="airtable-panel__body">{body}</div>
      <div
        aria-hidden
        className="airtable-panel__corner"
        onDoubleClick={size.reset}
        onPointerDown={size.startResize}
        title="Drag to resize · double-click to reset"
      />
    </aside>
  );
}

/**
 * The top bar's Airtable button, and the panel it opens. Shown when the
 * brand has a table, or the studio can link one.
 */
export function AirtableButton({
  air,
  ...panel
}: {
  air: AirtableState;
  items: BoardItem[];
  onChange: (items: BoardItem[]) => void;
  onPlace: (place: AirtablePlace) => void;
  selected: BoardItem | null;
}) {
  const [open, setOpen] = useState(false);
  if (!air.available) {
    return null;
  }
  return (
    <>
      <button
        aria-pressed={open}
        className="creative__button"
        onClick={() => setOpen((was) => !was)}
        title="The brand's Airtable content"
        type="button"
      >
        <Sheet size={15} />
        Airtable
      </button>
      {open ? (
        <AirtablePanel air={air} onClose={() => setOpen(false)} {...panel} />
      ) : null}
    </>
  );
}
