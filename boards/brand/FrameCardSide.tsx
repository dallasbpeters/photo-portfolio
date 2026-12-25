import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { useParams } from "@/lib/nextRouterCompat";
import { brandSharingApi } from "../../services/clientBrandsApi";
import type { BoardItem } from "../../types";
import { type CardSide, cardSideOf } from "../present/deckSlides";
import { useActiveBrand } from "./ActiveBrand";

/**
 * On a frame's toolbar, when the board is one of the brand's business cards:
 * marks the frame as the card's front or its back. The client area then shows
 * those two frames as the card's sides, whatever else is on the board
 * (deckSlides.ts cardSides). Clicking the marked side again takes it off.
 */

const SIDES: [CardSide, string][] = [
  ["front", "Card front"],
  ["back", "Card back"],
];

export function FrameCardSide({
  item,
  onPatch,
}: {
  item: BoardItem;
  onPatch?: (patch: Partial<BoardItem>) => void;
}) {
  const brand = useActiveBrand();
  const kit = brand?.client ? null : brand?.kit;
  const { boardId } = useParams<{ boardId: string }>();
  const shows = item.kind === "frame" && Boolean(kit && boardId && onPatch);
  // The key the brand kit reads it under, so both say the same.
  const { data } = useSWR(
    shows && kit ? ["brand-sharing", kit.id] : null,
    () => (kit ? brandSharingApi.load(kit.id) : undefined)
  );
  const deck = data?.decks.find((one) => one.boardId === boardId);
  if (!(shows && onPatch && deck?.kind === "card")) {
    return null;
  }
  const marked = cardSideOf(item);
  return (
    <>
      {SIDES.map(([side, label]) => (
        <Button
          aria-pressed={marked === side}
          key={side}
          onClick={() =>
            onPatch({
              config: {
                ...item.config,
                cardSide: marked === side ? null : side,
              },
            })
          }
          size="xs"
          title={
            marked === side
              ? `This frame is the ${side} of "${deck.name}". Click to unmark it.`
              : `Make this frame the ${side} of the business card "${deck.name}"`
          }
          variant={marked === side ? "selected" : "ghost"}
        >
          {label}
        </Button>
      ))}
    </>
  );
}
