import { HugeiconsIcon } from "@hugeicons/react";
import Album02Icon from "@hugeicons-pro/core-stroke-standard/Album02Icon";
import { toast } from "sonner";
import { MAX_ONBRAND } from "../../../config/brandKit";
import { useBrandKits } from "../../hooks/useBrandKits";
import { type BrandKit, brandKitsApi } from "../../services/brandKitService";
import { useActiveBrand } from "../brand/ActiveBrand";

/**
 * "Add to <kit> images", on any picture on the board: puts it in the brand
 * kit's own images (its on-brand pictures), where the kit's pickers, its
 * guide and its agents find it. The board's brand when one is chosen;
 * otherwise each kit, so a board with no brand yet can still add to one.
 *
 * Its own file rather than a row in MenuRows.tsx, which is at the size limit;
 * MenuRows mounts it with the picked picture and it decides for itself
 * whether to appear.
 */

/** How many kits are offered when the board has no brand of its own. */
const MAX_OFFERED = 5;

/** The kit's own doc with the picture added, or null when it can't take it. */
export const withBrandImage = (
  kit: Pick<BrandKit, "doc" | "resolvedDoc">,
  url: string
): BrandKit["doc"] | null => {
  const own = kit.doc.onBrand;
  if (own.includes(url) || kit.resolvedDoc.onBrand.includes(url)) {
    return null;
  }
  if (own.length >= MAX_ONBRAND) {
    return null;
  }
  return { ...kit.doc, onBrand: [...own, url] };
};

export function BrandImageRow({
  rowClass,
  url,
}: {
  rowClass: string;
  url: string | null;
}) {
  const brand = useActiveBrand();
  const { kits, refresh } = useBrandKits();
  if (!url) {
    return null;
  }
  const offered = brand?.kit ? [brand.kit] : kits.slice(0, MAX_OFFERED);

  const add = async (kit: BrandKit) => {
    if (
      kit.doc.onBrand.includes(url) ||
      kit.resolvedDoc.onBrand.includes(url)
    ) {
      toast.message(`Already in ${kit.name}'s images`);
      return;
    }
    const doc = withBrandImage(kit, url);
    if (!doc) {
      toast.error(
        `${kit.name} already has ${MAX_ONBRAND} images. Remove one in the kit first.`
      );
      return;
    }
    const id = toast.loading(`Adding to ${kit.name}…`);
    try {
      await brandKitsApi.save(kit.id, doc);
      await refresh();
      toast.success(`Added to ${kit.name}'s images`, { id });
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't add it to the kit",
        { id }
      );
    }
  };

  return (
    <>
      {offered.map((kit) => (
        <button
          className={rowClass}
          key={kit.id}
          onClick={() => void add(kit)}
          type="button"
        >
          <HugeiconsIcon aria-hidden icon={Album02Icon} size={14} />
          <span>Add to {kit.name} images</span>
        </button>
      ))}
    </>
  );
}
