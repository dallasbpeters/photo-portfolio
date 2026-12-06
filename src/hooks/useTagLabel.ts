import { useCallback } from "react";
import { tagLabel } from "../../config/brandTags.js";
import { useBrandKits } from "./useBrandKits";

/** A Library tag as a person reads it: a brand tag by its kit's name. */
export const useTagLabel = () => {
  const { kits } = useBrandKits();
  return useCallback((tag: string) => tagLabel(tag, kits), [kits]);
};
