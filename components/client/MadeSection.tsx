import { useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import type { ClientDeck, DeckCopy } from "../../config/clientBrand";
import {
  deliverableKey,
  deliverableName,
  isSlideDeliverable,
  isStationeryDeliverable,
} from "../../config/kitDeliverables";
import type { Board } from "../../types";
import {
  Deliverable,
  DeliverableGroups,
  type Live,
  useLiveDeliverables,
} from "../brandGuide/GuideDeliverables";
import "../brandGuide/GuideDeliverables.css";
import type { BrandKit } from "../../services/brandKitService";
import { brandKitsApi } from "../../services/brandKitService";
import { clientBrandsApi } from "../../services/clientBrandsApi";
import { fetchGuidePart } from "../../services/guideReader";
import { boardsApi, readPageError } from "../../services/portfolioService";
import { Button } from "../ui/button";
import { PageLoader } from "../ui/PageLoader";
import { useCopies } from "./CanvasDesigns";
import { DeckFill } from "./DeckFill";
import { DeliverableComments } from "./DeliverableComments";
import { DeliverableDownload } from "./DeliverableDownload";
import { EditableName } from "./EditableName";
import { renameDeliverable } from "./renameDeliverable";
import { useDesignScreen } from "./useDesignScreen";

const LETTERHEAD = /letter\s*head/i;

/**
 * The flyers, posters and the rest the studio added to the brand kit from a
 * board (config/kitDeliverables.ts), live from their boards. A client reads
 * a board through the brand's own route, which serves only what the kit
 * points to; the studio, previewing, reads it as its own.
 */

const clientBoard = (kitId: string) => async (boardId: string) => {
  const res = await fetchGuidePart(
    { id: kitId, kind: "client" },
    `board=${encodeURIComponent(boardId)}`
  );
  if (!res.ok) {
    throw new Error(await readPageError(res, "Couldn't load it"));
  }
  return (await res.json()) as Board;
};

/** Only the cards and letterheads, or only the rest. */
const madeOf = (kit: BrandKit | undefined, stationery: boolean) =>
  (kit?.resolvedDoc.deliverables ?? []).filter(
    (d) => !isSlideDeliverable(d) && isStationeryDeliverable(d) === stationery
  );

/** Whether the brand has flyers, posters or the like (not stationery). */
export const hasMade = (kit: BrandKit | undefined): boolean =>
  madeOf(kit, false).length > 0;

export function MadeSection({
  kit,
  own,
  stationery = false,
}: {
  kit: BrandKit;
  own: boolean;
  /** The cards and letterheads from the canvas, shown with the stationery. */
  stationery?: boolean;
}) {
  const { mutate } = useSWRConfig();
  const design = useDesignScreen(kit, ({ boardId }) => {
    void mutate(
      (key) =>
        Array.isArray(key) &&
        key[0] === "guide-deliverables" &&
        key.includes(boardId)
    );
  });
  const copies = useCopies(kit.id);
  const [removing, setRemoving] = useState<string | null>(null);
  const [filling, setFilling] = useState<{
    copy?: DeckCopy;
    deck: ClientDeck;
  } | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const picked = madeOf(kit, stationery);
  const { error, has, live } = useLiveDeliverables(
    { ...kit, resolvedDoc: { ...kit.resolvedDoc, deliverables: picked } },
    own ? clientBoard(kit.id) : boardsApi.get
  );
  if (error) {
    return <p className="client-portal__note">These couldn't be loaded.</p>;
  }
  if (!has) {
    // In the stationery tab there is more to show; say nothing.
    return stationery ? null : <p className="client-portal__note">None yet.</p>;
  }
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
  const rename = async (one: Live, name: string) => {
    const saved = await renameDeliverable(
      kit.id,
      { boardId: one.boardId, frameId: one.itemId },
      name
    );
    if (saved) {
      await mutate(["client-kit", kit.id], saved, { revalidate: false });
    }
  };
  const remove = async (boardId: string, itemId: string, label: string) => {
    const key = deliverableKey({ boardId, itemId });
    setRemoving(key);
    try {
      const fresh = await brandKitsApi.get(kit.id);
      const deliverables = (fresh.resolvedDoc.deliverables ?? []).filter(
        (one) => deliverableKey(one) !== key
      );
      const saved = await brandKitsApi.save(kit.id, {
        ...fresh.doc,
        deliverables,
      });
      await mutate(["client-kit", kit.id], saved, { revalidate: false });
      toast.success(`${label} removed from the client area`);
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Could not remove it"
      );
    } finally {
      setRemoving(null);
    }
  };
  const fill = async (one: Live) => {
    const key = deliverableKey(one);
    setOpening(key);
    try {
      const saved = await clientBrandsApi.deliverableDeck(
        kit.id,
        one.boardId,
        one.itemId
      );
      const availableCopies = copies.data ?? (await copies.mutate()) ?? [];
      setFilling({
        copy: availableCopies.find(
          (candidate) => candidate.deckId === saved.id
        ),
        deck: {
          boardId: one.boardId,
          frameId: saved.frameId,
          id: saved.id,
          kind: "deliverable",
          name: deliverableName(one),
        },
      });
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Could not open that deliverable"
      );
    } finally {
      setOpening(null);
    }
  };
  return live.length > 0 ? (
    <div className="client-made">
      {design.screen}
      <DeliverableGroups
        actions={(one) => (
          <>
            <EditableName
              editable={!own}
              name={deliverableName(one)}
              onRename={(name) => rename(one, name)}
            />
            {own ? (
              <Button
                disabled={opening === deliverableKey(one)}
                onClick={() => void fill(one)}
                size="xs"
                type="button"
              >
                {opening === deliverableKey(one) ? "Opening…" : "Fill in"}
              </Button>
            ) : null}
            {own ? null : (
              <Button
                aria-label={`Design ${one.label}`}
                onClick={() =>
                  design.open({
                    boardId: one.boardId,
                    frameId: one.item.kind === "frame" ? one.itemId : null,
                  })
                }
                size="xs"
                type="button"
              >
                Design
              </Button>
            )}
            <DeliverableDownload one={one} />
            {own ? null : (
              <Button
                aria-label={`Remove ${one.label} from client area`}
                disabled={removing === deliverableKey(one)}
                onClick={() => void remove(one.boardId, one.itemId, one.label)}
                size="xs"
                type="button"
                variant="ghost"
              >
                {removing === deliverableKey(one)
                  ? "Removing…"
                  : "Remove from client area"}
              </Button>
            )}
            <DeliverableComments
              anchor={deliverableKey(one)}
              canReply={!own}
              kitId={kit.id}
            />
          </>
        )}
        live={live}
      />
    </div>
  ) : (
    <PageLoader label="Loading the designs" />
  );
}

