import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import {
  fieldKey,
  visitorFields,
} from "../../app/spa-pages/boardEdit/visitorFields";
import { rememberComponents } from "../../boards/components/store";
import { deckSlides } from "../../boards/present/deckSlides";
import { FrameSlide } from "../../boards/present/FrameSlide";
import { RichTextField } from "../../boards/richText/RichTextField";
import {
  type ClientDeck,
  type DeckCopy,
  MAX_STATIONERY_NAME,
} from "../../config/clientBrand";
import { withAllTextOpen } from "../../config/visitorText";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { PageLoader } from "../ui/PageLoader";
import { withWords } from "./deckWords";
import { useDeckDownload } from "./useDeckDownload";
import "./Stationery.css";
import "./DeckFill.css";

const KIND_NAMES: Record<ClientDeck["kind"], string> = {
  card: "Business card",
  deliverable: "Deliverable",
  envelope: "Envelope",
  letterhead: "Letterhead",
  slides: "Slides",
};

const deckLabelOf = (deck: ClientDeck): string =>
  deck.kind === "deliverable" ? deck.name : KIND_NAMES[deck.kind];

/**
 * A design made on the canvas, with someone's own words in it: each slide or
 * side drawn live, and a field for every text the studio opened. Only the
 * words are kept (api/_lib/deckCopies.ts), so the look stays the design's.
 */
