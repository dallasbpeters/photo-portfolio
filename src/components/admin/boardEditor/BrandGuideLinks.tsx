import BookOpen01Icon from "@hugeicons-pro/core-stroke-standard/BookOpen01Icon";
import { useState } from "react";
import { brandGuidePath, kitSlugs } from "../../../../config/kitSlug";
import { useActiveBrand } from "../../../boards/brand/ActiveBrand";
import { useBrandKits } from "../../../hooks/useBrandKits";
import type { BrandKit } from "../../../services/brandKitService";
import { HeaderIcon } from "./HeaderIcon";
import "./boardEditorChrome.css";

/**
 * Every brand's guide, from the board's header: one button opens a list of
 * the brands, each a link to its guide in a new tab, so the board stays
 * open. The brand this board is being worked in comes first; sub-brands sit
 * under their brand. Built like the frame links beside it.
 */

/** The brands in reading order: the board's own first, then each brand
 *  followed by its sub-brands, by name. */
export const guideOrder = (
  kits: BrandKit[],
  activeId: string | null
): { depth: number; kit: BrandKit }[] => {
  const byName = (a: BrandKit, b: BrandKit) => a.name.localeCompare(b.name);
  const tops = kits.filter((k) => !k.parentId).sort(byName);
  const ordered = tops.flatMap((top) => [
    { depth: 0, kit: top },
    ...kits
      .filter((k) => k.parentId === top.id)
      .sort(byName)
      .map((kit) => ({ depth: 1, kit })),
  ]);
  // A sub-brand whose brand isn't listed still shows, at the end.
  const listed = new Set(ordered.map((o) => o.kit.id));
  const strays = kits
    .filter((k) => !listed.has(k.id))
    .sort(byName)
    .map((kit) => ({ depth: 0, kit }));
  const all = [...ordered, ...strays];
  const active = all.find((o) => o.kit.id === activeId);
  return active
    ? [{ depth: 0, kit: active.kit }, ...all.filter((o) => o !== active)]
    : all;
};

/** A kit's guide at its short address, or by id when the list isn't known. */
export const guideHref = (slugOrId: string) => brandGuidePath(slugOrId);

export function BrandGuideLinks() {
  const [open, setOpen] = useState(false);
  const { kits } = useBrandKits();
  const activeId = useActiveBrand()?.kit?.id ?? null;
  if (kits.length === 0) {
    return null;
  }
  const rows = guideOrder(kits, activeId);
  const slugs = kitSlugs(kits);
  return (
    <span className="frame-links">
      <HeaderIcon
        icon={BookOpen01Icon}
        label="Brand guides"
        onClick={() => setOpen((was) => !was)}
        pressed={open}
      />
      {open ? (
        <>
          <button
            aria-label="Close"
            className="frame-links__scrim"
            onClick={() => setOpen(false)}
            type="button"
          />
          <ul aria-label="Brand guides" className="frame-links__menu">
            {rows.map(({ depth, kit }) => (
              <li key={kit.id}>
                <a
                  className="frame-links__row brand-guides__row"
                  data-depth={depth || undefined}
                  href={guideHref(slugs.get(kit.id) ?? kit.id)}
                  onClick={() => setOpen(false)}
                  rel="noopener"
                  target="_blank"
                >
                  <span className="frame-links__name">{kit.name}</span>
                  <span className="frame-links__copy">
                    {kit.id === activeId ? "This board's · Guide" : "Guide"}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </span>
  );
}
