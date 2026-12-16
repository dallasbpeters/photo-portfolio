import { X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import useSWR from "swr";
import { type BrandDeck, MAX_DECK_NAME } from "../../../config/clientBrand";
import type { BrandKit } from "../../services/brandKitService";
import {
  brandSharingApi,
  clientBrandsApi,
} from "../../services/clientBrandsApi";
import { boardsApi } from "../../services/portfolioService";
import { useDeckDownload } from "../client/useDeckDownload";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { OptionSelect } from "../ui/option-select";
import { useBrandSharing } from "./BrandKitClients";
import "./CollectionClients.css";

const said = (e: unknown, fallback: string) =>
  toast.error(e instanceof Error ? e.message : fallback);

/** The brand's slide decks: boards whose frames are the slides. */
export function BrandKitDecks({ kit }: { kit: BrandKit }) {
  const { data, mutate } = useBrandSharing(kit.id);
  const { data: boards } = useSWR(["boards-for-decks"], () => boardsApi.list());
  const [name, setName] = useState("");
  const [making, setMaking] = useState<string | null>(null);
  const all = data?.decks ?? [];
  // A card or a letterhead designed on the canvas is listed with those.
  const decks = all.filter((deck) => deck.kind === "slides");
  const taken = new Set(all.map((deck) => deck.boardId));

  const add = async (boardId: string, as?: string) => {
    const next = await brandSharingApi.addDeck(kit.id, boardId, as);
    await mutate(next, { revalidate: false });
  };

  const pick = async (boardId: string) => {
    try {
      await add(boardId);
      toast.success("Added: clients see it under Slides");
    } catch (e) {
      said(e, "Could not add the slide deck");
    }
  };

  const make = async () => {
    const title = name.trim() || `${kit.name} slides`;
    setMaking("Starting…");
    try {
      const { makeDeck } = await import("../brandGuide/makeDeck");
      const boardId = await makeDeck(kit, title, (done, total) =>
        setMaking(`Slide ${Math.min(done + 1, total)} of ${total}`)
      );
      await add(boardId, title);
      setName("");
      toast.success("Made. Open the board to write its slides.");
    } catch (e) {
      said(e, "Could not make the deck");
    } finally {
      setMaking(null);
    }
  };

  const remove = async (deck: BrandDeck) => {
    try {
      const next = await brandSharingApi.removeDeck(kit.id, deck.id);
      await mutate(next, { revalidate: false });
      toast.success("Taken off. The board is still there.");
    } catch (e) {
      said(e, "Could not take it off");
    }
  };

  return (
    <section aria-label="Slide decks" className="collection-clients">
      <p className="collection-clients__hint">
        A deck is a board: each frame is one slide, in reading order. Clients
        can present it, or download it as PowerPoint or PDF.
      </p>
      {decks.length > 0 ? (
        <ul className="collection-clients__list">
          {decks.map((deck) => (
            <DeckRow
              deck={deck}
              key={deck.id}
              onRemove={() => void remove(deck)}
            />
          ))}
        </ul>
      ) : null}
      <OptionSelect
        aria-label="Add a board as a deck"
        onValueChange={(id) => void pick(id)}
        options={(boards ?? [])
          .filter((board) => !taken.has(board.id))
          .map((board) => ({ label: board.title, value: board.id }))}
        placeholder="Add a board as a deck"
        value=""
      />
      <form
        className="collection-clients__form"
        onSubmit={(event) => {
          event.preventDefault();
          void make();
        }}
      >
        <Input
          aria-label="New deck's name"
          maxLength={MAX_DECK_NAME}
          onChange={(e) => setName(e.target.value)}
          placeholder="New deck's name"
          value={name}
        />
        <Button
          disabled={making !== null}
          size="sm"
          type="submit"
          variant="outline"
        >
          {making ?? "Make a deck"}
        </Button>
      </form>
    </section>
  );
}

function DeckRow({
  deck,
  onRemove,
}: {
  deck: BrandDeck;
  onRemove: () => void;
}) {
  const { download, progress } = useDeckDownload();
  return (
    <li className="collection-clients__row">
      <span className="collection-clients__email">
        <Link to={`/admin/boards/${encodeURIComponent(deck.boardId)}`}>
          {deck.name}
        </Link>
      </span>
      <Button
        disabled={progress !== null}
        onClick={() =>
          void download(deck.name, "pptx", () => clientBrandsApi.deck(deck.id))
        }
        size="xs"
        type="button"
        variant="ghost"
      >
        {progress ?? "PowerPoint"}
      </Button>
      <Button
        aria-label={`Take ${deck.name} off`}
        onClick={onRemove}
        size="icon-sm"
        type="button"
        variant="ghost"
      >
        <X size={14} />
      </Button>
    </li>
  );
}
