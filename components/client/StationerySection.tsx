import { Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import useSWR, { useSWRConfig } from "swr";
import { brandLayoutsTool } from "../../boards/studio/layouts/brandLayouts";
import { StudioPreview } from "../../boards/studio/StudioPreview";
import { useBrandPicture } from "../../boards/studio/useBrandPicture";
import {
  type ClientDeck,
  STATIONERY_KINDS,
  STATIONERY_SIDES,
  type Stationery,
} from "../../config/clientBrand";
import { type BrandKit, brandKitsApi } from "../../services/brandKitService";
import {
  brandSharingApi,
  clientBrandsApi,
} from "../../services/clientBrandsApi";
import { useConfirm } from "../admin/ConfirmProvider";
import { Button } from "../ui/button";
import {
  CanvasDesignTiles,
  CardSides,
  type Opened,
  useCopies,
} from "./CanvasDesigns";
import { DeckFill } from "./DeckFill";
import { DeliverableComments } from "./DeliverableComments";
import { MadeTiles } from "./MadeSection";
import { makeCanvasDesign, makePdfDesign } from "./makeCanvasDesign";
import { cardSourcesOf, pairSources } from "./print/cardPrintFiles";
import { useCardPrintFiles } from "./print/useCardPrintFiles";
import { renameDeliverable } from "./renameDeliverable";
import { type Draft, StationeryEditor } from "./StationeryEditor";
import {
  blankStationery,
  brandOf,
  contextFor,
  drawValues,
  KIND_LABELS,
  logoFor,
} from "./stationeryModel";
import { useDesignScreen } from "./useDesignScreen";
import { useSidePictures } from "./useSidePictures";
import "./Stationery.css";

/**
 * The back paired with a card's front, when it is a frame on the same
 * board: the design screen then switches between the two sides.
 */
export const backFrameOf = (
  deck: ClientDeck,
  decks: readonly ClientDeck[]
): string | null => {
  const back = deck.pairedDeckId
    ? decks.find((candidate) => candidate.id === deck.pairedDeckId)
    : undefined;
  return back?.frameId && back.boardId === deck.boardId ? back.frameId : null;
};

/** A client's own copy of a design: its look, for their words. */
const copyOf = ({ id, kind, name, sides }: Stationery): Draft => ({
  design: false,
  from: id,
  kind,
  name: `${name}, copy`,
  sides,
});

/**
 * The brand's business cards and letterheads. The studio designs them
 * (`designer`): with settings here, or freely on the canvas (`decks`). A
 * client starts from a design, and fills in their words.
 */
export function StationerySection({
  decks = [],
  designer = false,
  kit,
}: {
  /** The cards and letterheads designed on the canvas. */
  decks?: ClientDeck[];
  designer?: boolean;
  kit: BrandKit;
}) {
  const { confirm } = useConfirm();
  const { mutate: mutateCache } = useSWRConfig();
  const [open, setOpen] = useState<Draft | null>(null);
  const [filling, setFilling] = useState<Opened | null>(null);
  const copies = useCopies(kit.id);
  const picker = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);

  const makeCardFiles = useCardPrintFiles(kit.id);
  const pairCard = async (frontId: string, backId: string | null) => {
    try {
      await brandSharingApi.pairCard(kit.id, frontId, backId);
      await mutateCache(["client-home", kit.id]);
      toast.success(backId ? "Card back paired" : "Card back removed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not pair the cards");
      return;
    }
    // Both sides need a print file before the set prints and its mockup
    // shows the right back.
    await makeCardFiles(pairSources(decks, frontId, backId));
  };

  // The studio edits a design here, in the frame editor (FrameDesignScreen).
  // On close, every card whose design changed gets its print file again.
  const design = useDesignScreen(
    kit,
    () => {
      void mutateCache(["client-home", kit.id]);
    },
    async (target) => {
      const opened = [target.frameId, target.backFrameId];
      await makeCardFiles(
        cardSourcesOf(decks).filter((one) => opened.includes(one.frameId)),
        true
      );
    }
  );

  // The studio designs a new one on the canvas: every part a layer to move,
  // size, border and pad. It starts from the brand's own layout.
  const onCanvas = async (kind: (typeof STATIONERY_KINDS)[number]) => {
    setReading(true);
    const wait = toast.loading("Opening it…");
    try {
      const { boardId, frameId } = await makeCanvasDesign(
        kit,
        blankStationery(kind)
      );
      toast.dismiss(wait);
      design.open({ boardId, frameId });
      await mutateCache(["client-home", kit.id]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not open it", {
        id: wait,
      });
    } finally {
      setReading(false);
    }
  };

  // A card or letterhead made elsewhere: each page a frame on the canvas.
  const fromPdf = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    setReading(true);
    const wait = toast.loading("Reading the PDF…");
    try {
      const { boardId, frameId } = await makePdfDesign(kit, file);
      toast.dismiss(wait);
      design.open({ boardId, frameId });
      await mutateCache(["client-home", kit.id]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not read that PDF", {
        id: wait,
      });
    } finally {
      setReading(false);
    }
  };
  const { data, error, mutate } = useSWR(["client-stationery", kit.id], () =>
    clientBrandsApi.stationery(kit.id)
  );

  const remove = async (item: Stationery) => {
    const ok = await confirm({
      confirmLabel: "Delete",
      description:
        "It is gone for everyone this brand is shared with. This can't be undone.",
      destructive: true,
      title: `Delete "${item.name}"?`,
    });
    if (!ok) {
      return;
    }
    try {
      await clientBrandsApi.deleteStationery(kit.id, item.id);
      await mutate();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete it");
    }
  };

  const renameDeck = async (deck: ClientDeck, name: string) => {
    const saved = await renameDeliverable(
      kit.id,
      { boardId: deck.boardId, deckId: deck.id, frameId: deck.frameId },
      name
    );
    if (saved) {
      await mutateCache(["client-kit", kit.id], saved, { revalidate: false });
    }
    await mutateCache(["client-home", kit.id]);
  };

  const removeDeck = async (deck: ClientDeck) => {
    const ok = await confirm({
      confirmLabel: "Remove",
      description:
        "Clients can no longer start copies from this design. Existing client copies are hidden while it is removed. The canvas board stays in your workspace.",
      destructive: true,
      title: `Remove "${deck.name}" from the client page?`,
    });
    if (!ok) {
      return;
    }
    try {
      await brandSharingApi.removeDeck(kit.id, deck.id);
      if (deck.boardId) {
        const fresh = await brandKitsApi.get(kit.id);
        const deliverables = (fresh.resolvedDoc.deliverables ?? []).filter(
          (one) => one.itemId !== deck.frameId || one.boardId !== deck.boardId
        );
        if (
          deliverables.length !== (fresh.resolvedDoc.deliverables ?? []).length
        ) {
          const saved = await brandKitsApi.save(kit.id, {
            ...fresh.doc,
            deliverables,
          });
          await mutateCache(["client-kit", kit.id], saved, {
            revalidate: false,
          });
        }
      }
      await mutateCache(["client-home", kit.id]);
      toast.success("Removed from the client page");
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not remove the design"
      );
    }
  };

  if (filling) {
    return (
      <DeckFill
        copy={filling.copy}
        deck={filling.deck}
        kitId={kit.id}
        onClose={() => setFilling(null)}
        onSaved={() => copies.mutate()}
      />
    );
  }
  if (open) {
    return (
      <StationeryEditor
        designer={designer}
        item={open}
        kit={kit}
        onClose={() => setOpen(null)}
        onSaved={mutate}
      />
    );
  }
  const designs = data?.filter((item) => item.design) ?? [];
  const filled = data?.filter((item) => !item.design) ?? [];
  // A kind with a design is started from the design, not from nothing.
  const kinds = STATIONERY_KINDS.filter(
    (kind) =>
      designer ||
      (data &&
        !designs.some((one) => one.kind === kind) &&
        !decks.some((deck) => deck.kind === kind))
  );
  return (
    <section className="client-area__section">
      <header className="client-area__head">
        <h2 className="client-area__title">Cards and letterheads</h2>
        <div className="client-area__actions">
          {kinds.map((kind) => {
            if (designer) {
              return (
                <Button
                  disabled={reading}
                  key={kind}
                  onClick={() => void onCanvas(kind)}
                  type="button"
                >
                  New {KIND_LABELS[kind].toLowerCase()}
                </Button>
              );
            }
            return (
              <Button
                disabled={reading}
                key={kind}
                onClick={() => setOpen(blankStationery(kind))}
                type="button"
              >
                New {KIND_LABELS[kind].toLowerCase()}
              </Button>
            );
          })}
          {designer ? (
            <>
              <Button
                disabled={reading}
                onClick={() => picker.current?.click()}
                title="A card or letterhead made elsewhere: each page opens on the canvas, its words editable"
                type="button"
              >
                Upload a PDF
              </Button>
              <input
                accept="application/pdf,.pdf"
                aria-label="PDF of a card or letterhead"
                hidden
                onChange={(e) => {
                  void fromPdf(e.target.files?.[0]);
                  e.target.value = "";
                }}
                ref={picker}
                type="file"
              />
            </>
          ) : null}
        </div>
      </header>
      {error ? (
        <p className="client-portal__note">
          The cards and letterheads couldn't be loaded.
        </p>
      ) : null}
      {data?.length === 0 && decks.length === 0 ? (
        <p className="client-portal__note">
          {designer
            ? "None yet. Design one here: each client then starts from it and fills in the words."
            : "None yet. Make one: it starts with the brand's logo, colors and type."}
        </p>
      ) : null}
      {designer ? (
        <p className="client-portal__note">
          Clients start from these designs. They change the words, and nothing
          else.
        </p>
      ) : null}
      <ul className="client-portal__grid">
        <TileItems
          canReply={designer}
          items={designs}
          kit={kit}
          kitId={kit.id}
          note={designer ? "Design" : undefined}
          onOpen={(item) => setOpen(designer ? item : copyOf(item))}
          onRemove={designer ? remove : undefined}
        />
        <CanvasDesignTiles
          decks={decks}
          designer={designer}
          kitId={kit.id}
          onDesign={
            designer
              ? (deck) =>
                  deck.boardId &&
                  design.open({
                    backFrameId: backFrameOf(deck, decks),
                    boardId: deck.boardId,
                    frameId: deck.frameId,
                    kind:
                      deck.kind === "letterhead" || deck.kind === "envelope"
                        ? deck.kind
                        : "card",
                  })
              : undefined
          }
          onOpen={setFilling}
          onPairCard={designer ? pairCard : undefined}
          onRemoveDeck={designer ? removeDeck : undefined}
          onRenameDeck={designer ? renameDeck : undefined}
        />
        <MadeTiles decks={decks} kit={kit} own={!designer} />
        <TileItems
          canReply={designer}
          items={filled}
          kit={kit}
          kitId={kit.id}
          note={designer ? "Filled in by a client" : "Filled in"}
          onOpen={setOpen}
          onRemove={remove}
        />
      </ul>
      {design.screen}
    </section>
  );
}

