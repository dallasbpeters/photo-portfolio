import { useMemo } from "react";
import useSWR from "swr";
import { type AdobeFamily, fontRefId } from "../../config/fontRef";
import { brandKitsApi } from "../services/brandKitService";
import { useBrandKits } from "./useBrandKits";

/**
 * Every family in every Adobe Fonts project the brand kits connect, for the
 * font pickers. All of them, not only the active brand's: a project is
 * licensed to its owner for all their work, and a picker opened with no
 * brand active should still offer them. Each family once, as a font ref.
 */

export interface AdobeFont extends AdobeFamily {
  kitId: string;
  /** The font ref to store: `a:<project>:<family>`. */
  ref: string;
}

export const useAdobeFonts = (
  enabled: boolean,
  /** A project to include even if no saved kit names it yet. */
  extraKitId?: string | null
) => {
  const { kits } = useBrandKits();
  const ids = useMemo(() => {
    const found = new Set<string>();
    if (extraKitId) {
      found.add(extraKitId);
    }
    for (const kit of kits) {
      const id = kit.resolvedDoc?.adobeKitId ?? kit.doc?.adobeKitId;
      if (id) {
        found.add(id);
      }
    }
    return [...found].sort();
  }, [extraKitId, kits]);

  const result = useSWR(
    enabled && ids.length > 0 ? ["adobe-fonts", ...ids] : null,
    async (): Promise<AdobeFont[]> => {
      // A project that can't be read (unpublished, removed) is left out;
      // the others still show.
      const lists = await Promise.all(
        ids.map((kitId) =>
          brandKitsApi
            .adobeFamilies(kitId)
            .then((families) => families.map((family) => ({ family, kitId })))
            .catch(() => [])
        )
      );
      const seen = new Set<string>();
      const fonts: AdobeFont[] = [];
      for (const { family, kitId } of lists.flat()) {
        const ref = fontRefId({
          family: family.family,
          kitId,
          source: "adobe",
        });
        if (!seen.has(ref)) {
          seen.add(ref);
          fonts.push({ ...family, kitId, ref });
        }
      }
      return fonts.sort((a, b) =>
        (a.label || a.family).localeCompare(b.label || b.family)
      );
    },
    { revalidateOnFocus: false }
  );
  return result;
};
