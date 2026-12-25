import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { useParams } from "@/lib/nextRouterCompat";
import { brandSharingApi } from "../../services/clientBrandsApi";
import type { BoardItem } from "../../types";
import { useActiveBrand } from "./ActiveBrand";

/**
 * On a frame's toolbar: makes this board one of the brand's slide decks, each
 * of its frames a slide. Says so once it is. Taking it off is done in the
 * brand kit, because the copies clients filled in go with it.
 */
export function FrameBrandSlides({ item }: { item: BoardItem }) {
  const brand = useActiveBrand();
  const kit = brand?.client ? null : brand?.kit;
  const { boardId } = useParams<{ boardId: string }>();
  const [busy, setBusy] = useState(false);
  const shows = item.kind === "frame" && Boolean(kit && boardId);
  // The key the brand kit reads it under, so both say the same.
  const { data, mutate } = useSWR(
    shows && kit ? ["brand-sharing", kit.id] : null,
    () => (kit ? brandSharingApi.load(kit.id) : undefined)
  );
  if (!(shows && kit && boardId && data)) {
    return null;
  }
  const deck = data.decks.find((one) => one.boardId === boardId);
  // A card or a letterhead made on the canvas is not a deck.
  if (deck && deck.kind !== "slides") {
    return null;
  }
  const add = async () => {
    setBusy(true);
    try {
      await mutate(await brandSharingApi.addDeck(kit.id, boardId), {
        revalidate: false,
      });
      toast.success(
        `This canvas is now a slide deck of ${kit.name}. Each frame is a slide.`
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add the slides.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      disabled={busy || deck !== undefined}
      onClick={() => void add()}
      size="xs"
      title={
        deck
          ? `This canvas is the slide deck "${deck.name}" of ${kit.name}`
          : `Make this canvas a slide deck of ${kit.name}: each frame is a slide`
      }
      variant="ghost"
    >
      {deck ? "In brand slides" : "Add to brand slides"}
    </Button>
  );
}
