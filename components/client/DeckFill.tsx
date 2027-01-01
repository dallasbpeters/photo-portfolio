import { Minus, Plus, RotateCcw, Trash2, Type } from "lucide-react";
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
import type { DeckText } from "../../config/deckTexts";
import { TEXT_FIELD, withAllTextOpen } from "../../config/visitorText";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import { ButtonGroup } from "../ui/button-group";
import { Input } from "../ui/input";
import { PageLoader } from "../ui/PageLoader";
import { DeckSpot } from "./DeckSpot";
import { withTexts } from "./deckTexts";
import { fieldLabelOf, withWords } from "./deckWords";
import { useDeckDownload } from "./useDeckDownload";
import { SIZE_STEP, useDeckTexts } from "./useDeckTexts";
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

/** What the Text panel says: how to change words, or that there are none. */
const hintFor = (fields: number, groups: number): string => {
  if (fields > 0) {
    return "Click words on the design, or type here. Drag words to move them.";
  }
  return groups === 0
    ? "No words on this one yet. Add text to put some on it."
    : "Nothing to fill in on this one. Add text to put some on it.";
};

/** A text element's name: what its words are (Email, Phone), else Text. */
const textLabelOf = (text: DeckText): string => {
  const named = fieldLabelOf(text.body, text.body);
  return named === text.body ? "Text" : named;
};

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
  // The copy's own text elements; none yet: the design's words, a line each.
  const own = useDeckTexts(design, copy?.texts, copy?.words, () =>
    setDirty(true)
  );
  const { texts } = own;
  const items = useMemo(
    () => withTexts(withWords(design, words, components), texts),
    [components, design, texts, words]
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
        texts,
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

  // Each component field's key, and the layer it is drawn on: a hotspot on
  // the design for every layer that has words to fill in. Plain text layers
  // are the copy's own text elements instead, a line each.
  const keyOf = (field: (typeof fields)[number]) =>
    field.component === "Text" && field.propId === TEXT_FIELD
      ? field.itemId
      : fieldKey(field);
  const textFields = fields.filter(
    (field) =>
      field.type === "text" &&
      !(field.component === "Text" && field.propId === TEXT_FIELD)
  );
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
  const { frame } = slide;
  const onFrame = texts
    .filter((text) => text.frameId === frame.id)
    .sort((a, b) => a.y - b.y || a.x - b.x);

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

  const removeText = (textId: string) => {
    own.remove(textId);
    setSelected(null);
  };
  const addText = () => {
    const made = own.add(frame);
    setSelected(made.id);
    requestAnimationFrame(() => focusField(made.id));
  };

  const hint = hintFor(onFrame.length + textFields.length, groups.length);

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
            <ButtonGroup aria-label="Which one">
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
              const fieldLabel = labelOf(
                textFields.find((field) => field.itemId === layer.id)
              );
              return (
                <DeckSpot
                  frame={frame}
                  key={layer.id}
                  label={fieldLabel}
                  layer={layer}
                  menu={
                    <>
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
                    </>
                  }
                  on={layer.id === selected}
                  onPick={() => focusField(layer.id)}
                />
              );
            })}
            {onFrame.map((text) => (
              <DeckSpot
                frame={frame}
                key={text.id}
                label={textLabelOf(text)}
                layer={text}
                menu={
                  <>
                    <Button
                      onClick={() => focusField(text.id)}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      <Type aria-hidden="true" />
                      Edit text
                    </Button>
                    <Button
                      onClick={() => removeText(text.id)}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      <Trash2 aria-hidden="true" />
                      Delete
                    </Button>
                  </>
                }
                on={text.id === selected}
                onMove={(dx, dy, done) => {
                  setSelected(text.id);
                  own.move(text, frame, dx, dy, done);
                }}
                onPick={() => focusField(text.id)}
              />
            ))}
          </div>
        </div>
        <aside aria-label="Words" className="deck-fill__panel" key={frame.id}>
          <div className="deck-fill__section">
            <h3 className="deck-fill__heading">Text</h3>
            <p className="deck-fill__hint">{hint}</p>
            <Button onClick={addText} size="sm" type="button" variant="outline">
              <Plus aria-hidden="true" />
              Add text
            </Button>
          </div>
          {onFrame.map((text) => {
            const textLabel = textLabelOf(text);
            return (
              <div
                className={
                  text.id === selected
                    ? "deck-fill__field deck-fill__field--on"
                    : "deck-fill__field"
                }
                key={text.id}
                onFocusCapture={() => setSelected(text.id)}
                ref={(el) => {
                  if (el) {
                    fieldBoxes.current.set(text.id, el);
                  }
                }}
              >
                <div className="deck-fill__field-head">
                  <span className="deck-fill__label">{textLabel}</span>
                  <ButtonGroup aria-label={`${textLabel} size and delete`}>
                    <Button
                      aria-label="Smaller"
                      onClick={() => own.resize(text.id, frame, 1 / SIZE_STEP)}
                      size="icon-sm"
                      type="button"
                      variant="ghost"
                    >
                      <Minus aria-hidden="true" />
                    </Button>
                    <Button
                      aria-label="Bigger"
                      onClick={() => own.resize(text.id, frame, SIZE_STEP)}
                      size="icon-sm"
                      type="button"
                      variant="ghost"
                    >
                      <Plus aria-hidden="true" />
                    </Button>
                    <Button
                      aria-label={`Delete ${textLabel}`}
                      onClick={() => removeText(text.id)}
                      size="icon-sm"
                      type="button"
                      variant="ghost"
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </ButtonGroup>
                </div>
                <RichTextField
                  className="deck-fill__text"
                  label={textLabel}
                  onChange={(next) => own.setBody(text.id, next)}
                  value={text.body}
                />
              </div>
            );
          })}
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
