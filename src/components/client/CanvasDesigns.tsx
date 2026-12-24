import { Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import useSWR from "swr";
import type { ClientDeck, DeckCopy } from "../../../config/clientBrand";
import { deckSlides } from "../../boards/present/deckSlides";
import { FrameSlide } from "../../boards/present/FrameSlide";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { boardsApi } from "../../services/portfolioService";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import { withWords } from "./deckWords";
import { canvasLink } from "./makeCanvasDesign";
import "./Stationery.css";
import "./DeckFill.css";

/** A design with its own words, or with a copy's. */
export interface Opened {
  copy?: DeckCopy;
  deck: ClientDeck;
}

/** The words clients put in this brand's canvas designs. */
export const useCopies = (kitId: string) =>
  useSWR(["client-copies", kitId], () => clientBrandsApi.copies(kitId));

/** A design's first slide or side, small, with a copy's words when given. */
export function DeckThumb({
  deckId,
  words,
}: {
  deckId: string;
  words?: Record<string, string>;
}) {
  const { data } = useSWR(["client-deck", deckId], () =>
    clientBrandsApi.deck(deckId)
  );
  const first = useMemo(
    () => deckSlides(withWords(data?.items ?? [], words ?? {}))[0],
    [data, words]
  );
  return first?.kind === "frame" ? (
    <span
      className="deck-fill__thumb"
      style={{ aspectRatio: `${first.frame.width} / ${first.frame.height}` }}
    >
      <FrameSlide frame={first.frame} layers={first.layers} />
    </span>
  ) : (
    <span className="stationery-tile__sheet" />
  );
}

/** Every side of a canvas design (a card's front and back), small. */
export function DeckSides({ deckId }: { deckId: string }) {
  const { data } = useSWR(["client-deck", deckId], () =>
    clientBrandsApi.deck(deckId)
  );
  const sides = useMemo(
    () => deckSlides(data?.items ?? []).filter((s) => s.kind === "frame"),
    [data]
  );
  return (
    <>
      {sides.map((side) =>
        side.kind === "frame" ? (
          <span
            className="deck-fill__thumb"
            key={side.frame.id}
            style={{
              aspectRatio: `${side.frame.width} / ${side.frame.height}`,
            }}
          >
            <FrameSlide frame={side.frame} layers={side.layers} />
          </span>
        ) : null
      )}
    </>
  );
}

/** The copies clients filled in from these designs, and how to delete one. */
const useFilledCopies = (kitId: string, decks: ClientDeck[]) => {
  const { confirm } = useConfirm();
  const { data: copies, mutate } = useCopies(kitId);
  const mine = (copies ?? []).flatMap((copy) => {
    const deck = decks.find((one) => one.id === copy.deckId);
    return deck ? [{ copy, deck }] : [];
  });
  const remove = async (copy: DeckCopy) => {
    const ok = await confirm({
      confirmLabel: "Delete",
      description:
        "It is gone for everyone this brand is shared with. This can't be undone.",
      destructive: true,
      title: `Delete "${copy.name}"?`,
    });
    if (!ok) {
      return;
    }
    try {
      await clientBrandsApi.deleteCopy(kitId, copy.id);
      await mutate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete it");
    }
  };
  return { mine, remove };
};

/** A copy a client filled in, as a tile. */
function CopyTile({
  copy,
  deck,
  note,
  onOpen,
  onRemove,
}: {
  copy: DeckCopy;
  deck: ClientDeck;
  note: string;
  onOpen: (opened: Opened) => void;
  onRemove: (copy: DeckCopy) => Promise<void>;
}) {
  return (
    <li className="stationery-tile">
      <button
        className="client-portal__tile"
        onClick={() => onOpen({ copy, deck })}
        type="button"
      >
        <DeckThumb deckId={deck.id} words={copy.words} />
        <span>{copy.name}</span>
      </button>
      <div className="stationery-tile__foot">
        <span className="client-portal__note">{note}</span>
        <Button
          aria-label={`Delete ${copy.name}`}
          onClick={() => void onRemove(copy)}
          size="icon-sm"
          type="button"
          variant="ghost"
        >
          <Trash2 size={14} />
        </Button>
      </div>
    </li>
  );
}

/** A design itself, as a tile: the studio opens it on the canvas, anyone fills it in. */
function DesignTile({
  deck,
  decks,
  boards,
  designer,
  onDesign,
  onPairCard,
  onRemove,
  onOpen,
}: {
  deck: ClientDeck;
  decks: ClientDeck[];
  boards: { id: string; title: string }[];
  designer: boolean;
  onDesign?: (deckId: string, boardId: string) => Promise<void>;
  onPairCard?: (frontId: string, backId: string | null) => Promise<void>;
  onRemove?: (deck: ClientDeck) => Promise<void>;
  onOpen: (opened: Opened) => void;
}) {
  const navigate = useNavigate();
  const [canvasId, setCanvasId] = useState(deck.boardId ?? boards[0]?.id ?? "");
  const open = () =>
    designer && deck.boardId
      ? navigate(canvasLink(deck.boardId))
      : onOpen({ deck });
  return (
    <li className="stationery-tile">
      <button className="client-portal__tile" onClick={open} type="button">
        <DeckThumb deckId={deck.id} />
        <span>{deck.name}</span>
      </button>
      <div className="deck-fill__tile-actions">
        {designer && onDesign ? (
          <>
            <label className="client-portal__note">
              Canvas
              <select
                aria-label={`Canvas for ${deck.name}`}
                onChange={(event) => setCanvasId(event.target.value)}
                value={canvasId}
              >
                {boards.map((board) => (
                  <option key={board.id} value={board.id}>
                    {board.title}
                  </option>
                ))}
              </select>
            </label>
            <Button
              disabled={!canvasId}
              onClick={() => void onDesign(deck.id, canvasId)}
              size="sm"
              type="button"
              variant="ghost"
            >
              Design
            </Button>
          </>
        ) : null}
        <Button onClick={() => onOpen({ deck })} size="sm" type="button">
          Fill in
        </Button>
        {designer &&
        deck.kind === "card" &&
        onPairCard &&
        !decks.some((candidate) => candidate.pairedDeckId === deck.id) ? (
          <label className="client-portal__note">
            Card back
            <select
              aria-label={`Card back for ${deck.name}`}
              onChange={(event) =>
                void onPairCard(deck.id, event.target.value || null)
              }
              value={deck.pairedDeckId ?? ""}
            >
              <option value="">No back paired</option>
              {decks
                .filter(
                  (candidate) =>
                    candidate.kind === "card" &&
                    candidate.id !== deck.id &&
                    !decks.some((front) => front.pairedDeckId === candidate.id)
                )
                .map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name}
                  </option>
                ))}
            </select>
          </label>
        ) : null}
        {onRemove ? (
          <Button
            aria-label={`Remove ${deck.name} from the client page`}
            onClick={() => void onRemove(deck)}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <Trash2 size={14} />
          </Button>
        ) : null}
      </div>
    </li>
  );
}

