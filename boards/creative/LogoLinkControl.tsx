import {
  type Ground,
  groundOfLogo,
  kitLogoLinkOf,
  linkedTo,
  unlinked,
} from "../../config/logoSet";
import type { BoardItem } from "../../types";
import { useActiveBrand } from "../brand/ActiveBrand";

/**
 * A logo layer's link to the brand's chosen logo (config/logoSet.ts).
 *
 * Linked: Auto shows the logo for the colour behind the layer and follows
 * it (groundBehind.ts), Light or Dark fixes one of the brand's two logos,
 * and Unlink makes it a plain picture again. A plain copy of the brand's light
 * or dark logo offers Link. Any other picture shows nothing here.
 */

const GROUNDS: { ground: Ground; label: string; title: string }[] = [
  {
    ground: "light",
    label: "Light",
    title: "Show the brand's logo for light grounds",
  },
  {
    ground: "dark",
    label: "Dark",
    title: "Show the brand's logo for dark grounds",
  },
];

/** Only what linking changes, for the layer's patch. */
const patchOf = (item: BoardItem): Partial<BoardItem> => ({
  config: item.config,
  imageUrl: item.imageUrl,
  thumbUrl: item.thumbUrl,
});

export function LogoLinkControl({
  groundBehind,
  item,
  onPatch,
}: {
  /** Light or dark, the colour behind the layer now. */
  groundBehind: Ground;
  item: BoardItem;
  onPatch: (patch: Partial<BoardItem>) => void;
}) {
  const kit = useActiveBrand()?.kit ?? null;
  const link = kitLogoLinkOf(item.config);
  const logos = kit?.resolvedDoc.logos ?? [];
  const copyOf = link ? null : groundOfLogo(logos, item.imageUrl);
  if (!(link || (kit && copyOf))) {
    return null;
  }
  // Linked to another brand's logo: it can only be unlinked from here.
  const ours = kit && link?.kitId === kit.id ? kit : null;
  return (
    <span className="creative__field">
      <span>Brand logo</span>
      <span className="creative-fit">
        {ours && link ? (
          <button
            aria-pressed={link.auto === true}
            className="creative-fit__option"
            onClick={() =>
              onPatch(
                patchOf(linkedTo(item, ours.id, logos, groundBehind, true))
              )
            }
            title="Show the logo made for the colour behind it, and change with that colour"
            type="button"
          >
            Auto
          </button>
        ) : null}
        {ours && link
          ? GROUNDS.map(({ ground, label, title }) => (
              <button
                aria-pressed={!link.auto && link.ground === ground}
                className="creative-fit__option"
                key={ground}
                onClick={() =>
                  onPatch(patchOf(linkedTo(item, ours.id, logos, ground)))
                }
                title={title}
                type="button"
              >
                {label}
              </button>
            ))
          : null}
        {link ? (
          <button
            className="creative-fit__option"
            onClick={() => onPatch(patchOf(unlinked(item)))}
            title="Keep this picture; stop following the brand's chosen logo"
            type="button"
          >
            Unlink
          </button>
        ) : null}
        {kit && copyOf ? (
          <button
            className="creative-fit__option"
            onClick={() =>
              onPatch(patchOf(linkedTo(item, kit.id, logos, copyOf)))
            }
            title="Follow the brand's chosen logo: pick a new one and this changes too"
            type="button"
          >
            Link
          </button>
        ) : null}
      </span>
    </span>
  );
}