/** Cards and letterheads as bare tiles, for the one grid. */
function TileItems({
  items,
  canReply,
  kitId,
  kit,
  note,
  onOpen,
  onRemove,
}: {
  items: Stationery[];
  canReply: boolean;
  kitId: string;
  kit: BrandKit;
  /** Said under each, after its kind. */
  note?: string;
  onOpen: (item: Stationery) => void;
  onRemove?: (item: Stationery) => Promise<void>;
}) {
  return (
    <>
      {items.map((item) => (
        <li className="stationery-tile" key={item.id}>
          <button
            className="client-portal__tile"
            onClick={() => onOpen(item)}
            type="button"
          >
            <Thumb item={item} kit={kit} />
            <span>{item.name}</span>
          </button>
          <div className="stationery-tile__foot">
            <span className="client-portal__note">
              {KIND_LABELS[item.kind]}
              {note ? ` · ${note}` : ""}
            </span>
            {onRemove ? (
              <Button
                aria-label={`Delete ${item.name}`}
                onClick={() => void onRemove(item)}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <Trash2 size={14} />
              </Button>
            ) : null}
          </div>
          <DeliverableComments
            anchor={`stationery:${item.id}`}
            canReply={canReply}
            kitId={kitId}
          />
        </li>
      ))}
    </>
  );
}

/** A letterhead's page, or a card's front with its back shown on hover. */
function Thumb({ item, kit }: { item: Stationery; kit: BrandKit }) {
  const [front = "", back] = STATIONERY_SIDES[item.kind];
  return (
    <CardSides
      back={
        item.kind === "card" && back ? (
          <StationerySide item={item} kit={kit} side={back} />
        ) : undefined
      }
      front={<StationerySide item={item} kit={kit} side={front} />}
    />
  );
}

/** One side of a card or a letterhead, drawn in the brand. */
export function StationerySide({
  item,
  kit,
  side,
}: {
  item: Stationery;
  kit: BrandKit;
  side: string;
}) {
  const brand = useMemo(() => brandOf(kit), [kit]);
  const values = item.sides[side] ?? {};
  const { image } = useBrandPicture(logoFor(kit, brand.copy, side, values));
  const placed = useSidePictures(values);
  return (
    <span className="stationery-tile__sheet">
      <StudioPreview
        ctx={contextFor(side, brand, image, placed)}
        tool={brandLayoutsTool}
        values={drawValues(kit, side, values)}
      />
    </span>
  );
}
