import { useEffect, useRef } from "react";
import type { LogoEntry } from "../../../config/brandKit";
import { changedLogos, withLogoUrls } from "../../../config/logoChanges";
import { chosenChanges, followChosen } from "../../../config/logoSet";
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
 * The same for a different logo chosen for a ground: copies linked to that
 * ground (config.kitLogo) take the new one (api/_lib/followChosenLogo.ts).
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
    // A different logo chosen for a ground: linked copies follow it.
    const chosen = kits.flatMap((kit) => {
      const changes = chosenChanges(before.get(kit.id) ?? [], kit.doc.logos);
      return changes.length > 0 ? [{ changes, kitId: kit.id }] : [];
    });
    if (pairs.length === 0 && chosen.length === 0) {
      return;
    }
    setItems((items) =>
      items.map((item) =>
        chosen.reduce(
          (next, { changes, kitId }) => followChosen(next, kitId, changes),
          withLogoUrls(item, pairs)
        )
      )
    );
    // Saved: one save more than needed when no item held the old file.
    setIsDirty(true);
  }, [kits, isLoaded, setItems, setIsDirty]);
};
