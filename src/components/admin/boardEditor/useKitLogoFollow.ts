import { useEffect, useRef } from "react";
import type { LogoEntry } from "../../../../config/brandKit.js";
import { changedLogos, withLogoUrls } from "../../../../config/logoChanges.js";
import { useBrandKits } from "../../../hooks/useBrandKits";
import type { BoardItem } from "../../../types";

/**
 * An open canvas follows a kit logo given a new file.
 *
 * The server puts the new file everywhere the old one was used
 * (api/_lib/replaceLogoUrl.ts), but an open board is the source of truth
 * while it is open and saves its whole arrangement: it would write its old
 * copy back. So it watches the brand kits, and when a logo's file changes,
 * swaps the address in its own items and saves them, the same as the server.
 */
export const useKitLogoFollow = (
  isLoaded: boolean,
  setItems: React.Dispatch<React.SetStateAction<BoardItem[]>>,
  setIsDirty: React.Dispatch<React.SetStateAction<boolean>>
) => {
  const { kits } = useBrandKits();
  const seen = useRef<Map<string, LogoEntry[]> | null>(null);

  useEffect(() => {
    if (kits.length === 0) {
      return;
    }
    const now = new Map(kits.map((kit) => [kit.id, kit.doc.logos]));
    const before = seen.current;
    seen.current = now;
    if (!(before && isLoaded)) {
      return;
    }
    const pairs = kits.flatMap((kit) =>
      changedLogos(before.get(kit.id) ?? [], kit.doc.logos)
    );
    if (pairs.length === 0) {
      return;
    }
    setItems((items) => items.map((item) => withLogoUrls(item, pairs)));
    // Saved: one save more than needed when no item held the old file.
    setIsDirty(true);
  }, [kits, isLoaded, setItems, setIsDirty]);
};
