import { cleanDeliverableName } from "../../config/kitDeliverables";
import { type BrandKit, brandKitsApi } from "../../services/brandKitService";
import { brandSharingApi } from "../../services/clientBrandsApi";

/**
 * Renames a deliverable in the client area. A canvas design (a deck) keeps
 * its name in its own row; a deliverable linked from a board keeps it in the
 * kit, beside its type. Both are set, so the two never disagree. Returns the
 * saved kit when the kit changed.
 */
export const renameDeliverable = async (
  kitId: string,
  target: { boardId?: string | null; deckId?: string; frameId?: string | null },
  asked: string
): Promise<BrandKit | null> => {
  const name = cleanDeliverableName(asked);
  if (!name) {
    throw new Error("Give it a name");
  }
  if (target.deckId) {
    await brandSharingApi.renameDeck(kitId, target.deckId, name);
  }
  if (!(target.boardId && target.frameId)) {
    return null;
  }
  const fresh = await brandKitsApi.get(kitId);
  const current = fresh.doc.deliverables ?? [];
  if (
    !current.some(
      (one) => one.boardId === target.boardId && one.itemId === target.frameId
    )
  ) {
    return null;
  }
  return brandKitsApi.save(kitId, {
    ...fresh.doc,
    deliverables: current.map((one) =>
      one.boardId === target.boardId && one.itemId === target.frameId
        ? { ...one, name }
        : one
    ),
  });
};