/**
 * The cards and letterheads added to the brand kit from a board, as bare
 * tiles with their downloads, for the stationery grid.
 */
export function MadeTiles({
  decks,
  kit,
  own,
}: {
  decks: ClientDeck[];
  kit: BrandKit;
  own: boolean;
}) {
  const { mutate } = useSWRConfig();
  const design = useDesignScreen(kit, ({ boardId }) => {
    void mutate(
      (key) =>
        Array.isArray(key) &&
        key[0] === "guide-deliverables" &&
        key.includes(boardId)
    );
  });
  const copies = useCopies(kit.id);
  const [removing, setRemoving] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [filling, setFilling] = useState<{
    copy?: DeckCopy;
    deck: ClientDeck;
  } | null>(null);
  const picked = madeOf(kit, true);
  const { live } = useLiveDeliverables(
    { ...kit, resolvedDoc: { ...kit.resolvedDoc, deliverables: picked } },
    own ? clientBoard(kit.id) : boardsApi.get
  );
  const fillableFrames = new Set(
    decks
      .filter(
        (deck) =>
          (deck.kind === "card" || deck.kind === "letterhead") &&
          deck.boardId &&
          deck.frameId
      )
      .map((deck) => `${deck.boardId}:${deck.frameId}`)
  );
  const visible = live.filter(
    (one) =>
      !(
        isStationeryDeliverable(one) &&
        fillableFrames.has(`${one.boardId}:${one.itemId}`)
      )
  );
  const fill = async (one: Live) => {
    const key = deliverableKey(one);
    setOpening(key);
    try {
      const saved = await clientBrandsApi.deliverableDeck(
        kit.id,
        one.boardId,
        one.itemId
      );
      const availableCopies = copies.data ?? (await copies.mutate()) ?? [];
      setFilling({
        copy: availableCopies.find(
          (candidate) => candidate.deckId === saved.id
        ),
        deck: {
          boardId: one.boardId,
          frameId: saved.frameId,
          id: saved.id,
          kind: LETTERHEAD.test(one.label) ? "letterhead" : "card",
          name: deliverableName(one),
        },
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not open that design"
      );
    } finally {
      setOpening(null);
    }
  };
  const rename = async (one: Live, name: string) => {
    const saved = await renameDeliverable(
      kit.id,
      { boardId: one.boardId, frameId: one.itemId },
      name
    );
    if (saved) {
      await mutate(["client-kit", kit.id], saved, { revalidate: false });
    }
  };
  const remove = async (boardId: string, itemId: string, label: string) => {
    const key = deliverableKey({ boardId, itemId });
    setRemoving(key);
    try {
      const fresh = await brandKitsApi.get(kit.id);
      const deliverables = (fresh.resolvedDoc.deliverables ?? []).filter(
        (one) => deliverableKey(one) !== key
      );
      const saved = await brandKitsApi.save(kit.id, {
        ...fresh.doc,
        deliverables,
      });
      await mutate(["client-kit", kit.id], saved, { revalidate: false });
      toast.success(`${label} removed from the client area`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not remove it"
      );
    } finally {
      setRemoving(null);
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
  return (
    <>
      {design.screen}
      {visible.map((one) => (
        <li className="stationery-tile" key={deliverableKey(one)}>
          <Deliverable one={one} />
          <div className="stationery-tile__foot">
            <span className="client-portal__note">
              <EditableName
                editable={!own}
                name={deliverableName(one)}
                onRename={(name) => rename(one, name)}
              />
            </span>
          </div>
          {own ? null : (
            <Button
              aria-label={`Design ${one.label}`}
              onClick={() =>
                design.open({
                  boardId: one.boardId,
                  frameId: one.item.kind === "frame" ? one.itemId : null,
                })
              }
              size="xs"
              type="button"
            >
              Design
            </Button>
          )}
          {own && one.item.kind === "frame" ? (
            <Button
              disabled={opening === deliverableKey(one)}
              onClick={() => void fill(one)}
              size="xs"
              type="button"
            >
              {opening === deliverableKey(one) ? "Opening…" : "Fill in"}
            </Button>
          ) : null}
          {isStationeryDeliverable(one) ? null : (
            <DeliverableDownload one={one} />
          )}
          {own ? null : (
            <Button
              aria-label={`Remove ${one.label} from client area`}
              disabled={removing === deliverableKey(one)}
              onClick={() => void remove(one.boardId, one.itemId, one.label)}
              size="xs"
              type="button"
              variant="ghost"
            >
              {removing === deliverableKey(one)
                ? "Removing…"
                : "Remove from client area"}
            </Button>
          )}
          <DeliverableComments
            anchor={deliverableKey(one)}
            canReply={!own}
            kitId={kit.id}
          />
        </li>
      ))}
    </>
  );
}
