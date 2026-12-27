import { useEffect, useRef } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { type AirtableContent, airtableLinkOf } from "../../config/airtable";
import { airtableApi } from "../../services/airtableApi";
import { sharingApi } from "../../services/sharingService";
import type { BoardItem } from "../../types";
import { useActiveBrand } from "../brand/ActiveBrand";

/**
 * The active brand's Airtable table, for the frame editor
 * (docs/plans/airtable.md). Whenever its rows load, layers linked to a cell
 * take the cell's value, whether or not the Airtable panel is open.
 */

const errorOf = (err: unknown, fallback: string): string =>
  err instanceof Error ? err.message : fallback;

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

export const useAirtable = ({
  items,
  layers,
  onChange,
}: {
  items: BoardItem[];
  layers: BoardItem[];
  onChange: (items: BoardItem[]) => void;
}) => {
  const kitId = useActiveBrand()?.kit?.id ?? "";
  const me = useSWR("print-me", () => sharingApi.me());
  const studio = me.data?.role === "admin";
  const link = useSWR(kitId ? ["airtable-link", kitId] : null, () =>
    airtableApi.link(kitId)
  );
  const linked = link.data?.link ?? null;
  const content = useSWR(
    linked ? ["airtable-records", kitId, linked.tableId] : null,
    () => airtableApi.records(kitId)
  );

  // Read when the rows arrive, so only new rows start an update.
  const latest = useRef({ items, layers, onChange });
  latest.current = { items, layers, onChange };
  const rows = content.data;
  useEffect(() => {
    if (!(rows && kitId)) {
      return;
    }
    let live = true;
    freshLayers(kitId, rows, latest.current.layers)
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

  return {
    /** Worth a button: a table to use, or the studio can link one. */
    available: Boolean(link.data?.ready && (linked || studio)),
    content,
    kitId,
    link,
    linked,
    studio,
  };
};

export type AirtableState = ReturnType<typeof useAirtable>;