interface CanvasProps {
  decks: ClientDeck[];
  designer: boolean;
  kitId: string;
  onOpen: (opened: Opened) => void;
}

/**
 * The canvas designs and the copies filled in from them, as bare tiles, for
 * a page that shows them in one grid with its other designs.
 */
export function CanvasDesignTiles({
  decks,
  designer,
  kitId,
  onRemoveDeck,
  onPairCard,
  onDesign,
  onOpen,
}: CanvasProps & {
  onRemoveDeck?: (deck: ClientDeck) => Promise<void>;
  onPairCard?: (frontId: string, backId: string | null) => Promise<void>;
  onDesign?: (deckId: string, boardId: string) => Promise<void>;
}) {
  const { data: boards = [] } = useSWR(
    designer ? ["boards-for-canvas-design"] : null,
    () => boardsApi.list()
  );
  const primaryDecks = designer
    ? decks
    : decks.filter(
        (deck) => !decks.some((front) => front.pairedDeckId === deck.id)
      );
  const { mine, remove } = useFilledCopies(kitId, primaryDecks);
  return (
    <>
      {primaryDecks.map((deck) => (
        <DesignTile
          boards={boards.filter(
            (board) =>
              board.id === deck.boardId ||
              !decks.some(
                (other) => other.id !== deck.id && other.boardId === board.id
              )
          )}
          deck={deck}
          decks={primaryDecks}
          designer={designer}
          key={deck.id}
          onDesign={onDesign}
          onOpen={onOpen}
          onPairCard={onPairCard}
          onRemove={onRemoveDeck}
        />
      ))}
      {mine.map(({ copy, deck }) => (
        <CopyTile
          copy={copy}
          deck={deck}
          key={copy.id}
          note={`Filled in from ${deck.name}`}
          onOpen={onOpen}
          onRemove={remove}
        />
      ))}
    </>
  );
}

/**
 * The copies filled in from the brand's canvas designs, under a heading.
 * The designs themselves are listed by the page.
 */
export function CanvasDesigns({ decks, designer, kitId, onOpen }: CanvasProps) {
  const { mine, remove } = useFilledCopies(kitId, decks);
  if (decks.length === 0 || mine.length === 0) {
    return null;
  }
  return (
    <>
      <h3 className="client-portal__name">
        {designer ? "Filled in by clients" : "Filled in"}
      </h3>
      <ul className="client-portal__grid">
        {mine.map(({ copy, deck }) => (
          <CopyTile
            copy={copy}
            deck={deck}
            key={copy.id}
            note={deck.name}
            onOpen={onOpen}
            onRemove={remove}
          />
        ))}
      </ul>
    </>
  );
}
