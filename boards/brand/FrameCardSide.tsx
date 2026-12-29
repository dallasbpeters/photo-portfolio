import { toast } from "sonner";
import useSWR from "swr";
import { Button } from "@/components/ui/button";
import { useParams } from "@/lib/nextRouterCompat";
import { OptionSelect } from "../../components/ui/option-select";
import type { BrandDeck } from "../../config/clientBrand";
import { brandSharingApi } from "../../services/clientBrandsApi";
import { boardsApi } from "../../services/portfolioService";
import type { BoardItem } from "../../types";
import { type CardSide, cardSideOf } from "../present/deckSlides";
import { useActiveBrand } from "./ActiveBrand";

/**
 * On a frame's toolbar, when the frame is a business card.
 *
 * A card that is a frame of its own (a board of many cards): a "Back" list
 * of the other card frames on the board. Picking one pairs it as this
 * card's back, the same pairing the client area makes (pairedDeckId), so
 * the design screen, the PDF and the print mockup all take it.
 *
 * A board that is one whole card: marks the frame as the card's front or
 * its back (deckSlides.ts cardSides). Clicking the marked side again takes
 * it off.
 */

const SIDES: [CardSide, string][] = [
  ["front", "Card front"],
  ["back", "Card back"],
];

/** Where another frame sits from this one, so two "Business card"s differ. */
const whereFrom = (from: BoardItem, to: BoardItem | undefined): string => {
  if (!to) {
    return "";
  }
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? "to the right" : "to the left";
  }
  return dy >= 0 ? "below" : "above";
};

/** The pairing list for a card frame: its back, picked from the board. */
function PairBack({
  boardId,
  deck,
  decks,
  item,
  kitId,
  onPaired,
}: {
  boardId: string;
  deck: BrandDeck;
  decks: BrandDeck[];
  item: BoardItem;
  kitId: string;
  onPaired: () => void;
}) {
  const { data: board } = useSWR(["card-pair-board", boardId], () =>
    boardsApi.get(boardId)
  );
  const frames = board?.items ?? [];
  const frontOf = decks.find((one) => one.pairedDeckId === deck.id);
  if (frontOf) {
    return (
      <span className="board-toolbar__status">Back of {frontOf.name}</span>
    );
  }
  const candidates = decks.filter(
    (one) =>
      one.id !== deck.id &&
      one.kind === "card" &&
      one.boardId === boardId &&
      one.frameId &&
      // A back belongs to one front.
      !decks.some(
        (front) => front.id !== deck.id && front.pairedDeckId === one.id
      )
  );
  const labelOf = (one: BrandDeck) => {
    const where = whereFrom(
      item,
      frames.find((f) => f.id === one.frameId)
    );
    return where ? `${one.name}, ${where}` : one.name;
  };
  const pair = async (backId: string | null) => {
    try {
      await brandSharingApi.pairCard(kitId, deck.id, backId);
      onPaired();
      toast.success(backId ? "Card back paired" : "Card back removed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not pair the cards");
    }
  };
  return (
    <OptionSelect
      aria-label={`Card back for ${deck.name}`}
      id={`frame-card-back-${item.id}`}
      onValueChange={(value) => void pair(value || null)}
      options={[
        { label: "No back", value: "" },
        ...candidates.map((one) => ({ label: labelOf(one), value: one.id })),
      ]}
      size="sm"
      value={deck.pairedDeckId ?? ""}
    />
  );
}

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
  const { data, mutate } = useSWR(
    shows && kit ? ["brand-sharing", kit.id] : null,
    () => (kit ? brandSharingApi.load(kit.id) : undefined)
  );
  const decks = data?.decks ?? [];
  // This frame's own card: a design that is this one frame.
  const own = decks.find(
    (one) =>
      one.kind === "card" && one.boardId === boardId && one.frameId === item.id
  );
  if (shows && kit && boardId && own) {
    return (
      <PairBack
        boardId={boardId}
        deck={own}
        decks={decks}
        item={item}
        kitId={kit.id}
        onPaired={() => void mutate()}
      />
    );
  }
  // A whole board as one card: mark the frame as a side.
  const deck = decks.find((one) => one.boardId === boardId && !one.frameId);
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
