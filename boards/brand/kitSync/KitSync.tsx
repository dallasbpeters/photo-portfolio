import { useEffect } from "react";
import { toast } from "sonner";
import { brandKitsApi } from "../../../services/brandKitService";
import { getAuthToken } from "../../../services/portfolioService";
import { EVERY_MS, pacer, quietly } from "./pace";
import { runDeliverablesSync } from "./runDeliverablesSync";
import { folderOf, runKitSync } from "./runKitSync";
import { PartSyncError, reasonOf } from "./runPart";
import { runPicturesSync } from "./runPicturesSync";
import { runSoundSync } from "./runSoundSync";
import { runSharedSounds, SHARED_FOLDER } from "./sharedSounds";
import { syncsKit } from "./useKitSyncSettings";

/**
 * Keeps the sync folder in step with the kits, while the desktop app is
 * open, someone is signed in, and they have turned sync on (the settings
 * on Brand kits, KitSyncSettingsPanel), for the kits they chose. Draws nothing; says what it changed.
 *
 * It syncs every kit when it starts, again every five minutes (an edit made
 * on the web or on another machine), and a kit when a file in its folder
 * changes and the folder goes quiet. Its own writes don't start another
 * pass (pace.ts). One pass at a time; a change during a pass runs another
 * after it.
 */

type Sync = Parameters<typeof runKitSync>[0];
type Kit = Parameters<typeof runKitSync>[1];

/**
 * Syncs one kit's logos, then its sounds, each on its own: one failing
 * doesn't stop the other, and what did sync is still said. `only` set: a
 * failure is a toast; null: a console warning.
 */
export const syncKit = async (sync: Sync, kit: Kit, only: string | null) => {
  const parts = [
    { run: runKitSync, what: "logos" },
    { run: runSoundSync, what: "sounds" },
    { run: runDeliverablesSync, what: "deliverables" },
    { run: runPicturesSync, what: "pictures" },
  ];
  for (const { run, what } of parts) {
    let lines: string[] = [];
    try {
      // biome-ignore lint/performance/noAwaitInLoops: one folder at a time.
      lines = await run(sync, kit);
    } catch (e) {
      lines = e instanceof PartSyncError ? e.lines : [];
      const why = `${kit.name} ${what}: ${reasonOf(e)}`;
      if (only) {
        toast.error(why);
      } else {
        console.warn(`Kit sync, ${why}`);
      }
    }
    for (const line of lines) {
      toast.success(line);
    }
  }
};

/** The tracks shared with every kit; a failure is said as syncKit says one. */
const syncShared = async (sync: Sync, only: string | null) => {
  let lines: string[] = [];
  try {
    lines = await runSharedSounds(sync);
  } catch (e) {
    lines = e instanceof PartSyncError ? e.lines : [];
    const why = `Shared sounds: ${reasonOf(e)}`;
    if (only) {
      toast.error(why);
    } else {
      console.warn(`Kit sync, ${why}`);
    }
  }
  for (const line of lines) {
    toast.success(line);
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
  // The All Kits folder: every kit, whichever were chosen.
  if (!only || only === SHARED_FOLDER) {
    await syncShared(sync, only);
    if (only) {
      return;
    }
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
    const pace = pacer();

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
      pace.started();
      try {
        await syncKits(sync, only, () => stopped);
      } catch (e) {
        console.warn("Kit sync couldn't list the kits:", e);
      } finally {
        running = false;
        pace.ended(Date.now());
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
    const changed = quietly<string>((kit) => {
      pass(kit).catch(() => undefined);
    });
    const off = sync.onChange(({ kit }) => {
      if (pace.wants(Date.now())) {
        changed.call(kit);
      }
    });
    // Turned on, a new folder, other kits: a full pass at once.
    const offSettings = sync.onSettings?.(() => {
      pass(null).catch(() => undefined);
    });
    return () => {
      stopped = true;
      window.clearInterval(timer);
      changed.stop();
      off();
      offSettings?.();
    };
  }, []);
  return null;
}