export function DeckFill({
  copy,
  deck,
  kitId,
  onClose,
  onSaved,
}: {
  /** The copy opened; none for a new one. */
  copy?: DeckCopy;
  deck: ClientDeck;
  kitId: string;
  onClose: () => void;
  onSaved: () => Promise<unknown>;
}) {
  const { confirm } = useConfirm();
  const { download, progress } = useDeckDownload();
  const { data, error } = useSWR(["client-deck", deck.id], () =>
    clientBrandsApi.deck(deck.id)
  );
  const { data: pairedData, error: pairedError } = useSWR(
    deck.pairedDeckId ? ["client-deck", deck.pairedDeckId] : null,
    () => clientBrandsApi.deck(deck.pairedDeckId ?? "")
  );
  const [id, setId] = useState(copy?.id);
  const [name, setName] = useState(copy?.name ?? "");
  const [words, setWords] = useState<Record<string, string>>(copy?.words ?? {});
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [at, setAt] = useState(0);

  useEffect(() => {
    rememberComponents(data?.components);
    rememberComponents(pairedData?.components);
  }, [data?.components, pairedData?.components]);

  const design = useMemo(
    () =>
      withAllTextOpen([...(data?.items ?? []), ...(pairedData?.items ?? [])]),
    [data, pairedData]
  );
  const components = useMemo(
    () => [...(data?.components ?? []), ...(pairedData?.components ?? [])],
    [data?.components, pairedData?.components]
  );
  const items = useMemo(
    () => withWords(design, words, components),
    [components, design, words]
  );
  const slides = useMemo(() => deckSlides(items), [items]);
  const groups = useMemo(
    () => visitorFields(design, components),
    [components, design]
  );
  const slide = slides[Math.min(at, slides.length - 1)];
  const label = deckLabelOf(deck);

  if (error) {
    return <p className="client-portal__note">It couldn't be loaded.</p>;
  }
  if (deck.pairedDeckId && !pairedData && !pairedError) {
    return <PageLoader label="Opening the card back" />;
  }
  if (pairedError) {
    return (
      <p className="client-portal__note">The card back couldn't be loaded.</p>
    );
  }
  if (!(data && slide?.kind === "frame")) {
    return data ? (
      <p className="client-portal__note">
        This design has nothing in it yet: its board has no frames.
      </p>
    ) : (
      <PageLoader label="Opening" />
    );
  }
  const fields = groups.find((g) => g.id === slide.frame.id)?.fields ?? [];

  const save = async () => {
    setBusy(true);
    try {
      const kept = (name.trim() || `${deck.name}, copy`).slice(
        0,
        MAX_STATIONERY_NAME
      );
      const saved = await clientBrandsApi.saveCopy(kitId, {
        deckId: deck.id,
        id,
        name: kept,
        words,
      });
      setId(saved.id);
      setName(kept);
      setDirty(false);
      await onSaved();
      toast.success("Saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save it");
    } finally {
      setBusy(false);
    }
  };

  const close = async () => {
    const leave =
      !dirty ||
      (await confirm({
        confirmLabel: "Leave",
        description: "What you changed since the last save is lost.",
        destructive: true,
        title: "Leave without saving?",
      }));
    if (leave) {
      onClose();
    }
  };

  const file = (kind: "pdf" | "pptx") =>
    void download(name.trim() || deck.name, kind, async () => ({
      ...data,
      components,
      items,
    }));

  return (
    <div className="stationery">
      <header className="stationery__head">
        <div className="stationery__name">
          <label htmlFor="deck-fill-name">{label}</label>
          <Input
            id="deck-fill-name"
            maxLength={MAX_STATIONERY_NAME}
            onChange={(e) => {
              setName(e.target.value);
              setDirty(true);
            }}
            placeholder="Name it, to find it again"
            size="lg"
            value={name}
          />
        </div>
        <div className="stationery__actions">
          <Button onClick={() => void close()} type="button" variant="ghost">
            Close
          </Button>
          <Button
            disabled={busy || !(dirty || !id)}
            onClick={() => void save()}
            type="button"
            variant="default"
          >
            Save
          </Button>
        </div>
      </header>
      <div className="stationery__body">
        <div className="stationery__view">
          {slides.length > 1 ? (
            <fieldset className="stationery__sides">
              <legend className="sr-only">Which one</legend>
              {slides.map((one, index) => (
                <Button
                  aria-pressed={one === slide}
                  key={one.kind === "frame" ? one.frame.id : index}
                  onClick={() => setAt(index)}
                  size="sm"
                  type="button"
                  variant={one === slide ? "outline" : "ghost"}
                >
                  {index + 1}
                </Button>
              ))}
            </fieldset>
          ) : null}
          <div
            className="deck-fill__sheet"
            style={{
              aspectRatio: `${slide.frame.width} / ${slide.frame.height}`,
            }}
          >
            <FrameSlide frame={slide.frame} layers={slide.layers} />
          </div>
          <div className="stationery__actions">
            <span className="client-portal__note" role="status">
              {progress}
            </span>
            {deck.kind === "slides" ? (
              <Button
                disabled={progress !== null}
                onClick={() => file("pptx")}
                size="sm"
                type="button"
              >
                PowerPoint
              </Button>
            ) : null}
            <Button
              disabled={progress !== null}
              onClick={() => file("pdf")}
              size="sm"
              type="button"
            >
              {deck.kind === "slides" ? "PDF" : "PDF to print"}
            </Button>
          </div>
        </div>
        <div className="stationery__forms" key={slide.frame.id}>
          {fields.length === 0 ? (
            <p className="client-portal__note">
              {groups.length === 0
                ? "No words in this design are open to change yet."
                : "Nothing to fill in on this one."}
            </p>
          ) : null}
          {fields
            .filter((field) => field.type === "text")
            .map((field) => {
              const key =
                field.component === "Text" && field.propId === "body"
                  ? field.itemId
                  : fieldKey(field);
              return (
                <div
                  className="deck-fill__field"
                  key={`${field.itemId}:${field.propId}`}
                >
                  <span className="deck-fill__label">{field.label}</span>
                  <RichTextField
                    className="deck-fill__text"
                    label={field.label}
                    onChange={(next) => {
                      setWords((was) => ({ ...was, [key]: next }));
                      setDirty(true);
                    }}
                    value={words[key] ?? field.value}
                  />
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
