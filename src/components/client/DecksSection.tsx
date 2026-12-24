import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import type { ClientDeck } from "../../../config/clientBrand";
import { isSlideDeliverable } from "../../../config/kitDeliverables.js";
import { deckSlides } from "../../boards/present/deckSlides";
import { FrameSlide } from "../../boards/present/FrameSlide";
import { PresentDeck } from "../../boards/present/PresentDeck";
import type { BrandKit } from "../../services/brandKitService";
import {
  brandSharingApi,
  clientBrandsApi,
} from "../../services/clientBrandsApi";
import { Button } from "../ui/button";
import { AddCanvasAsDeck, ImportDeckButton } from "./AddDeck";
import { CanvasDesigns, type Opened, useCopies } from "./CanvasDesigns";
import { DeckFill } from "./DeckFill";
import { DeliverableComments } from "./DeliverableComments";
import { openCount } from "./deckWords";
import { canvasLink } from "./makeCanvasDesign";
import { useDeckDownload } from "./useDeckDownload";

const NONE: ReadonlySet<string> = new Set();

const isHome = (key: unknown) => Array.isArray(key) && key[0] === "client-home";

/**
 * The brand's slide decks: watch one, take it as PowerPoint or PDF, or
 * change any of its words in a copy of your own. The studio (`designer`) makes a deck here and
 * designs it in the canvas editor, where each frame is a slide.
 */
export function DecksSection({
  decks,
  designer = false,
  kit,
  kitId,
  taken = NONE,
}: {
  decks: ClientDeck[];
  designer?: boolean;
  /** The brand's kit, once loaded: a new deck is made in its look. */
  kit?: BrandKit;
  kitId: string;
  /** The boards that are already this brand's: decks, cards, letterheads. */
  taken?: ReadonlySet<string>;
}) {
  const { mutate } = useSWRConfig();
  const copies = useCopies(kitId);
  const [filling, setFilling] = useState<Opened | null>(null);
  const [making, setMaking] = useState<string | null>(null);
  const checkedDeliverables = useRef(new Set<string>());

  useEffect(() => {
    const missing = (kit?.resolvedDoc.deliverables ?? []).filter(
      (one) =>
        isSlideDeliverable(one) &&
        !decks.some(
          (deck) => deck.boardId === one.boardId && deck.frameId === one.itemId
        ) &&
        !checkedDeliverables.current.has(`${one.boardId}:${one.itemId}`)
    );
    if (missing.length === 0) {
      return;
    }
    for (const one of missing) {
      checkedDeliverables.current.add(`${one.boardId}:${one.itemId}`);
    }
    void Promise.all(
      missing.map((one) =>
        clientBrandsApi.deliverableDeck(kitId, one.boardId, one.itemId)
      )
    )
      .then(() => mutate(isHome))
      .catch((cause: unknown) => {
        toast.error(
          cause instanceof Error ? cause.message : "Could not open those slides"
        );
      });
  }, [decks, kit, kitId, mutate]);

  const make = async () => {
    if (!kit) {
      return;
    }
    const title = `${kit.name} slides`;
    setMaking("Starting…");
    try {
      const { makeDeck } = await import("../brandGuide/makeDeck");
      const boardId = await makeDeck(kit, title, (done, total) =>
        setMaking(`Slide ${Math.min(done + 1, total)} of ${total}`)
      );
      await brandSharingApi.addDeck(kit.id, boardId, title);
      await mutate(isHome);
      toast.success("Made. Press Design to change its slides.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not make the deck");
    } finally {
      setMaking(null);
    }
  };

  if (filling) {
    return (
      <DeckFill
        copy={filling.copy}
        deck={filling.deck}
        kitId={kitId}
        onClose={() => setFilling(null)}
        onSaved={() => copies.mutate()}
      />
    );
  }
  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <h2 className="client-area__title">Slides</h2>
        {designer ? (
          <div className="client-area__actions">
            <AddCanvasAsDeck
              kitId={kitId}
              onAdded={() => mutate(isHome)}
              taken={taken}
            />
            <ImportDeckButton kit={kit} onAdded={() => mutate(isHome)} />
            <Button
              disabled={!kit || making !== null}
              onClick={() => void make()}
              type="button"
            >
              {making ?? "New slide deck"}
            </Button>
          </div>
        ) : null}
      </header>
      {decks.length === 0 ? (
        <p className="client-portal__note">
          None yet. Make one in the brand's look, import a PowerPoint file or
          template, or add a canvas: each of its frames is a slide.
        </p>
      ) : null}
      {decks.map((deck) => (
        <DeckView
          deck={deck}
          designer={designer}
          key={deck.id}
          kitId={kitId}
          onFill={() => setFilling({ deck })}
        />
      ))}
      <CopiesOnly
        decks={decks}
        designer={designer}
        kitId={kitId}
        onOpen={setFilling}
      />
    </section>
  );
}

