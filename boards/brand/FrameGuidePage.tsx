import { useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { Button } from "@/components/ui/button";
import { useParams } from "@/lib/nextRouterCompat";
import { pageKey } from "../../config/guidePages";
import { brandKitsApi } from "../../services/brandKitService";
import type { BoardItem } from "../../types";
import { useActiveBrand } from "./ActiveBrand";

/**
 * Puts a frame on this board on the brand guide as a guideline page, from
 * anywhere on the board (the Studio's Add to brand guide). Null without an
 * active brand or a saved board.
 */
export const useAddGuidePage = (): ((frameId: string) => void) | null => {
  const kit = useActiveBrand()?.kit;
  const { boardId } = useParams<{ boardId: string }>();
  const { mutate } = useSWRConfig();
  if (!(kit && boardId)) {
    return null;
  }
  return (frameId: string) => {
    const page = { boardId, frameId };
    void (async () => {
      try {
        const fresh = await brandKitsApi.get(kit.id);
        const rest = fresh.doc.guidelinePages.filter(
          (p) => pageKey(p) !== pageKey(page)
        );
        const saved = await brandKitsApi.save(kit.id, {
          ...fresh.doc,
          guidelinePages: [...rest, page],
        });
        await mutate(["kit", kit.id], saved, { revalidate: false });
      } catch (e) {
        toast.error(
          e instanceof Error ? e.message : "Couldn't add it to the brand guide."
        );
      }
    })();
  };
};

/**
 * On a frame's toolbar: puts the frame on the board's brand guide as a
 * guideline page, or takes it off. The guide shows it live, as HTML, from
 * this board (GuideGuidelines.tsx), after the pages already there.
 */
export function FrameGuidePage({ item }: { item: BoardItem }) {
  const kit = useActiveBrand()?.kit;
  const { boardId } = useParams<{ boardId: string }>();
  const [busy, setBusy] = useState(false);
  const { mutate } = useSWRConfig();
  if (item.kind !== "frame" || !(kit && boardId)) {
    return null;
  }
  const page = { boardId, frameId: item.id };
  const on = kit.doc.guidelinePages.some((p) => pageKey(p) === pageKey(page));
  const toggle = async () => {
    setBusy(true);
    try {
      const fresh = await brandKitsApi.get(kit.id);
      const rest = fresh.doc.guidelinePages.filter(
        (p) => pageKey(p) !== pageKey(page)
      );
      const saved = await brandKitsApi.save(kit.id, {
        ...fresh.doc,
        guidelinePages: on ? rest : [...rest, page],
      });
      await mutate(["kit", kit.id], saved, { revalidate: false });
      await mutate((k) => Array.isArray(k) && k[0] === "brand-kits");
      toast.success(
        on
          ? `Taken off ${kit.name}’s brand guide`
          : `Added to ${kit.name}’s brand guide as a guideline page`
      );
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Couldn't update the brand guide."
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      aria-pressed={on}
      disabled={busy}
      onClick={() => void toggle()}
      size="xs"
      title={
        on
          ? "This frame is a page of the brand guide. Press to take it off."
          : "Show this frame on the brand guide as a guideline page, live"
      }
      variant="ghost"
    >
      {on ? "On brand guide" : "Add to brand guide"}
    </Button>
  );
}
