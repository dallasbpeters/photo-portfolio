import BookmarkAdd01Icon from "@hugeicons-pro/core-stroke-sharp/BookmarkAdd01Icon";
import CloudIcon from "@hugeicons-pro/core-stroke-sharp/CloudIcon";
import StarIcon from "@hugeicons-pro/core-stroke-sharp/StarIcon";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { type LogoEntry, MAX_LOGOS } from "../../config/brandKit";
import { useBrandKits } from "../../hooks/useBrandKits";
import { isReveal } from "../../scripts/viaskai-logo/reveal.mjs";
import { brandKitsApi } from "../../services/brandKitService";
import { portfolioService } from "../../services/portfolioService";
import { useActiveBrand } from "../brand/ActiveBrand";
import { ActionButton } from "./ActionButton";
import {
  logoTypeName,
  logoTypeStill,
  logoTypeTool,
} from "./generators/logoType";
import { KitLogoUpdate } from "./KitLogoUpdate";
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

const iconOf = (main: boolean, animated: boolean) => {
  if (main) {
    return StarIcon;
  }
  return animated ? CloudIcon : BookmarkAdd01Icon;
};

const labelOf = (main: boolean, animated: boolean) => {
  if (main) {
    return "Save as the main logo";
  }
  return animated ? "Save the animated logo" : "Save to brand kit";
};

const tipOf = (main: boolean, animated: boolean) => {
  if (main) {
    return "the still logo, first in the brand's logos: the site's animated logo and the films are built from it";
  }
  return animated
    ? "with clouds drifting in the second word, added to the brand's logos"
    : "the still logo, added to the brand's logos";
};

/**
 * Saves the picture as one of the active brand kit's logos: its SVG kept as
 * the kit's own file, added to the kit as it is now (not as the Studio last
 * read it), so nothing saved meanwhile is lost.
 */
export function KitLogoButton({
  animated = false,
  main = false,
  name,
  svg,
}: {
  /**
   * The animated logo, kept as the file it is, as an upload in the kit's
   * Logos is: its motion is its CSS, which the cleaning for drawn logos
   * would take out.
   */
  animated?: boolean;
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
      icon={iconOf(main, animated)}
      label={labelOf(main, animated)}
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
            throw new Error(
              "The typeface or the clouds are still loading. Try again."
            );
          }
          const url = animated
            ? (
                await portfolioService.uploadImageFile(
                  new File([drawn], `${name}.svg`, { type: "image/svg+xml" }),
                  undefined,
                  "brand-kits/logos"
                )
              ).url
            : await brandKitsApi.siteLogo({ svg: drawn });
          await brandKitsApi.save(kit.id, {
            ...fresh.doc,
            logos: withNewLogo(fresh.doc.logos, name, url, main),
          });
          await refresh();
          toast.success(
            main
              ? `Saved as ${kit.name}'s main logo. Its animated logo now uses it.`
              : `Saved to ${kit.name}'s logos as "${name}"`
          );
        } catch (e) {
          toast.error(
            e instanceof Error ? e.message : "Couldn't save the logo"
          );
        } finally {
          setBusy(false);
        }
      }}
      tip={tipOf(main, animated)}
    />
  );
}

/** The animated logo with clouds, whatever the Clouds switch says. */
const cloudsSvg = (values: StudioValues, ctx: RenderContext) => {
  const svg = logoTypeTool.render({ ...values, clouds: true }, ctx);
  return isReveal(svg) ? svg : null;
};

/**
 * Logo Type's saves: a kit logo updated in place everywhere it is used, or
 * a new one: the still logo, the animated logo with clouds
 * (kept as the file it is), and the still logo as the kit's main logo, which
 * the site's animated logo and the films are built from.
 */
export function LogoTypeSaves({
  ctx,
  values,
}: {
  ctx: RenderContext;
  values: StudioValues;
}) {
  // The kit is the studio's to change: a client downloads the logo.
  const client = Boolean(useActiveBrand()?.client);
  // The cloud pictures load the first time clouds are drawn: asked for now,
  // so they are ready when the animated logo is saved.
  useEffect(() => {
    logoTypeTool.render({ ...values, clouds: true }, ctx);
  }, [values, ctx]);
  if (client) {
    return null;
  }
  const name = logoTypeName(values, ctx);
  return (
    <>
      <KitLogoUpdate
        animatedSvg={() => cloudsSvg(values, ctx)}
        clouds={values.clouds === true}
        stillSvg={(main) => logoTypeStill(values, ctx, main)}
      />
      <KitLogoButton name={name} svg={() => logoTypeStill(values, ctx)} />
      <KitLogoButton
        animated
        name={`${name}, clouds`}
        svg={() => cloudsSvg(values, ctx)}
      />
      <KitLogoButton
        main
        name={name}
        svg={() => logoTypeStill(values, ctx, true)}
      />
    </>
  );
}
