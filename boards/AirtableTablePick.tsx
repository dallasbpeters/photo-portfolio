import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "../components/ui/button";
import { OptionSelect } from "../components/ui/option-select";
import type { KitAirtable } from "../config/airtable";
import { airtableApi } from "../services/airtableApi";
import "./AirtableTablePick.css";

/** One of the studio's Airtable tables: its base first, then the table. */

const errorOf = (err: unknown, fallback: string): string =>
  err instanceof Error ? err.message : fallback;

export function AirtableTablePick({
  hint,
  kitId,
  onPick,
  verb,
}: {
  /** What the table is for. */
  hint: string;
  kitId: string;
  onPick: (table: KitAirtable) => Promise<void> | void;
  /** On the button: "Link table". */
  verb: string;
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
  const failed = bases.error ?? tables.error;
  if (failed) {
    return (
      <p className="airtable-pick__hint">
        {errorOf(failed, "Could not load the bases")}
      </p>
    );
  }
  const base = bases.data?.find((b) => b.id === baseId);
  const table = tables.data?.find((t) => t.id === tableId);
  const pick = async () => {
    if (!(base && table)) {
      return;
    }
    setSaving(true);
    try {
      await onPick({ baseId, label: `${base.name} / ${table.name}`, tableId });
    } catch (err) {
      toast.error(errorOf(err, "Could not use that table"));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="airtable-pick">
      <p className="airtable-pick__hint">{hint}</p>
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
      <div className="airtable-pick__actions">
        <Button
          disabled={!table || saving}
          onClick={() => void pick()}
          size="sm"
        >
          {verb}
        </Button>
      </div>
    </div>
  );
}
