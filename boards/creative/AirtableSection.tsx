import { Link2Off, RefreshCw } from "lucide-react";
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
import { sharingApi } from "../../services/sharingService";
import type { BoardItem } from "../../types";
import { useActiveBrand } from "../brand/ActiveBrand";
import { FoldSection } from "./FoldSection";
import "./AirtableSection.css";

/**
 * The brand's Airtable table in the frame editor's panel
 * (docs/plans/airtable.md). Pick a row, then click a field: text goes in as
 * a text layer, a picture as a picture layer, both linked to the cell. With
 * a layer of that kind selected, the field fills it instead. Linked layers
 * take the cell's new value each time the rows load.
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

/** Each linked layer brought to its cell's value; pictures copied first. */
const freshLayers = async (
  kitId: string,
  content: AirtableContent,
  layers: readonly BoardItem[]
): Promise<Map<string, Partial<BoardItem>>> => {
  const changes = new Map<string, Partial<BoardItem>>();
  for (const layer of layers) {
    const link = airtableLinkOf(layer.config);
    if (link?.kitId !== kitId) {
      continue;
    }
    const value = content.records.find((r) => r.id === link.recordId)?.values[
      link.fieldId
    ];
    if (value?.kind === "text" && value.text !== layer.body) {
      changes.set(layer.id, { body: value.text });
    }
    if (value?.kind === "picture" && value.pictureId !== link.pictureId) {
      // biome-ignore lint/performance/noAwaitInLoops: one copy at a time; most designs link one or two pictures.
      const { url } = await airtableApi.picture(
        kitId,
        link.recordId,
        value.pictureId
      );
      changes.set(layer.id, {
        config: {
          ...(layer.config ?? {}),
          airtable: { ...link, pictureId: value.pictureId },
        },
        imageUrl: url,
        thumbUrl: url,
      });
    }
  }
  return changes;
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
    return <p className="creative__hint">{errorOf(bases.error, "")}</p>;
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
    <div className="airtable-section">
      <p className="creative__hint">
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
          value={tableId}
        />
      ) : null}
      <div className="airtable-section__actions">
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

/** The kit's rows: pick one, click a field to place it. */
function TableRows({
  content,
  items,
  kitId,
  label,
  onChange,
  onChangeTable,
  onPlace,
  onRefresh,
  selected,
}: {
  content: AirtableContent;
  items: BoardItem[];
  kitId: string;
  label: string;
  onChange: (items: BoardItem[]) => void;
  onChangeTable: (() => void) | null;
  onPlace: (place: AirtablePlace) => void;
  onRefresh: () => void;
  selected: BoardItem | null;
}) {
  const [recordId, setRecordId] = useState("");
  const [busy, setBusy] = useState(false);
  const { fields, records } = content;
  const record = records.find((r) => r.id === recordId) ?? records[0];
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

  return (
    <div className="airtable-section">
      <span className="airtable-section__table">{label}</span>
      {records.length ? (
        <OptionSelect
          aria-label="Airtable row"
          onValueChange={setRecordId}
          options={records.map((r) => ({
            label: titleOf(content, r.values),
            value: r.id,
          }))}
          size="sm"
          value={record?.id ?? ""}
        />
      ) : (
        <p className="creative__hint">The table has no rows yet.</p>
      )}
      {record ? (
        <div className="airtable-section__fields">
          {fields.map((field) => {
            const value = record.values[field.id];
            return value ? (
              <button
                className="airtable-section__field"
                disabled={busy}
                key={field.id}
                onClick={() => void place(field.id, value)}
                title={
                  value.kind === "text"
                    ? "Add as text, or fill the selected text"
                    : "Add as a picture, or fill the selected picture"
                }
                type="button"
              >
                <span className="airtable-section__name">{field.name}</span>
                {value.kind === "text" ? (
                  <span className="airtable-section__value">{value.text}</span>
                ) : (
                  <img
                    alt={field.name}
                    className="airtable-section__picture"
                    height={48}
                    src={value.preview}
                    width={48}
                  />
                )}
              </button>
            ) : null;
          })}
        </div>
      ) : null}
      {selected && selectedLink ? (
        <div className="airtable-section__linked">
          <span className="creative__hint">
            {`Linked to ${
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
      <div className="airtable-section__actions">
        {onChangeTable ? (
          <Button onClick={onChangeTable} size="sm" variant="ghost">
            Change table
          </Button>
        ) : null}
        <Button onClick={onRefresh} size="sm" variant="outline">
          <RefreshCw />
          Refresh
        </Button>
      </div>
    </div>
  );
}

export function AirtableSection({
  items,
  layers,
  onChange,
  onPlace,
  selected,
}: {
  items: BoardItem[];
  layers: BoardItem[];
  onChange: (items: BoardItem[]) => void;
  onPlace: (place: AirtablePlace) => void;
  selected: BoardItem | null;
}) {
  const kit = useActiveBrand()?.kit ?? null;
  const kitId = kit?.id ?? "";
  const me = useSWR("print-me", () => sharingApi.me());
  const studio = me.data?.role === "admin";
  const link = useSWR(kitId ? ["airtable-link", kitId] : null, () =>
    airtableApi.link(kitId)
  );
  const linked = Boolean(link.data?.link);
  const content = useSWR(
    linked ? ["airtable-records", kitId, link.data?.link?.tableId] : null,
    () => airtableApi.records(kitId)
  );
  const [changing, setChanging] = useState(false);
  // Read when the rows arrive, so only new rows start an update.
  const latest = useRef({ items, layers, onChange });
  latest.current = { items, layers, onChange };

  // Each load of the rows brings the linked layers up to date.
  const rows = content.data;
  useEffect(() => {
    const data = rows;
    if (!(data && kitId)) {
      return;
    }
    let live = true;
    freshLayers(kitId, data, latest.current.layers)
      .then((changes) => {
        if (!(live && changes.size)) {
          return;
        }
        latest.current.onChange(
          latest.current.items.map((item) => {
            const change = changes.get(item.id);
            return change ? { ...item, ...change } : item;
          })
        );
        toast.success(
          `Updated ${changes.size} layer${changes.size === 1 ? "" : "s"} from Airtable`
        );
      })
      .catch((err) =>
        toast.error(errorOf(err, "Could not update from Airtable"))
      );
    return () => {
      live = false;
    };
  }, [rows, kitId]);

  const hint = (words: string) => <p className="creative__hint">{words}</p>;
  const body = (() => {
    if (!kit) {
      return hint(
        "Choose a brand in the Brand section to see its Airtable table."
      );
    }
    if (!link.data) {
      return hint("Loading…");
    }
    if (!link.data.ready) {
      return hint("Airtable is not set up yet.");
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
        label={link.data.link?.label ?? ""}
        onChange={onChange}
        onChangeTable={studio ? () => setChanging(true) : null}
        onPlace={onPlace}
        onRefresh={() => void content.mutate()}
        selected={selected}
      />
    );
  })();

  return (
    <FoldSection id="rail-airtable" title="Airtable">
      {body}
    </FoldSection>
  );
}
