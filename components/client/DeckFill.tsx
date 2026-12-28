import { RotateCcw, Type } from "lucide-react";
import {
  type CSSProperties,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
import { TEXT_FIELD, withAllTextOpen } from "../../config/visitorText";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import { ButtonGroup } from "../ui/button-group";
import { Input } from "../ui/input";
import { PageLoader } from "../ui/PageLoader";
import { fieldLabelOf, withWords } from "./deckWords";
import { useDeckDownload } from "./useDeckDownload";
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

/** A side's name: a card's Front and Back, else its place. */
const sideName = (deck: ClientDeck, index: number, count: number): string => {
  if (deck.kind === "card" && count === 2) {
    return index === 0 ? "Front" : "Back";
  }
  return `${deck.kind === "slides" ? "Slide" : "Page"} ${index + 1}`;
};

/** A field's name as a client reads it (fieldLabelOf). */
const labelOf = (field?: { label: string; value: string }): string =>
  field ? fieldLabelOf(field.label, field.value) : "Text";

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
  // The layer picked on the design or in the panel: outlined on both.
  const [selected, setSelected] = useState<string | null>(null);
  // A field put back to the design's words starts again (its editor keeps
  // what it was given when it opened).
  const [resets, setResets] = useState<Record<string, number>>({});
  const fieldBoxes = useRef(new Map<string, HTMLDivElement>());
  // A press on the empty stage clears the selection, as on a canvas.
  const stage = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = stage.current;
    if (!el) {
      return;
    }
    const clear = (e: PointerEvent) => {
      if (e.target === el) {
        setSelected(null);
      }
    };
    el.addEventListener("pointerdown", clear);
    return () => el.removeEventListener("pointerdown", clear);
  });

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

  // Each field's key, and the layer it is drawn on: a hotspot on the design
  // for every layer that has words to fill in.
  const keyOf = (field: (typeof fields)[number]) =>
    field.component === "Text" && field.propId === TEXT_FIELD
      ? field.itemId
      : fieldKey(field);
  const textFields = fields.filter((field) => field.type === "text");
  const spots = [...new Set(textFields.map((field) => field.itemId))].flatMap(
    (itemId) => {
      const layer = slide.layers.find((one) => one.id === itemId);
      return layer ? [layer] : [];
    }
  );
  const changed = (itemId: string) =>
    textFields.some(
      (field) => field.itemId === itemId && words[keyOf(field)] !== undefined
    );

  const focusField = (itemId: string) => {
    setSelected(itemId);
    const box = fieldBoxes.current.get(itemId);
    box?.scrollIntoView({ block: "nearest" });
    box?.querySelector<HTMLElement>('[role="textbox"]')?.focus();
  };

  const reset = (itemId: string) => {
    const keys = textFields
      .filter((field) => field.itemId === itemId)
      .map(keyOf);
    setWords((was) =>
      Object.fromEntries(
        Object.entries(was).filter(([key]) => !keys.includes(key))
      )
    );
    setResets((was) => ({ ...was, [itemId]: (was[itemId] ?? 0) + 1 }));
    setDirty(true);
  };

  const { frame } = slide;
  let hint = "Click words on the design, or type here.";
  if (textFields.length === 0) {
    hint =
      groups.length === 0
        ? "No words in this design are open to change yet."
        : "Nothing to fill in on this one.";
  }
  const at100 = (n: number, of: number) => `${(n / of) * 100}%`;

  return (
    <div className="deck-fill">
      <header className="deck-fill__bar">
        <div className="deck-fill__name">
          <label className="deck-fill__kind" htmlFor="deck-fill-name">
            {label}
          </label>
          <Input
            id="deck-fill-name"
            maxLength={MAX_STATIONERY_NAME}
            onChange={(e) => {
              setName(e.target.value);
              setDirty(true);
            }}
            placeholder="Name it, to find it again"
            value={name}
          />
        </div>
        <div className="deck-fill__actions">
          <span className="client-portal__note" role="status">
            {progress}
          </span>
          <Button onClick={() => void close()} type="button" variant="ghost">
            Close
          </Button>
          {deck.kind === "slides" ? (
            <Button
              disabled={progress !== null}
              onClick={() => file("pptx")}
              type="button"
              variant="outline"
            >
              PowerPoint
            </Button>
          ) : null}
          <Button
            disabled={progress !== null}
            onClick={() => file("pdf")}
            type="button"
            variant="outline"
          >
            {deck.kind === "slides" ? "PDF" : "PDF to print"}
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
      <div className="deck-fill__body">
        <div className="deck-fill__stage" ref={stage}>
          {slides.length > 1 ? (
            <ButtonGroup aria-label="Which one" className="deck-fill__sides">
              {slides.map((one, index) => (
                <Button
                  aria-pressed={one === slide}
                  key={one.kind === "frame" ? one.frame.id : index}
                  onClick={() => {
                    setAt(index);
                    setSelected(null);
                  }}
                  size="sm"
                  type="button"
                  variant={one === slide ? "selected" : "outline"}
                >
                  {sideName(deck, index, slides.length)}
                </Button>
              ))}
            </ButtonGroup>
          ) : null}
          <div
            className="deck-fill__canvas"
            style={
              {
                "--deck-ratio": `${frame.width} / ${frame.height}`,
              } as CSSProperties
            }
          >
            <div className="deck-fill__sheet">
              <FrameSlide frame={frame} layers={slide.layers} />
            </div>
            {spots.map((layer) => {
              const on = layer.id === selected;
              const fieldLabel = labelOf(
                textFields.find((field) => field.itemId === layer.id)
              );
              const top = (layer.y - frame.y) / frame.height;
              return (
                <div
                  className={
                    on
                      ? "deck-fill__spot deck-fill__spot--on"
                      : "deck-fill__spot"
                  }
                  key={layer.id}
                  style={{
                    height: at100(layer.height, frame.height),
                    left: at100(layer.x - frame.x, frame.width),
                    top: at100(layer.y - frame.y, frame.height),
                    width: at100(layer.width, frame.width),
                  }}
                >
                  <button
                    aria-label={`Change ${fieldLabel}`}
                    className="deck-fill__hit"
                    onClick={() => focusField(layer.id)}
                    title={fieldLabel}
                    type="button"
                  />
                  {on ? (
                    <>
                      <span className="deck-fill__handle deck-fill__handle--nw" />
                      <span className="deck-fill__handle deck-fill__handle--ne" />
                      <span className="deck-fill__handle deck-fill__handle--se" />
                      <span className="deck-fill__handle deck-fill__handle--sw" />
                      <div
                        aria-label={fieldLabel}
                        className={
                          top < 0.18
                            ? "deck-fill__menu deck-fill__menu--below"
                            : "deck-fill__menu"
                        }
                        role="toolbar"
                      >
                        <Button
                          onClick={() => focusField(layer.id)}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          <Type aria-hidden="true" />
                          Edit text
                        </Button>
                        <Button
                          disabled={!changed(layer.id)}
                          onClick={() => reset(layer.id)}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          <RotateCcw aria-hidden="true" />
                          Undo changes
                        </Button>
                      </div>
                    </>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
        <aside aria-label="Words" className="deck-fill__panel" key={frame.id}>
          <div className="deck-fill__section">
            <h3 className="deck-fill__heading">Text</h3>
            <p className="deck-fill__hint">{hint}</p>
          </div>
          {textFields.map((field) => {
            const key = keyOf(field);
            const fieldLabel = labelOf(field);
            return (
              <div
                className={
                  field.itemId === selected
                    ? "deck-fill__field deck-fill__field--on"
                    : "deck-fill__field"
                }
                key={`${field.itemId}:${field.propId}:${resets[field.itemId] ?? 0}`}
                onFocusCapture={() => setSelected(field.itemId)}
                ref={(el) => {
                  if (el) {
                    fieldBoxes.current.set(field.itemId, el);
                  }
                }}
              >
                <span className="deck-fill__label">{fieldLabel}</span>
                <RichTextField
                  className="deck-fill__text"
                  label={fieldLabel}
                  onChange={(next) => {
                    setWords((was) => ({ ...was, [key]: next }));
                    setDirty(true);
                  }}
                  onDone={() => setSelected(null)}
                  value={words[key] ?? field.value}
                />
              </div>
            );
          })}
        </aside>
      </div>
    </div>
  );
}