/** The copies filled in from these decks; the decks themselves are above. */
function CopiesOnly(props: Parameters<typeof CanvasDesigns>[0]) {
  const { data } = useCopies(props.kitId);
  const any = data?.some((copy) =>
    props.decks.some((deck) => deck.id === copy.deckId)
  );
  return any ? <CanvasDesigns {...props} /> : null;
}

function DeckView({
  deck,
  designer,
  kitId,
  onFill,
}: {
  deck: ClientDeck;
  designer: boolean;
  kitId: string;
  onFill: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  const { download, progress } = useDeckDownload();
  const { data, error } = useSWR(["client-deck", deck.id], () =>
    clientBrandsApi.deck(deck.id)
  );
  const slides = useMemo(() => deckSlides(data?.items ?? []), [data]);
  const open = useMemo(() => openCount(data?.items ?? []), [data]);
  const load = () => clientBrandsApi.deck(deck.id);
  const ready = slides.length > 0 && progress === null;
  let note = "Loading the slides…";
  if (error) {
    note = "The slides couldn't be loaded.";
  } else if (data) {
    note =
      slides.length === 0
        ? "No slides yet. On the canvas, each frame with something in it is a slide."
        : `${slides.length} ${slides.length === 1 ? "slide" : "slides"}`;
  }
  return (
    <article className="client-portal__collection">
      <header className="client-portal__head">
        <div>
          <h3 className="client-portal__name">{deck.name}</h3>
          <p className="client-portal__note" role="status">
            {progress ?? note}
          </p>
        </div>
        <div className="client-area__actions">
          {designer && deck.boardId ? (
            <Button
              nativeButton={false}
              render={<Link to={canvasLink(deck.boardId)} />}
            >
              Design
            </Button>
          ) : null}
          {open > 0 ? (
            <Button disabled={!ready} onClick={onFill} type="button">
              Edit words
            </Button>
          ) : null}
          <Button
            disabled={!ready}
            onClick={() => void download(deck.name, "pdf", load)}
            type="button"
          >
            PDF
          </Button>
          <Button
            disabled={!ready}
            onClick={() => void download(deck.name, "pptx", load)}
            type="button"
          >
            PowerPoint
          </Button>
          <Button
            disabled={!ready}
            onClick={() => setPlaying(true)}
            type="button"
          >
            Present
          </Button>
        </div>
      </header>
      <ul className="client-portal__grid">
        {slides.map((slide) =>
          slide.kind === "frame" ? (
            <li
              className="client-area__slide"
              key={slide.frame.id}
              style={{
                aspectRatio: `${slide.frame.width} / ${slide.frame.height}`,
              }}
            >
              <FrameSlide frame={slide.frame} layers={slide.layers} />
              <DeliverableComments
                anchor={`${deck.boardId}:${slide.frame.id}`}
                canReply={designer}
                kitId={kitId}
              />
            </li>
          ) : null
        )}
      </ul>
      {playing
        ? createPortal(
            <div className="board-fixed">
              <PresentDeck onExit={() => setPlaying(false)} slides={slides} />
            </div>,
            document.body
          )
        : null}
    </article>
  );
}
