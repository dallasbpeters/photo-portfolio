import { HugeiconsIcon } from "@hugeicons/react";
import Link02Icon from "@hugeicons-pro/core-solid-standard/Link02Icon";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { BoardItem } from "../types";

/**
 * Copies the item's image link: /i/<item id> on this site, which always
 * serves the picture the item shows now (api/boards/image.ts). Put it in a
 * page, an email or a slide, and a new version of the item shows there too.
 */

/** The link, on the address the board is open at. */
export const imageLinkOf = (item: Pick<BoardItem, "id">): string =>
  `${window.location.origin}/i/${item.id}`;

/** True when the item has a picture the link can serve. */
export const hasImageLink = (item: BoardItem, shown: boolean): boolean =>
  item.kind === "frame"
    ? typeof item.config?.renderUrl === "string" && item.config.renderUrl !== ""
    : shown;

export function ImageLinkButton({
  item,
  shown,
}: {
  item: BoardItem;
  /** Whether the item shows a picture now. */
  shown: boolean;
}) {
  if (!hasImageLink(item, shown)) {
    return null;
  }
  return (
    <Button
      aria-label="Copy link"
      onClick={async () => {
        const link = imageLinkOf(item);
        try {
          await navigator.clipboard.writeText(link);
          toast.success("Image link copied", { description: link });
        } catch {
          toast.error("Couldn't copy it", { description: link });
        }
      }}
      size="xs"
      title="Copy a link to this picture that always shows its current version, to use anywhere"
      variant="ghost"
    >
      <HugeiconsIcon icon={Link02Icon} />
    </Button>
  );
}
