import type { BrandKitDoc } from "../../../config/brandKit";

interface Pick {
  label: string;
  url: string;
}

/** The brand's pictures, each once, logos first. */
export const picturesOf = (
  doc: BrandKitDoc | null,
  library: { title?: string | null; url: string }[]
): { group: string; picks: Pick[] }[] => {
  const seen = new Set<string>();
  const fresh = (picks: Pick[]) =>
    picks.filter((p) => {
      if (!p.url || seen.has(p.url)) {
        return false;
      }
      seen.add(p.url);
      return true;
    });
  return [
    {
      group: "Logos",
      picks: fresh(
        (doc?.logos ?? []).map((l) => ({
          label: l.label || "Logo",
          url: l.url,
        }))
      ),
    },
    {
      group: "Images",
      picks: fresh((doc?.onBrand ?? []).map((url) => ({ label: "", url }))),
    },
    {
      group: "Library",
      picks: fresh(library.map((i) => ({ label: i.title ?? "", url: i.url }))),
    },
  ].filter((g) => g.picks.length > 0);
};
