import { useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { useParams } from "@/lib/nextRouterCompat";
import { useConfirm } from "../../components/admin/ConfirmProvider";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import type { DeckKind } from "../../config/clientBrand";
import {
  DELIVERABLE_TYPES,
  deliverableKey,
  isSlideDeliverable,
  isStationeryDeliverable,
  stationeryKindOf,
} from "../../config/kitDeliverables";
import { brandKitsApi } from "../../services/brandKitService";
import { brandSharingApi } from "../../services/clientBrandsApi";
import type { BoardItem } from "../../types";
import { imageOf } from "../tools/itemContext";
import { useActiveBrand } from "./ActiveBrand";

const OTHER = "__other";
const REMOVE = "__remove";

const stationeryKind = (label: string | null): DeckKind | null => {
  if (!(label && isStationeryDeliverable({ label }))) {
    return null;
  }
  return stationeryKindOf(label);
};

const syncCanvasDeck = async (
  kitId: string,
  boardId: string,
  frameId: string,
  label: string | null,
  isFrame: boolean
): Promise<void> => {
  const current = await brandSharingApi.load(kitId);
  const existing = current.decks.find(
    (deck) => deck.boardId === boardId && deck.frameId === frameId
  );
  // A slide joins its canvas's one deck: the whole board, never this frame.
  if (label && isFrame && isSlideDeliverable({ label })) {
    const hasDeck = current.decks.some(
      (deck) =>
        deck.boardId === boardId && deck.kind === "slides" && !deck.frameId
    );
    if (!hasDeck) {
      await brandSharingApi.addDeck(kitId, boardId, undefined, "slides");
    }
    return;
  }
  const kind = stationeryKind(label);
  if (kind && label && isFrame) {
    await brandSharingApi.addDeck(kitId, boardId, label, kind, frameId);
    return;
  }
  if (label && isFrame) {
    await brandSharingApi.addDeck(
      kitId,
      boardId,
      label,
      "deliverable",
      frameId
    );
    return;
  }
  if (existing) {
    await brandSharingApi.removeDeck(kitId, existing.id);
  }
};

/**
 * On the toolbar of a frame or a picture: adds it to the brand kit as a
 * deliverable of a type, a flyer cover or a poster (config/kitDeliverables.ts),
 * or takes it off. The brand guide shows it live from this board, and a
 * checklist line naming the type is answered by it. Null without an active
 * brand or a saved board.
 */
export function FrameKitDeliverable({ item }: { item: BoardItem }) {
  const kit = useActiveBrand()?.kit;
  const { boardId } = useParams<{ boardId: string }>();
  const { prompt } = useConfirm();
  const [busy, setBusy] = useState(false);
  const { mutate } = useSWRConfig();
  if (!((item.kind === "frame" || imageOf(item)) && kit && boardId)) {
    return null;
  }
  const key = deliverableKey({ boardId, itemId: item.id });
  const mine = (kit.doc.deliverables ?? []).find(
    (d) => deliverableKey(d) === key
  );

  /** Saves this item as `label`, or takes it off with null. */
  const save = async (label: string | null) => {
    setBusy(true);
    try {
      const fresh = await brandKitsApi.get(kit.id);
      const rest = (fresh.doc.deliverables ?? []).filter(
        (d) => deliverableKey(d) !== key
      );
      const saved = await brandKitsApi.save(kit.id, {
        ...fresh.doc,
        deliverables: label
          ? [...rest, { boardId, itemId: item.id, label }]
          : rest,
      });
      await mutate(["kit", kit.id], saved, { revalidate: false });
      await mutate((k) => Array.isArray(k) && k[0] === "brand-kits");
      try {
        await syncCanvasDeck(
          kit.id,
          boardId,
          item.id,
          label,
          item.kind === "frame"
        );
        await mutate(["client-home", kit.id]);
      } catch (error) {
        toast.error(
          error instanceof Error
            ? `Saved, but client fill-in couldn't be updated: ${error.message}`
            : "Saved, but client fill-in couldn't be updated"
        );
        return;
      }
      toast.success(
        label
          ? `Added to ${kit.name}’s brand kit as ${label}`
          : `Taken off ${kit.name}’s brand kit`
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't update the brand kit."
      );
    } finally {
      setBusy(false);
    }
  };

  const pick = async (value: string) => {
    if (value === REMOVE) {
      await save(null);
      return;
    }
    if (value !== OTHER) {
      await save(value);
      return;
    }
    const typed = await prompt({
      confirmLabel: "Add",
      defaultValue: mine?.label ?? "",
      description: "What it is, as the brand guide and the checklist name it.",
      placeholder: "Event invitation",
      title: "Add to the brand kit as…",
    });
    if (typed?.trim()) {
      await save(typed.trim());
    }
  };

  const own = (kit.doc.deliverables ?? [])
    .map((d) => d.label)
    .filter(
      (label) =>
        !DELIVERABLE_TYPES.some((type) => type === label) && label !== ""
    );
  const types = [...DELIVERABLE_TYPES, ...new Set(own)];
  return (
    <Select
      disabled={busy}
      onValueChange={(value) => {
        if (value) {
          void pick(String(value));
        }
      }}
      value={null}
    >
      <SelectTrigger aria-label="Add to the brand kit" size="sm" tone="board">
        <SelectValue
          placeholder={mine ? `Kit: ${mine.label}` : "Add to brand kit"}
        />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>Add to the brand kit as</SelectLabel>
          {types.map((type) => (
            <SelectItem key={type} value={type}>
              {type}
              {mine?.label === type ? " · this one" : ""}
            </SelectItem>
          ))}
          <SelectItem value={OTHER}>Other type…</SelectItem>
        </SelectGroup>
        {mine ? (
          <>
            <SelectSeparator />
            <SelectItem value={REMOVE}>Take off the brand kit</SelectItem>
          </>
        ) : null}
      </SelectContent>
    </Select>
  );
}
