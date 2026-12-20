import useSWR from "swr";
import { STATIONERY_SIDES, type Stationery } from "../../../config/clientBrand";
import type { BrandKit } from "../../services/brandKitService";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { DeckSides } from "../client/CanvasDesigns";
import { StationerySide } from "../client/StationerySection";
import "../client/Stationery.css";
import "../client/DeckFill.css";

/** The brand's business cards from its deliverables. */
export interface GuideCards {
  /** Cards designed on the canvas. */
  decks: { id: string; name: string }[];
  /** Cards the studio designed with settings; a client's own copies are not. */
  designs: Stationery[];
}

const NONE: GuideCards = { decks: [], designs: [] };

/**
 * The business cards in the brand's deliverables, for its guide. Read by the
 * admin and by a client the brand is shared with; the public guide has no
 * way to them, and keeps the cards placed from a board.
 */
export const useGuideCards = (
  kit: BrandKit | undefined,
  reader: { authed: boolean; client: boolean }
): GuideCards => {
  const open = kit && (reader.authed || reader.client);
  const { data } = useSWR(
    open ? ["guide-cards", kit.id, reader.authed] : null,
    async (): Promise<GuideCards> => {
      const id = kit?.id ?? "";
      const [home, stationery] = await Promise.all([
        clientBrandsApi.home(reader.authed ? id : null).catch(() => null),
        clientBrandsApi.stationery(id).catch(() => [] as Stationery[]),
      ]);
      const brand = home?.brands.find((b) => b.id === id);
      return {
        decks: (brand?.decks ?? [])
          .filter((deck) => deck.kind === "card")
          .map(({ id: deckId, name }) => ({ id: deckId, name })),
        designs: stationery.filter((s) => s.design && s.kind === "card"),
      };
    }
  );
  return data ?? NONE;
};

export const hasGuideCards = (cards: GuideCards): boolean =>
  cards.decks.length + cards.designs.length > 0;

/** Each card, its front beside its back, with its name under it. */
export function GuideCardList({
  cards,
  kit,
}: {
  cards: GuideCards;
  kit: BrandKit;
}) {
  return (
    <div className="guide-cards">
      {cards.designs.map((item) => (
        <figure className="guide-cards__card" key={item.id}>
          <div className="hub-in-use__pair">
            {STATIONERY_SIDES.card.map((side) => (
              <StationerySide item={item} key={side} kit={kit} side={side} />
            ))}
          </div>
          <figcaption className="guide-cards__name">{item.name}</figcaption>
        </figure>
      ))}
      {cards.decks.map((deck) => (
        <figure className="guide-cards__card" key={deck.id}>
          <div className="hub-in-use__pair">
            <DeckSides deckId={deck.id} />
          </div>
          <figcaption className="guide-cards__name">{deck.name}</figcaption>
        </figure>
      ))}
    </div>
  );
}
