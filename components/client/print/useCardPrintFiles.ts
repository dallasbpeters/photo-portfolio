import { useCallback } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { printOrdersApi } from "../../../services/printOrdersApi";
import { type CardSource, makeCardFiles } from "./cardPrintFiles";

/**
 * Makes card print files from the client area, says so, and has the Print
 * page read them again (its products and mockups follow the files).
 */
export const useCardPrintFiles = (kitId: string) => {
  const { mutate } = useSWRConfig();
  return useCallback(
    async (sources: readonly CardSource[], quiet = false) => {
      if (!sources.length) {
        return 0;
      }
      const wait = quiet ? undefined : toast.loading("Making the print files…");
      try {
        const files = await printOrdersApi.files(kitId);
        const made = await makeCardFiles(kitId, sources, files);
        await Promise.all([
          mutate(["print-files", kitId]),
          mutate(["print-products", kitId]),
        ]);
        if (made > 0) {
          toast.success(
            made === 1
              ? "Print file made. Its mockup is drawn again."
              : `${made} print files made. Their mockups are drawn again.`,
            { id: wait }
          );
        } else if (wait !== undefined) {
          toast.dismiss(wait);
        }
        return made;
      } catch (e) {
        if (quiet) {
          // Not this viewer's to make (a client who may not edit it).
          console.warn("Card print files not made", e);
          return 0;
        }
        toast.error(
          e instanceof Error ? e.message : "Could not make the print files",
          { id: wait }
        );
        return 0;
      }
    },
    [kitId, mutate]
  );
};
