import { useEffect } from "react";
import { toast } from "sonner";
import { brandKitsApi } from "../../../services/brandKitService";
import { getAuthToken } from "../../../services/portfolioService";
import { folderOf, runKitSync } from "./runKitSync";
import { runSoundSync } from "./runSoundSync";
import { syncsKit } from "./useKitSyncSettings";

/**
 * Keeps the sync folder in step with the kits, while the desktop app is
 * open, someone is signed in, and they have turned sync on (the settings
 * on Brand kits, KitSyncSettingsPanel), for the kits they chose. Draws nothing; says what it changed.
 *
 * It syncs every kit when it starts, again every minute (an edit made on the
 * web or on another machine), and a kit at once when a file in its folder
 * changes. One pass at a time; a change during a pass runs another after it.
 */

const EVERY_MS = 60_000;

type Sync = Parameters<typeof runKitSync>[0];
type Kit = Parameters<typeof runKitSync>[1];

/** Syncs one kit. `only` set: a failure is a toast; null: a console warning. */
const syncKit = async (sync: Sync, kit: Kit, only: string | null) => {
  try {
    for (const line of await runKitSync(sync, kit)) {
      toast.success(line);
    }
    // Its sound tracks too, in a desktop build that syncs them.
    for (const line of await runSoundSync(sync, kit)) {
      toast.success(line);
    }
  } catch (e) {
    const why = e instanceof Error ? e.message : "it didn't sync";
    if (only) {
      toast.error(`${kit.name}: ${why}`);
    } else {
      console.warn(`Kit sync, ${kit.name}: ${why}`);
    }
  }
};

/** Syncs every kit, or only the one in folder `only`, one at a time. */
const syncKits = async (
  sync: Sync,
  only: string | null,
  isStopped: () => boolean
) => {
  // Each person's settings, read each pass: off, or not this kit, is skipped.
  const settings = await sync.settings?.();
  if (!settings?.enabled) {
    return;
  }
  const kits = await brandKitsApi.list();
  for (const kit of kits) {
    if (
      isStopped() ||
      !syncsKit(settings, kit.id) ||
      (only && folderOf(kit) !== only)
    ) {
      continue;
    }
    // biome-ignore lint/performance/noAwaitInLoops: one kit at a time.
    await syncKit(sync, kit, only);
  }
};

/** What to run after the current pass: the same kit, or every kit. */
const nextAgain = (
  again: string | null | undefined,
  only: string | null
): string | null => (again === undefined || again === only ? only : null);

export function KitSync() {
  useEffect(() => {
    const sync = window.photosDesktop?.kitSync;
    if (!sync) {
      return;
    }
    let running = false;
    let again: string | null | undefined;
    let stopped = false;

    /** `only`: one kit's folder; null: every kit. */
    const pass = async (only: string | null) => {
      if (running) {
        again = nextAgain(again, only);
        return;
      }
      if (!getAuthToken()) {
        return;
      }
      running = true;
      try {
        await syncKits(sync, only, () => stopped);
      } catch (e) {
        console.warn("Kit sync couldn't list the kits:", e);
      } finally {
        running = false;
        if (again !== undefined && !stopped) {
          const next = again;
          again = undefined;
          pass(next).catch(() => undefined);
        }
      }
    };

    pass(null).catch(() => undefined);
    const timer = window.setInterval(() => {
      pass(null).catch(() => undefined);
    }, EVERY_MS);
    const off = sync.onChange(({ kit }) => {
      pass(kit).catch(() => undefined);
    });
    // Turned on, a new folder, other kits: a full pass at once.
    const offSettings = sync.onSettings?.(() => {
      pass(null).catch(() => undefined);
    });
    return () => {
      stopped = true;
      window.clearInterval(timer);
      off();
      offSettings?.();
    };
  }, []);
  return null;
}
