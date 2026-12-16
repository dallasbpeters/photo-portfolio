import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { deckSlides } from "../../boards/present/deckSlides";
import { FrameSlide } from "../../boards/present/FrameSlide";
import { PresentDeck } from "../../boards/present/PresentDeck";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { Button } from "../ui/button";
import { useDeckDownload } from "./useDeckDownload";

interface Deck {
  id: string;
  name: string;
}

/** The brand's slide decks: watch one, or take it as PowerPoint or PDF. */
export function DecksSection({ decks }: { decks: Deck[] }) {
  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <h2 className="client-area__title">Slides</h2>
      </header>
      {decks.map((deck) => (
        <DeckView deck={deck} key={deck.id} />
      ))}
    </section>
  );
}

function DeckView({ deck }: { deck: Deck }) {
  const [playing, setPlaying] = useState(false);
  const { download, progress } = useDeckDownload();
  const { data, error } = useSWR(["client-deck", deck.id], () =>
    clientBrandsApi.deck(deck.id)
  );
  const slides = useMemo(() => deckSlides(data?.items ?? []), [data]);
  const load = () => clientBrandsApi.deck(deck.id);
  const ready = slides.length > 0 && progress === null;
  let note = "Loading the slides…";
  if (error) {
    note = "The slides couldn't be loaded.";
  } else if (data) {
    note = `${slides.length} ${slides.length === 1 ? "slide" : "slides"}`;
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
          <Button
            disabled={!ready}
            onClick={() => void download(deck.name, "pdf", load)}
            size="sm"
            type="button"
            variant="ghost"
          >
            PDF
          </Button>
          <Button
            disabled={!ready}
            onClick={() => void download(deck.name, "pptx", load)}
            size="sm"
            type="button"
          >
            PowerPoint
          </Button>
          <Button
            disabled={!ready}
            onClick={() => setPlaying(true)}
            size="sm"
            type="button"
            variant="default"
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
