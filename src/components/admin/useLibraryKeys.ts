import { useEffect } from "react";
import type { LibraryAsset } from "../../../config/assetLibrary";

const TYPING = "input, textarea, select, [contenteditable]";

/**
 * The library's keys: arrows move through the open asset, Escape closes it
 * and then clears the selection. Ignored while typing.
 */
export function useLibraryKeys({
  onClear,
  onOpen,
  openUrl,
  shown,
}: {
  onClear: () => void;
  onOpen: (url: string | null) => void;
  openUrl: string | null;
  shown: LibraryAsset[];
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(TYPING)) {
        return;
      }
      if (event.key === "Escape") {
        if (openUrl) {
          onOpen(null);
        } else {
          onClear();
        }
        return;
      }
      if (!(openUrl && ["ArrowLeft", "ArrowRight"].includes(event.key))) {
        return;
      }
      const at = shown.findIndex((asset) => asset.url === openUrl);
      const next = shown[at + (event.key === "ArrowRight" ? 1 : -1)];
      if (next) {
        event.preventDefault();
        onOpen(next.url);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClear, onOpen, openUrl, shown]);
}
