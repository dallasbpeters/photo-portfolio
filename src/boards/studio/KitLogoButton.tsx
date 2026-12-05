import { BookmarkAdd01Icon, StarIcon } from "@hugeicons-pro/core-stroke-sharp";
import { useState } from "react";
import { toast } from "sonner";
import { type LogoEntry, MAX_LOGOS } from "../../../config/brandKit.js";
import { useBrandKits } from "../../hooks/useBrandKits";
import { brandKitsApi } from "../../services/brandKitService";
import { useActiveBrand } from "../brand/ActiveBrand";
import { ActionButton } from "./ActionButton";
import { logoTypeStill } from "./generators/logoType";
import type { RenderContext, StudioValues } from "./types";

/** The kit's logos with this one added, its name made unique among them. */
export const withNewLogo = (
  logos: LogoEntry[],
  name: string,
  url: string,
  /** First in the list: the kit's main logo, which the animation is built from. */
  main = false
): LogoEntry[] => {
  if (logos.length >= MAX_LOGOS) {
    throw new Error(
      `The kit holds ${MAX_LOGOS} logos. Remove one in the kit, then save again.`
    );
  }
  let label = name;
  for (let n = 2; logos.some((l) => l.label === label); n += 1) {
    label = `${name} ${n}`;
  }
  const entry = { clearSpace: 0.25, label, minWidth: 80, rules: "", url };
  return main ? [entry, ...logos] : [...logos, entry];
};

/**
 * Saves the picture as one of the active brand kit's logos: its SVG kept as
 * the kit's own file, added to the kit as it is now (not as the Studio last
 * read it), so nothing saved meanwhile is lost.
 */
export function KitLogoButton({
  main = false,
  name,
  svg,
}: {
  /** Saved as the kit's main logo, first in its list. */
  main?: boolean;
  /** What the logo is called in the kit. */
  name: string;
  /** The logo's SVG; null while its typeface loads. */
  svg: () => string | null;
}) {
  const active = useActiveBrand();
  const { refresh } = useBrandKits();
  const [busy, setBusy] = useState(false);
  const kit = active?.kit;
  return (
    <ActionButton
      icon={main ? StarIcon : BookmarkAdd01Icon}
      label={main ? "Save as the main logo" : "Save to brand kit"}
      onClick={async () => {
        if (!kit) {
          toast.error("Pick a brand at the top of the Studio first.");
          return;
        }
        if (busy) {
          return;
        }
        setBusy(true);
        try {
          const fresh = await brandKitsApi.get(kit.id);
          // Checked before the file is kept: a full kit keeps nothing.
          withNewLogo(fresh.doc.logos, name, "");
          const drawn = svg();
          if (!drawn) {
            throw new Error("The typeface is still loading. Try again.");
          }
          const url = await brandKitsApi.siteLogo({ svg: drawn });
          await brandKitsApi.save(kit.id, {
            ...fresh.doc,
            logos: withNewLogo(fresh.doc.logos, name, url, main),
          });
          await refresh();
          toast.success(
            main
              ? `Saved as ${kit.name}'s main logo. Its animated logo now uses it.`
              : `Saved to ${kit.name}'s logos`
          );
        } catch (e) {
          toast.error(
            e instanceof Error ? e.message : "Couldn't save the logo"
          );
        } finally {
          setBusy(false);
        }
      }}
      tip={
        main
          ? "first in the brand's logos: the animated logo with clouds is built from it"
          : "adds it to the brand's logos"
      }
    />
  );
}

/** Logo Type's two saves: as one of the kit's logos, or as its main logo. */
export function LogoTypeSaves({
  ctx,
  values,
}: {
  ctx: RenderContext;
  values: StudioValues;
}) {
  return (
    <>
      <KitLogoButton name="Logo type" svg={() => logoTypeStill(values, ctx)} />
      <KitLogoButton
        main
        name="Logo type"
        svg={() => logoTypeStill(values, ctx, true)}
      />
    </>
  );
}
