import { HugeiconsIcon } from "@hugeicons/react";
import TradeMarkIcon from "@hugeicons-pro/core-solid-standard/TradeMarkIcon";
import { useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { Button } from "@/components/ui/button";
import { MAX_LOGOS } from "../../config/brandKit";
import { brandKitsApi } from "../../services/brandKitService";
import type { BoardItem } from "../../types";
import { useFrameActions } from "../FrameOpenContext";
import { currentImageUrl } from "../itemOutput";
import { useActiveBrand } from "./ActiveBrand";

/**
 * On a selected designed frame, or a picture: adds it to the board's brand
 * (the Brand panel's choice) as a logo. A frame is drawn as a vector SVG
 * named after it; a picture is added as the file it is, so an SVG stays an
 * SVG. Nothing for a plain frame or other items, or without a brand.
 */
const FILE_NAME = /[^/]+$/;
const EXTENSION = /\.[a-z0-9]+$/i;
const SUFFIX = /-[A-Za-z0-9]{20,}$/;

/** A picture's name for the logo list: its label, else its file name. */
const pictureLabel = (item: BoardItem, url: string): string => {
  if (item.body?.trim()) {
    return item.body.trim();
  }
  const file = decodeURIComponent(
    url.split("?")[0]?.match(FILE_NAME)?.[0] ?? ""
  );
  // Blob storage adds a random suffix to every file name: not part of it.
  return file.replace(EXTENSION, "").replace(SUFFIX, "") || "Logo";
};

export function FrameLogoButton({ item }: { item: BoardItem }) {
  const kit = useActiveBrand()?.kit ?? null;
  const { frameImage } = useFrameActions();
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const picture = item.kind === "frame" ? null : currentImageUrl(item);
  const isFrame = item.kind === "frame" && item.config?.designed === true;
  if (!(kit && (picture || (isFrame && frameImage)))) {
    return null;
  }
  const add = async () => {
    // A sub-brand using its parent's logos starts from those, so adding one
    // doesn't hide the rest.
    const base =
      kit.doc.logos.length > 0 ? kit.doc.logos : kit.resolvedDoc.logos;
    if (base.length >= MAX_LOGOS) {
      toast.error(`${kit.name} already has ${MAX_LOGOS} logos.`);
      return;
    }
    setBusy(true);
    try {
      const url = picture ?? (await frameImage?.(item.id))?.url;
      if (!url) {
        throw new Error("There's no picture to add.");
      }
      const label = picture
        ? pictureLabel(item, picture)
        : item.body?.trim() || "Logo";
      // Append onto the kit's current logos from the server, not the possibly
      // stale active-brand copy: the save replaces the whole document, so a
      // stale base silently drops anything saved to the kit since it was read.
      const fresh = await brandKitsApi.get(kit.id);
      const current =
        fresh.doc.logos.length > 0 ? fresh.doc.logos : fresh.resolvedDoc.logos;
      await brandKitsApi.save(kit.id, {
        ...fresh.doc,
        logos: [
          ...current,
          // The same starting numbers as an upload; the kit editor sets them.
          { clearSpace: 0.5, label, minWidth: 24, rules: "", url },
        ],
      });
      await mutate((key) => Array.isArray(key) && key[0] === "brand-kits");
      toast.success(`${label} added to ${kit.name}'s logos`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't add the logo."
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      aria-label="Brand logo"
      disabled={busy}
      onClick={() => void add()}
      size="xs"
      title={
        picture
          ? `Add this picture to ${kit.name}'s logos`
          : `Draw this frame as an SVG and add it to ${kit.name}'s logos`
      }
      variant="ghost"
    >
      <HugeiconsIcon icon={TradeMarkIcon} />
      {busy ? "Adding…" : ""}
    </Button>
  );
}
