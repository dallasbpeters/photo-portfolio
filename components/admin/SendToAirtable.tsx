import { Send } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { imagesAirtableApi } from "../../services/airtableApi";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import "./SendToAirtable.css";

/**
 * Sends a collection's images to an Airtable table, one row per image
 * (api/_lib/imagesAirtable.ts). The table chosen is kept for next time, so
 * a second press only adds what is new.
 */

const keyOf = (collectionId: string) => `send-to-airtable:${collectionId}`;

const images = (n: number) => `${n} image${n === 1 ? "" : "s"}`;

/** "Added 2 images and updated 3 images in Airtable." */
export const sentMessage = ({
  added,
  updated,
}: {
  added: number;
  updated: number;
}): string => {
  const done = [
    added ? `added ${images(added)}` : "",
    updated ? `updated ${images(updated)}` : "",
  ].filter(Boolean);
  if (done.length === 0) {
    return "Airtable is already up to date.";
  }
  const text = `${done.join(" and ")} in Airtable.`;
  return text.charAt(0).toUpperCase() + text.slice(1);
};

interface Target {
  baseId: string;
  tableId: string;
}

const savedTarget = (collectionId: string): Target => {
  try {
    const raw = JSON.parse(localStorage.getItem(keyOf(collectionId)) ?? "{}");
    return {
      baseId: typeof raw.baseId === "string" ? raw.baseId : "",
      tableId: typeof raw.tableId === "string" ? raw.tableId : "",
    };
  } catch {
    return { baseId: "", tableId: "" };
  }
};

export function SendToAirtable({ collectionId }: { collectionId: string }) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<Target>(() => savedTarget(collectionId));
  const [sending, setSending] = useState(false);
  const bases = useSWR(open ? "airtable-bases" : null, imagesAirtableApi.bases);
  const tables = useSWR(
    open && target.baseId ? ["airtable-tables", target.baseId] : null,
    () => imagesAirtableApi.tables(target.baseId)
  );

  useEffect(() => {
    localStorage.setItem(keyOf(collectionId), JSON.stringify(target));
  }, [collectionId, target]);

  const send = async () => {
    setSending(true);
    try {
      const result = await imagesAirtableApi.send(
        collectionId,
        target.baseId,
        target.tableId
      );
      toast.success(sentMessage(result));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send the images");
    } finally {
      setSending(false);
    }
  };

  const error = bases.error ?? tables.error;
  return (
    <>
      <Button onClick={() => setOpen(true)} type="button" variant="ghost">
        <Send aria-hidden size={14} /> Send to Airtable
      </Button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send to Airtable</DialogTitle>
            <DialogDescription>
              {error instanceof Error
                ? error.message
                : "One row per image. The table needs an Attachment field. A URL field lets a second send update what is already there."}
            </DialogDescription>
          </DialogHeader>
          <div className="send-airtable__pickers">
            <Select
              items={(bases.data ?? []).map((b) => ({
                label: b.name,
                value: b.id,
              }))}
              onValueChange={(value) => {
                if (value !== null) {
                  setTarget({ baseId: value, tableId: "" });
                }
              }}
              value={target.baseId}
            >
              <SelectTrigger aria-label="Airtable base" disabled={!bases.data}>
                <SelectValue placeholder="Base" />
              </SelectTrigger>
              <SelectContent>
                {(bases.data ?? []).map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              items={(tables.data ?? []).map((t) => ({
                label: t.name,
                value: t.id,
              }))}
              onValueChange={(value) => {
                if (value !== null) {
                  setTarget((now) => ({ ...now, tableId: value }));
                }
              }}
              value={target.tableId}
            >
              <SelectTrigger
                aria-label="Airtable table"
                disabled={!tables.data}
              >
                <SelectValue placeholder="Table" />
              </SelectTrigger>
              <SelectContent>
                {(tables.data ?? []).map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              disabled={!(target.baseId && target.tableId) || sending}
              onClick={() => void send()}
              type="button"
            >
              <Send aria-hidden size={14} />
              {sending ? "Sending…" : "Send"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
