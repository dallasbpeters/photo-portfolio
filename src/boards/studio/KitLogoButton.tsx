import { BookmarkAdd01Icon } from "@hugeicons-pro/core-stroke-sharp";
import { useState } from "react";
import { toast } from "sonner";
import { type LogoEntry, MAX_LOGOS } from "../../../config/brandKit.js";
import { useBrandKits } from "../../hooks/useBrandKits";
import { brandKitsApi } from "../../services/brandKitService";
import { useActiveBrand } from "../brand/ActiveBrand";
import { ActionButton } from "./ActionButton";

/** The kit's logos with this one added, its name made unique among them. */
export const withNewLogo = (
  logos: LogoEntry[],
  name: string,
  url: string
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
  return [...logos, { clearSpace: 0.25, label, minWidth: 80, rules: "", url }];
};

/**
 * Saves the picture as one of the active brand kit's logos: its SVG kept as
 * the kit's own file, added to the kit as it is now (not as the Studio last
 * read it), so nothing saved meanwhile is lost.
 */
export function KitLogoButton({
  name,
  svg,
}: {
  /** What the logo is called in the kit. */
  name: string;
  svg: () => string;
}) {
  const active = useActiveBrand();
  const { refresh } = useBrandKits();
  const [busy, setBusy] = useState(false);
  const kit = active?.kit;
  return (
    <ActionButton
      icon={BookmarkAdd01Icon}
      label="Save to brand kit"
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
          const url = await brandKitsApi.siteLogo({ svg: svg() });
          await brandKitsApi.save(kit.id, {
            ...fresh.doc,
            logos: withNewLogo(fresh.doc.logos, name, url),
          });
          await refresh();
          toast.success(`Saved to ${kit.name}'s logos`);
        } catch (e) {
          toast.error(
            e instanceof Error ? e.message : "Couldn't save the logo"
          );
        } finally {
          setBusy(false);
        }
      }}
      tip="adds it to the brand's logos"
    />
  );
}
