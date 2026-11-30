import { useState } from "react";
import { useParams } from "react-router-dom";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import {
  GUIDE_SLOTS,
  type GuideSlotId,
  slotLabel,
} from "../../../config/guideSlots.js";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "../../components/ui/select";
import { brandKitsApi } from "../../services/brandKitService";
import type { BoardItem } from "../../types";
import { imageOf } from "../tools/itemContext";
import { useActiveBrand } from "./ActiveBrand";
import { type SlotFill, useSlotFill } from "./useSlotFill";
import "./FrameGuideSlot.css";

function stateOf(fill: SlotFill | undefined, mine: boolean): string {
  if (mine) {
    return "mine";
  }
  return fill ? "filled" : "empty";
}

const SECTIONS = [...new Set(GUIDE_SLOTS.map((s) => s.section))];

/** The words beside a slot: empty, this item, or what fills it and where. */
function fillWords(fill: SlotFill | undefined, mine: boolean): string {
  if (mine) {
    return "This one · remove";
  }
  if (!fill) {
    return "Empty";
  }
  if (fill.missing) {
    return "Gone from its board";
  }
  return fill.board ? `${fill.name} · ${fill.board}` : fill.name;
}

/**
 * On the toolbar of a frame or a picture: puts it into one of the brand
 * guide's slots (config/guideSlots.ts), or takes it out. A slot holds one
 * item, so choosing a slot that is already filled replaces what was there.
 * The guide shows the item live from this board. Null without an active
 * brand or a saved board.
 */
export function FrameGuideSlot({ item }: { item: BoardItem }) {
  const kit = useActiveBrand()?.kit;
  const { boardId } = useParams<{ boardId: string }>();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const { mutate } = useSWRConfig();
  const fills = useSlotFill(kit?.doc.guideSlots ?? [], boardId ?? "", open);
  if (!((item.kind === "frame" || imageOf(item)) && kit && boardId)) {
    return null;
  }
  const holds = (slot: GuideSlotId) =>
    kit.doc.guideSlots.some(
      (s) => s.slot === slot && s.boardId === boardId && s.itemId === item.id
    );
  const change = async (slot: GuideSlotId) => {
    const remove = holds(slot);
    setBusy(true);
    try {
      const fresh = await brandKitsApi.get(kit.id);
      const rest = fresh.doc.guideSlots.filter((s) => s.slot !== slot);
      const saved = await brandKitsApi.save(kit.id, {
        ...fresh.doc,
        guideSlots: remove
          ? rest
          : [...rest, { boardId, itemId: item.id, slot }],
      });
      await mutate(["kit", kit.id], saved, { revalidate: false });
      await mutate((k) => Array.isArray(k) && k[0] === "brand-kits");
      toast.success(
        remove
          ? `Taken out of ${slotLabel(slot)} in ${kit.name}’s brand guide`
          : `Placed in ${slotLabel(slot)} in ${kit.name}’s brand guide`
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Couldn't update the brand guide."
      );
    } finally {
      setBusy(false);
    }
  };
  const placed = GUIDE_SLOTS.filter((s) => holds(s.id));
  const filled = kit.doc.guideSlots.length;
  return (
    <Select
      disabled={busy}
      onOpenChange={setOpen}
      onValueChange={(value) => {
        const slot = GUIDE_SLOTS.find((s) => s.id === String(value));
        if (slot) {
          void change(slot.id);
        }
      }}
      value={null}
    >
      <SelectTrigger
        aria-label="Place in the brand guide"
        size="sm"
        tone="board"
      >
        <SelectValue
          placeholder={
            placed.length
              ? `Guide: ${placed.map((s) => s.label).join(", ")}`
              : `Guide slot · ${filled} of ${GUIDE_SLOTS.length} filled`
          }
        />
      </SelectTrigger>
      <SelectContent fit="content">
        {SECTIONS.map((section) => (
          <SelectGroup key={section}>
            <SelectLabel>{section}</SelectLabel>
            {GUIDE_SLOTS.filter((s) => s.section === section).map((s) => {
              const mine = holds(s.id);
              const fill = fills.get(s.id);
              const state = stateOf(fill, mine);
              return (
                <SelectItem key={s.id} value={s.id}>
                  <span className="guide-slot__row" data-state={state}>
                    <span className="guide-slot__name">{s.label}</span>
                    <span className="guide-slot__fill">
                      {fillWords(fill, mine)}
                    </span>
                  </span>
                </SelectItem>
              );
            })}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
