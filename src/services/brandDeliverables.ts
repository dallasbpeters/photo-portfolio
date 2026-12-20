import type { BrandDeliverables } from "../../config/checklistSources.js";
import { brandSharingApi, clientBrandsApi } from "./clientBrandsApi";

/**
 * A brand's deliverables, for its proposal checklist: the designs listed on
 * the brand (slide decks, cards, letterheads) and its saved cards and
 * letterheads. A failure leaves them unknown rather than failing the list.
 */
export const brandDeliverables = async (
  kitId: string
): Promise<BrandDeliverables | undefined> => {
  try {
    const [sharing, stationery] = await Promise.all([
      brandSharingApi.load(kitId),
      clientBrandsApi.stationery(kitId),
    ]);
    return { decks: sharing.decks, stationery };
  } catch {
    return undefined;
  }
};
