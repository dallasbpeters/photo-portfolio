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

/**
 * The brand's designs made on the canvas, of some kinds, and the copies
 * filled in from them. The studio (`designer`) opens a design in the canvas
 * editor; anyone fills one in.
 */
export function CanvasDesigns({
  copiesOnly = false,
  decks,
  designer,
  kitId,
  onOpen,
}: {
  /** Leaves the designs out: the page lists them in its own way. */
  copiesOnly?: boolean;
  decks: ClientDeck[];
  designer: boolean;
  kitId: string;
  onOpen: (opened: Opened) => void;
}) {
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

  if (decks.length === 0) {
    return null;
  }
  return (
    <>
      {copiesOnly ? null : (
        <Designs decks={decks} designer={designer} onOpen={onOpen} />
      )}
      {mine.length > 0 ? (
        <>
          <h3 className="client-portal__name">
            {designer ? "Filled in by clients" : "Filled in"}
          </h3>
          <ul className="client-portal__grid">
            {mine.map(({ copy, deck }) => (
              <li className="stationery-tile" key={copy.id}>
                <button
                  className="client-portal__tile"
                  onClick={() => onOpen({ copy, deck })}
                  type="button"
                >
                  <DeckThumb deckId={deck.id} words={copy.words} />
                  <span>{copy.name}</span>
                </button>
                <div className="stationery-tile__foot">
                  <span className="client-portal__note">{deck.name}</span>
                  <Button
                    aria-label={`Delete ${copy.name}`}
                    onClick={() => void remove(copy)}
                    size="icon-sm"
                    type="button"
                    variant="ghost"
                  >
                    <Trash2 size={14} />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

/** The designs themselves: the studio opens one on the canvas, anyone fills one in. */
function Designs({
  decks,
  designer,
  onOpen,
}: {
  decks: ClientDeck[];
  designer: boolean;
  onOpen: (opened: Opened) => void;
}) {
  const navigate = useNavigate();
  // The studio opens a design in the canvas editor; anyone else fills it in.
  const open = (deck: ClientDeck) =>
    designer && deck.boardId
      ? navigate(canvasLink(deck.boardId))
      : onOpen({ deck });
  return (
    <>
      <div>
        <h3 className="client-portal__name">Designed on the canvas</h3>
        <p className="client-portal__note">
          {designer
            ? "Open one in the canvas editor to change anything on it. Clients fill in the words you opened to them, and nothing else."
            : "Open one to fill in your own copy."}
        </p>
      </div>
      <ul className="client-portal__grid">
        {decks.map((deck) => (
          <li className="stationery-tile" key={deck.id}>
            <button
              className="client-portal__tile"
              onClick={() => open(deck)}
              type="button"
            >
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
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
