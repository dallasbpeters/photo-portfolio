import type { LogoEntry } from "../../config/brandKit";
import {
  type Ground,
  groundOfLogo,
  isKitLogo,
  kitLogoLinkOf,
  linkedTo,
  unlinked,
} from "../../config/logoSet";
import { useBrandKits } from "../../hooks/useBrandKits";
import type { BrandKit } from "../../services/brandKitService";
import type { BoardItem } from "../../types";
import { useActiveBrand } from "../brand/ActiveBrand";

/**
 * A logo layer's link to the brand's chosen logo (config/logoSet.ts).
 *
 * Linked: Auto shows the logo for the colour behind the layer and follows
 * it (groundBehind.ts), Light or Dark fixes one of the brand's two logos,
 * and Unlink makes it a plain picture again. Any logo of a brand kit offers
 * Link: the chosen light or dark logo keeps its ground, any other version
 * becomes the chosen logo for the colour behind it (Auto). Any other picture
 * shows nothing here.
 *
 * The brand is the board's active one, else the kit the picture belongs to:
 * a canvas with no brand picked still offers Link on a kit's logo.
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

/** A kit's logos; a kit still loading has no doc yet. */
const logosOf = (kit: BrandKit | null): readonly LogoEntry[] =>
  (kit?.resolvedDoc as BrandKit["resolvedDoc"] | null | undefined)?.logos ?? [];

/** The kit this layer belongs to: by its link, else by its picture. */
const kitOf = (
  item: BoardItem,
  active: BrandKit | null,
  kits: readonly BrandKit[]
): BrandKit | null => {
  const link = kitLogoLinkOf(item.config);
  const all = active ? [active, ...kits] : kits;
  if (link) {
    return all.find((kit) => kit.id === link.kitId) ?? null;
  }
  return all.find((kit) => isKitLogo(logosOf(kit), item.imageUrl)) ?? null;
};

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
  const active = useActiveBrand()?.kit ?? null;
  const link = kitLogoLinkOf(item.config);
  // The list only when the board's brand cannot place this layer.
  const activeKnows =
    active !== null &&
    (link
      ? link.kitId === active.id
      : isKitLogo(logosOf(active), item.imageUrl));
  const { kits } = useBrandKits(!activeKnows);
  const kit = kitOf(item, active, kits);
  if (!(link || kit)) {
    return null;
  }
  const logos = logosOf(kit);
  const linkTo = (ground: Ground, auto: boolean) =>
    kit ? onPatch(patchOf(linkedTo(item, kit.id, logos, ground, auto))) : null;
  return (
    <span className="creative__field">
      <span>Brand logo</span>
      <span className="creative-fit">
        {kit && link ? (
          <>
            <button
              aria-pressed={link.auto === true}
              className="creative-fit__option"
              onClick={() => linkTo(groundBehind, true)}
              title="Show the logo made for the colour behind it, and change with that colour"
              type="button"
            >
              Auto
            </button>
            {GROUNDS.map(({ ground, label, title }) => (
              <button
                aria-pressed={!link.auto && link.ground === ground}
                className="creative-fit__option"
                key={ground}
                onClick={() => linkTo(ground, false)}
                title={title}
                type="button"
              >
                {label}
              </button>
            ))}
          </>
        ) : null}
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
        {kit && !link ? (
          <button
            className="creative-fit__option"
            onClick={() => {
              const exact = groundOfLogo(logos, item.imageUrl);
              linkTo(exact ?? groundBehind, exact === null);
            }}
            title={`Follow ${kit.name}'s chosen logo: pick a new one in the kit and this changes too`}
            type="button"
          >
            Link
          </button>
        ) : null}
      </span>
    </span>
  );
}
