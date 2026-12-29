import { useEffect } from "react";
import { withLogoUrls } from "../../../config/logoChanges";
import { onImageSwap } from "../../../services/collectionImageLinks";
import type { BoardItem } from "../../../types";

/**
 * An open canvas follows a collection picture's edit, as it follows a kit
 * logo's (useKitLogoFollow): every layer holding the old address takes the
 * new one, and the canvas saves.
 */
export const useCollectionImageFollow = (
  setItems: React.Dispatch<React.SetStateAction<BoardItem[]>>,
  setIsDirty: React.Dispatch<React.SetStateAction<boolean>>
) => {
  useEffect(
    () =>
      onImageSwap(({ from, to }) => {
        setItems((items) =>
          items.map((item) => withLogoUrls(item, [[from, to]]))
        );
        // Saved: one save more than needed when no layer held the picture.
        setIsDirty(true);
      }),
    [setItems, setIsDirty]
  );
};
