import { mutate } from "swr";
import { useConfirm } from "../../components/admin/ConfirmProvider";
import { useBrandKits } from "../../hooks/useBrandKits";
import { useCollectionImages } from "../../hooks/useCollectionImages";
import { brandKitsApi } from "../../services/brandKitService";
import { collectionsApi } from "../../services/libraryService";
import { useActiveBrand } from "../brand/ActiveBrand";
import { useKitSvgs } from "../brand/kitSvgs";

/**
 * The active brand kit's pictures, for the Studio's Brand kit source: its
 * images (on-brand pictures) and library first, then its logos and its
 * components drawn as SVG (kitSvgs.ts). The library is fetched only while
 * the source is open.
 *
 * A kit image or a library picture can be removed from here: an image comes
 * out of the kit (a new version, so it can be brought back from History); a
 * library picture comes out of the kit's collection, and its file stays.
 * Logos are changed in the kit, where the site's uses of them are shown;
 * components are drawn from the kit's components, so neither is removed here.
 */
export const useKitShelf = (open: boolean) => {
  const brand = useActiveBrand();
  const kit = brand?.kit ?? null;
  // A client is given the brand's files with the brand, and removes none.
  const client = brand?.client;
  const doc = kit?.resolvedDoc ?? null;
  const svgs = useKitSvgs();
  const { refresh } = useBrandKits();
  const { confirm } = useConfirm();
  const collectionId = doc?.libraryCollectionId ?? null;
  const { images: library } = useCollectionImages(
    open && !client ? collectionId : null
  );
  const urls = [
    ...new Set([
      ...(doc?.onBrand ?? []),
      ...library.map((item) => item.url),
      ...(client?.pictures ?? []),
      ...(doc?.logos ?? []).map((logo) => logo.url),
      ...svgs.map((k) => k.url),
    ]),
  ];

  /** Where a picture can be removed from: the kit's own images, or its library. */
  const placeOf = (url: string): "image" | "library" | null => {
    // Only the kit's own images: a parent's show through and are its to change.
    if (kit?.doc.onBrand.includes(url)) {
      return "image";
    }
    return library.some((item) => item.url === url) ? "library" : null;
  };

  const remove = async (url: string): Promise<void> => {
    const place = placeOf(url);
    if (!(kit && place)) {
      return;
    }
    const sure = await confirm({
      confirmLabel: "Remove",
      description:
        place === "image"
          ? `It comes out of ${kit.name}'s images. The kit keeps a version from before, in its History.`
          : `It comes out of ${kit.name}'s library collection. The file itself is kept.`,
      destructive: true,
      title: "Remove this picture from the brand kit?",
    });
    if (!sure) {
      return;
    }
    if (place === "image") {
      await brandKitsApi.save(kit.id, {
        ...kit.doc,
        onBrand: kit.doc.onBrand.filter((u) => u !== url),
      });
      await refresh();
      return;
    }
    const item = library.find((i) => i.url === url);
    if (item && collectionId) {
      await collectionsApi.removeItem(collectionId, item.id);
      await mutate(["collection", collectionId]);
    }
  };

  return {
    has: urls.length > 0 || Boolean(collectionId),
    removable: (url: string) => !client && placeOf(url) !== null,
    remove,
    urls,
  };
};
