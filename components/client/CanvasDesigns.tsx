import { HugeiconsIcon } from "@hugeicons/react";
import { type ReactNode, useMemo, useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { useNavigate } from "@/lib/nextRouterCompat";
import { rememberComponents } from "../../boards/components/store";
import { cardSideOf, deckSlides } from "../../boards/present/deckSlides";
import { FrameSlide } from "../../boards/present/FrameSlide";
import type { Slide } from "../../boards/present/slides";
import { saveBlob } from "../../boards/studio/render";
import type { ClientDeck, DeckCopy } from "../../config/clientBrand";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import type { BoardItem } from "../../types";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import { ButtonGroup } from "../ui/button-group";
import { OptionSelect } from "../ui/option-select";
import { Tooltip } from "../ui/tooltip";
import { withWords } from "./deckWords";
import { EditableName } from "./EditableName";
import { canvasLink } from "./makeCanvasDesign";
import "./Stationery.css";
import {
  BrushIcon,
  CanvasIcon,
  Pdf01Icon,
  TextColorIcon,
  Trash,
} from "@hugeicons-pro/core-stroke-sharp";

import "./DeckFill.css";
import { isStationeryDeckKind } from "../../config/kitDeliverables";

/** A design with its own words, or with a copy's. */
export interface Opened {
  copy?: DeckCopy;
  deck: ClientDeck;
}

/** The words clients put in this brand's canvas designs. */
export const useCopies = (kitId: string) =>
  useSWR(["client-copies", kitId], () => clientBrandsApi.copies(kitId));

/**
 * A card's two sides as one tile: the front shows, and the back slides in
 * over it while the tile is hovered or focused (DeckFill.css). Without a back
 * it is only the front.
 */
export function CardSides({
  back,
  front,
}: {
  back?: ReactNode;
  front: ReactNode;
}) {
  if (!back) {
    return <>{front}</>;
  }
  return (
    <span className="card-sides">
      {front}
      <span aria-hidden="true" className="card-sides__back">
        {back}
      </span>
    </span>
  );
}

const SlideThumb = ({ slide }: { slide: Slide | undefined }) =>
  slide?.kind === "frame" ? (
    <span
      className="deck-fill__thumb"
      style={{ aspectRatio: `${slide.frame.width} / ${slide.frame.height}` }}
    >
      <FrameSlide frame={slide.frame} layers={slide.layers} />
    </span>
  ) : (
    <span className="stationery-tile__sheet" />
  );

/**
 * A design's first slide or side, small, with a copy's words when given. A
 * card (`card`) whose design holds its back too shows it on hover.
 */
export function DeckThumb({
  card = false,
  deckId,
  words,
}: {
  card?: boolean;
  deckId: string;
  words?: Record<string, string>;
}) {
  const { data } = useSWR(["client-deck", deckId], () =>
    clientBrandsApi.deck(deckId)
  );
  const frames = useMemo(
    () =>
      deckSlides(withWords(data?.items ?? [], words ?? {})).filter(
        (slide) => slide.kind === "frame"
      ),
    [data, words]
  );
  return (
    <CardSides
      back={card && frames[1] ? <SlideThumb slide={frames[1]} /> : undefined}
      front={<SlideThumb slide={frames[0]} />}
    />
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

const printFrameOf = (deck: ClientDeck, frame: BoardItem): BoardItem => {
  const landscape = frame.width >= frame.height;
  let dimensions: string;
  if (deck.kind === "card") {
    dimensions = landscape ? "1050×600" : "600×1050";
  } else {
    dimensions = landscape ? "3300×2550" : "2550×3300";
  }
  const title = deck.kind === "card" ? "Business card" : "Letterhead";
  return { ...frame, body: `${title} · ${dimensions}` };
};

const printFramePdf = async (
  frame: BoardItem,
  layers: BoardItem[]
): Promise<Blob> => {
  const { exportPrintPdf } = await import("../../boards/creative/exportPrint");
  const { blob } = await exportPrintPdf(frame, layers, null, {
    bleed: true,
    cmyk: true,
    marks: true,
  });
  return blob;
};

/** A canvas stationery design as one CMYK, trimmed PDF, with a page per side. */
const pressPdfOf = async (
  deck: ClientDeck,
  words: Record<string, string>
): Promise<Blob> => {
  const [board, paired] = await Promise.all([
    clientBrandsApi.deck(deck.id),
    deck.pairedDeckId ? clientBrandsApi.deck(deck.pairedDeckId) : null,
  ]);
  const components = [
    ...(board.components ?? []),
    ...(paired?.components ?? []),
  ];
  const design = withWords(
    [...(board.items ?? []), ...(paired?.items ?? [])],
    words,
    components
  );
  rememberComponents(components);
  const slides = deckSlides(design).filter((slide) => slide.kind === "frame");
  if (slides.length === 0) {
    throw new Error("This design has no printable sides");
  }
  const { PDFDocument } = await import("pdf-lib");
  const result = await PDFDocument.create();
  for (const slide of slides) {
    if (slide.kind !== "frame") {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: Keep print requests and PDF memory bounded, in front-to-back order.
    const blob = await printFramePdf(
      printFrameOf(deck, slide.frame),
      slide.layers
    );
    const source = await PDFDocument.load(await blob.arrayBuffer());
    const pages = await result.copyPages(source, source.getPageIndices());
    for (const page of pages) {
      result.addPage(page);
    }
  }
  const bytes = await result.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
};

function PrintDeckButton({
  deck,
  words,
}: {
  deck: ClientDeck;
  words?: Record<string, string>;
}) {
  const [printing, setPrinting] = useState(false);
  if (!isStationeryDeckKind(deck.kind)) {
    return null;
  }
  const print = async () => {
    setPrinting(true);
    try {
      const file = await pressPdfOf(deck, words ?? {});
      const name = deck.name.replace(/[^\w.-]+/g, "-");
      saveBlob(file, `${name}-CMYK-press.pdf`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not make the print PDF"
      );
    } finally {
      setPrinting(false);
    }
  };
  return (
    <Button
      disabled={printing}
      onClick={() => void print()}
      size="sm"
      type="button"
      variant="ghost"
    >
      <span>{printing ? "Making…" : "Print PDF"}</span>
      <HugeiconsIcon icon={Pdf01Icon} />
    </Button>
  );
}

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
      <Button onClick={() => onOpen({ copy, deck })} type="button">
        <DeckThumb
          card={deck.kind === "card"}
          deckId={deck.id}
          words={copy.words}
        />
        <span>{copy.name}</span>
      </Button>
      <div className="stationery-tile__foot">
        <span className="client-portal__note">{note}</span>
        <Tooltip content="Delete" side="bottom">
          <Button
            aria-label={`Delete ${copy.name}`}
            onClick={() => void onRemove(copy)}
            size="icon-sm"
            tone="danger"
            type="button"
            variant="ghost"
          >
            <HugeiconsIcon icon={Trash} size={14} />
          </Button>
        </Tooltip>
      </div>
      <PrintDeckButton deck={deck} words={copy.words} />
    </li>
  );
}

/** A design itself, as a tile: the studio opens it on the canvas, anyone fills it in. */
function DesignTile({
  deck,
  decks,
  designer,
  onDesign,
  onPairCard,
  onRemove,
  onRename,
  onOpen,
}: {
  deck: ClientDeck;
  decks: ClientDeck[];
  designer: boolean;
  /** Opens the design in the frame editor, here (FrameDesignScreen). */
  onDesign?: (deck: ClientDeck) => void;
  onPairCard?: (frontId: string, backId: string | null) => Promise<void>;
  onRemove?: (deck: ClientDeck) => Promise<void>;
  onRename?: (deck: ClientDeck, name: string) => Promise<void>;
  onOpen: (opened: Opened) => void;
}) {
  const navigate = useNavigate();
  const currentBack = deck.pairedDeckId
    ? decks.find((candidate) => candidate.id === deck.pairedDeckId)
    : undefined;
  const pairedBack =
    currentBack?.kind === "card" && !currentBack.pairedDeckId
      ? currentBack
      : undefined;
  const availableBacks = decks.filter(
    (candidate) =>
      candidate.kind === "card" &&
      candidate.id !== deck.id &&
      !candidate.pairedDeckId &&
      !decks.some(
        (front) => front.id !== deck.id && front.pairedDeckId === candidate.id
      )
  );
  const backOptionKey = availableBacks
    .map((candidate) => candidate.id)
    .join(",");
  const { data: backBoards = [] } = useSWR(
    designer && deck.kind === "card" && onPairCard
      ? ["card-back-options", backOptionKey]
      : null,
    () =>
      Promise.all(
        availableBacks.map((candidate) => clientBrandsApi.deck(candidate.id))
      )
  );
  const backLabel = (candidate: ClientDeck) => {
    const at = availableBacks.findIndex((one) => one.id === candidate.id);
    const frame = backBoards[at]?.items?.find(
      (item) => item.id === candidate.frameId
    );
    const side = frame ? cardSideOf(frame) : null;
    if (side) {
      return `${side === "back" ? "Back" : "Front"} · ${candidate.name}`;
    }
    const frameName = frame?.body?.trim();
    return `${frameName || candidate.name} · ${candidate.frameId?.slice(-6) ?? candidate.id.slice(-6)}`;
  };
  let repairOption: { label: string; value: string }[] = [];
  if (deck.pairedDeckId && !currentBack) {
    repairOption = [
      { label: "Missing paired card (remove it)", value: deck.pairedDeckId },
    ];
  } else if (
    currentBack &&
    !availableBacks.some((candidate) => candidate.id === currentBack.id)
  ) {
    repairOption = [
      {
        label: `${backLabel(currentBack)} (repair this pair)`,
        value: currentBack.id,
      },
    ];
  }
  const canDesign = Boolean(designer && onDesign && deck.boardId);
  const open = () => (canDesign ? onDesign?.(deck) : onOpen({ deck }));
  return (
    <li className="stationery-tile">
      <button
        aria-label={`Open ${deck.name}`}
        className="client-portal__tile"
        onClick={open}
        type="button"
      >
        {pairedBack ? (
          <CardSides
            back={<DeckThumb deckId={pairedBack.id} />}
            front={<DeckThumb deckId={deck.id} />}
          />
        ) : (
          <DeckThumb card={deck.kind === "card"} deckId={deck.id} />
        )}
      </button>
      <EditableName
        editable={Boolean(onRename)}
        name={deck.name}
        onRename={async (name) => {
          await onRename?.(deck, name);
        }}
      />
      <div className="deck-fill__tile-actions">
        <ButtonGroup fullWidth variant="ghost">
          {canDesign ? (
            <Tooltip content="Edit here" side="bottom">
              <Button
                onClick={() => onDesign?.(deck)}
                size="icon"
                title="Edit the design here, in the frame editor"
                type="button"
                variant="ghost"
              >
                <HugeiconsIcon icon={BrushIcon} />
              </Button>
            </Tooltip>
          ) : null}
          {canDesign && deck.boardId ? (
            <Tooltip content="Edit on Canvas" side="bottom">
              <Button
                onClick={() =>
                  navigate(canvasLink(deck.boardId as string, deck.frameId))
                }
                size="icon"
                title="Open the canvas this design is on"
                type="button"
                variant="ghost"
              >
                <HugeiconsIcon icon={CanvasIcon} />
              </Button>
            </Tooltip>
          ) : null}
          <PrintDeckButton deck={deck} />
          <Tooltip content="Fill in Design" side="bottom">
            <Button
              onClick={() => onOpen({ deck })}
              size="icon"
              type="button"
              variant="ghost"
            >
              <HugeiconsIcon icon={TextColorIcon} size={14} />
            </Button>
          </Tooltip>
          {onRemove ? (
            <Button
              aria-label={`Remove ${deck.name} from the client page`}
              onClick={() => void onRemove(deck)}
              size="icon"
              tone="danger"
              type="button"
            >
              <HugeiconsIcon color="red" icon={Trash} size={14} />
            </Button>
          ) : null}
        </ButtonGroup>
        {designer &&
        deck.kind === "card" &&
        onPairCard &&
        !decks.some((candidate) => candidate.pairedDeckId === deck.id) ? (
          <label
            className="client-portal__note"
            htmlFor={`card-back-${deck.id}`}
          >
            Card back
            <OptionSelect
              aria-label={`Card back for ${deck.name}`}
              id={`card-back-${deck.id}`}
              onValueChange={(value) => void onPairCard(deck.id, value || null)}
              options={[
                { label: "No back paired", value: "" },
                ...availableBacks.map((candidate) => ({
                  label: backLabel(candidate),
                  value: candidate.id,
                })),
                ...repairOption,
              ]}
              size="sm"
              value={deck.pairedDeckId ?? ""}
              width="fit"
            />
          </label>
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
  onRenameDeck,
  onPairCard,
  onDesign,
  onOpen,
}: CanvasProps & {
  onRemoveDeck?: (deck: ClientDeck) => Promise<void>;
  onRenameDeck?: (deck: ClientDeck, name: string) => Promise<void>;
  onPairCard?: (frontId: string, backId: string | null) => Promise<void>;
  onDesign?: (deck: ClientDeck) => void;
}) {
  const pairedBackIds = new Set(
    decks.flatMap((front) => {
      if (!front.pairedDeckId) {
        return [];
      }
      const back = decks.find(
        (candidate) => candidate.id === front.pairedDeckId
      );
      return back?.kind === "card" && !back.pairedDeckId ? [back.id] : [];
    })
  );
  const primaryDecks = decks.filter((deck) => !pairedBackIds.has(deck.id));
  const { mine, remove } = useFilledCopies(kitId, primaryDecks);
  return (
    <>
      {primaryDecks.map((deck) => (
        <DesignTile
          deck={deck}
          decks={decks}
          designer={designer}
          key={deck.id}
          onDesign={onDesign}
          onOpen={onOpen}
          onPairCard={onPairCard}
          onRemove={onRemoveDeck}
          onRename={onRenameDeck}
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
