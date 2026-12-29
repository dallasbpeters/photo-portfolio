import { useCallback, useRef } from "react";
import { toast } from "sonner";
import { useBeforeSiteReload } from "../../../hooks/beforeSiteReload";
import type { Board } from "../../../types";
import type { useBoardVersion } from "./useBoardVersion";

/**
 * The board's color variables: shown at once, written as a detail (like a
 * rename) so it never waits on the canvas save.
 */
export const useBoardColorVars = (
  updateDetails: ReturnType<typeof useBoardVersion>["updateDetails"],
  setBoard: React.Dispatch<React.SetStateAction<Board | null>>
) => {
  const pendingColors = useRef<Board["colorVars"]>(undefined);
  const colorQueue = useRef(Promise.resolve(true));
  const flushColors = useCallback(() => {
    const write = async () => {
      const colors = pendingColors.current;
      if (!colors) {
        return true;
      }
      try {
        await updateDetails({ colorVars: colors });
        if (pendingColors.current === colors) {
          pendingColors.current = undefined;
        }
        return true;
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Couldn't save the colors"
        );
        return false;
      }
    };
    colorQueue.current = colorQueue.current.then(write);
    return colorQueue.current;
  }, [updateDetails]);
  const saveColorsBeforeReload = useCallback(async () => {
    while (pendingColors.current) {
      // biome-ignore lint/performance/noAwaitInLoops: reload must wait for edits made during the previous save.
      if (!(await flushColors())) {
        return false;
      }
    }
    return true;
  }, [flushColors]);
  useBeforeSiteReload(saveColorsBeforeReload);
  const saveColorVars = async (colorVars: NonNullable<Board["colorVars"]>) => {
    setBoard((b) => (b ? { ...b, colorVars } : b));
    pendingColors.current = colorVars;
    await flushColors();
  };
  return saveColorVars;
};
