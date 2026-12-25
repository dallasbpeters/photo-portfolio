import type { ReactNode } from "react";
import useSWR from "swr";
import { FrameSlide } from "../../boards/present/FrameSlide";
import { imageOf } from "../../boards/tools/itemContext";
import {
  byType,
  deliverableKey,
  type KitDeliverable,
} from "../../config/kitDeliverables";
import type { BrandKit } from "../../services/brandKitService";
import { readPostBoard } from "../../services/socialPostService";
import type { Board, BoardItem } from "../../types";
import { GuideSectionHead } from "./GuideShell";
import { layersFor } from "./guidePages";
import "./GuideDeliverables.css";
import { Card, CardAction, CardContent } from "../ui/card";

/**
 * The brand's deliverables added from boards (config/kitDeliverables.ts),
 * grouped by type: each frame drawn live from its board's own layers, each
 * picture as it is on its board now. Left out while there are none.
 */

export interface Live extends KitDeliverable {
  item: BoardItem;
  items: BoardItem[];
}

/** The boards the deliverables are on, read once each, kept fresh. */
export const useLiveDeliverables = (
  kit: BrandKit | null | undefined,
  /** How a board is read: the guide's way by default (readPostBoard). */
  read: (boardId: string) => Promise<Board> = readPostBoard
) => {
  const list = kit?.resolvedDoc.deliverables ?? [];
  const ids = [...new Set(list.map((d) => d.boardId))];
  const { data, error } = useSWR(
    ids.length ? ["guide-deliverables", ...ids] : null,
    () => Promise.all(ids.map((id) => read(id))),
    { refreshInterval: 10_000, revalidateOnFocus: true }
  );
  const live = list.flatMap((d): Live[] => {
    const items = data?.find((b) => b.id === d.boardId)?.items ?? [];
    const item = items.find((i) => i.id === d.itemId);
    return item ? [{ ...d, item, items }] : [];
  });
  const loading = !(data || error) && ids.length > 0;
  return { error, has: loading ? list.length > 0 : live.length > 0, live };
};

/** One deliverable, drawn live from its board, or its picture. */
export function Deliverable({ one }: { one: Live }) {
  const { item } = one;
  if (item.kind === "frame") {
    return (
      <div
        className="guide-deliverables__live"
        style={{ aspectRatio: `${item.width} / ${item.height}` }}
      >
        <FrameSlide
          frame={item}
          layers={layersFor({ frame: item, items: one.items })}
        />
      </div>
    );
  }
  const src = imageOf(item);
  return src ? (
    <img
      alt={one.label}
      className="guide-deliverables__picture"
      height={Math.round(item.height)}
      loading="lazy"
      src={src}
      width={Math.round(item.width)}
    />
  ) : null;
}

/** The deliverables by type, each as it is on its board now. */
export function DeliverableGroups({
  actions,
  live,
}: {
  /** What sits under each one: the client area's downloads. */
  actions?: (one: Live) => ReactNode;
  live: Live[];
}) {
  return (
    <>
      {byType(live).map(([type, group]) => (
        <div className="guide-deliverables__group" key={type}>
          <h3 className="guide-deliverables__type">{type}</h3>
          <ul className="guide-deliverables__grid">
            {(group as Live[]).map((one) => (
              <Card key={deliverableKey(one)}>
                <CardContent>
                  <Deliverable one={one} />
                </CardContent>
                <CardContent>
                  <CardAction>{actions?.(one)}</CardAction>
                </CardContent>
              </Card>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

export function GuideDeliverables({ kit }: { kit: BrandKit }) {
  const { error, has, live } = useLiveDeliverables(kit);
  if (!has) {
    return null;
  }
  return (
    <section className="guide-sec" id="deliverables">
      <GuideSectionHead
        intro="What the brand looks like at work: each made on a board, and shown here as it is now."
        title="Deliverables"
      />
      {error ? <p role="status">Couldn’t load their boards.</p> : null}
      <DeliverableGroups live={live} />
    </section>
  );
}
