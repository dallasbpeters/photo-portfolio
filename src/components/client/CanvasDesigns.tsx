import { Trash2 } from "lucide-react";
import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import useSWR from "swr";
import type { ClientDeck, DeckCopy } from "../../../config/clientBrand";
import { deckSlides } from "../../boards/present/deckSlides";
import { FrameSlide } from "../../boards/present/FrameSlide";
import { clientBrandsApi } from "../../services/clientBrandsApi";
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
  designer,
  onRemove,
  onOpen,
}: {
  deck: ClientDeck;
  designer: boolean;
  onRemove?: (deck: ClientDeck) => Promise<void>;
  onOpen: (opened: Opened) => void;
}) {
  const navigate = useNavigate();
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
        {designer && deck.boardId ? (
          <Button
            nativeButton={false}
            render={<Link to={canvasLink(deck.boardId)} />}
            size="sm"
            variant="ghost"
          >
            Design
          </Button>
        ) : null}
        <Button onClick={() => onOpen({ deck })} size="sm" type="button">
          Fill in
        </Button>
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
  onOpen,
}: CanvasProps & {
  onRemoveDeck?: (deck: ClientDeck) => Promise<void>;
}) {
  const { mine, remove } = useFilledCopies(kitId, decks);
  return (
    <>
      {decks.map((deck) => (
        <DesignTile
          deck={deck}
          designer={designer}
          key={deck.id}
          onOpen={onOpen}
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
