import { Refresh01Icon } from "@hugeicons-pro/core-stroke-sharp";
import { useState } from "react";
import { toast } from "sonner";
import { isReveal } from "../../../scripts/viaskai-logo/reveal.mjs";
import { OptionSelect } from "../../components/ui/option-select";
import { useBrandKits } from "../../hooks/useBrandKits";
import { brandKitsApi } from "../../services/brandKitService";
import { portfolioService } from "../../services/portfolioService";
import { useActiveBrand } from "../brand/ActiveBrand";
import { ActionButton } from "./ActionButton";

/** Whether a kept logo is the animated one: its sky is in its file. */
const isAnimated = async (url: string): Promise<boolean> => {
  try {
    return isReveal(await (await fetch(url)).text());
  } catch {
    return false;
  }
};

const placesOf = (replaced: Record<string, number>): string => {
  const total = Object.values(replaced).reduce((sum, n) => sum + n, 0);
  return total === 1 ? "1 place" : `${total} places`;
};

/**
 * Updates one of the kit's logos in place rather than adding another: its
 * file is drawn again from these settings, and every page, board, review
 * and kit that used the old file is given the new one (replaceLogo). The
 * animated logo is drawn with clouds; the kit's main logo (first in its
 * list) in one ink, as the animation is built from it.
 */
export function KitLogoUpdate({
  animatedSvg,
  stillSvg,
}: {
  /** The logo with clouds; null while they load. */
  animatedSvg: () => string | null;
  /** The still logo; `main` draws it in one ink. Null while a face loads. */
  stillSvg: (main: boolean) => string | null;
}) {
  const active = useActiveBrand();
  const { refresh } = useBrandKits();
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const kit = active?.kit;
  // A kit still loading has no document yet.
  const logos = kit?.doc?.logos ?? [];
  if (!kit || logos.length === 0) {
    return null;
  }

  const update = async () => {
    if (busy || !target) {
      if (!target) {
        toast.info("Pick the logo to update first.");
      }
      return;
    }
    setBusy(true);
    try {
      const fresh = await brandKitsApi.get(kit.id);
      const index = fresh.doc.logos.findIndex((l) => l.url === target);
      const entry = fresh.doc.logos[index];
      if (!entry) {
        throw new Error("That logo is no longer in the kit.");
      }
      const animated = await isAnimated(entry.url);
      const drawn = animated ? animatedSvg() : stillSvg(index === 0);
      if (!drawn) {
        throw new Error(
          "The typeface or the clouds are still loading. Try again."
        );
      }
      const url = animated
        ? (
            await portfolioService.uploadImageFile(
              new File([drawn], `${entry.label}.svg`, {
                type: "image/svg+xml",
              }),
              undefined,
              "brand-kits/logos"
            )
          ).url
        : await brandKitsApi.siteLogo({ svg: drawn });
      const replaced = await brandKitsApi.replaceLogo(entry.url, url);
      await refresh();
      setTarget(url);
      toast.success(`Updated "${entry.label}" in ${placesOf(replaced)}.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't update the logo");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <OptionSelect
        aria-label="Kit logo to update"
        onValueChange={setTarget}
        options={logos.map((logo) => ({ label: logo.label, value: logo.url }))}
        placeholder="Update a kit logo…"
        size="sm"
        value={target}
        width="fit"
      />
      <ActionButton
        icon={Refresh01Icon}
        label={busy ? "Updating…" : "Update this logo everywhere"}
        onClick={() => void update()}
        tip="draws the chosen kit logo again from these settings, and puts the new file everywhere the old one was used"
      />
    </>
  );
}
