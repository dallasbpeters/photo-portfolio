import type { Board } from "../../types";
import {
  DeliverableGroups,
  useLiveDeliverables,
} from "../brandGuide/GuideDeliverables";
import "../brandGuide/GuideDeliverables.css";
import type { BrandKit } from "../../services/brandKitService";
import { fetchGuidePart } from "../../services/guideReader";
import { boardsApi, readPageError } from "../../services/portfolioService";
import { PageLoader } from "../ui/PageLoader";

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

export const hasMade = (kit: BrandKit | undefined): boolean =>
  (kit?.resolvedDoc.deliverables?.length ?? 0) > 0;

export function MadeSection({ kit, own }: { kit: BrandKit; own: boolean }) {
  const { error, has, live } = useLiveDeliverables(
    kit,
    own ? clientBoard(kit.id) : boardsApi.get
  );
  if (error) {
    return <p className="client-portal__note">These couldn't be loaded.</p>;
  }
  if (!has) {
    return <p className="client-portal__note">None yet.</p>;
  }
  return live.length > 0 ? (
    <div className="client-made">
      <DeliverableGroups live={live} />
    </div>
  ) : (
    <PageLoader label="Loading the designs" />
  );
}
