import { useEffect, useState } from "react";

/**
 * This person's kit sync settings, from the desktop app (kitSync.mjs), kept
 * current as they change. Null outside the app, in a build without
 * settings, and while loading.
 */
export const useKitSyncSettings = (): KitSyncSettings | null => {
  const [settings, setSettings] = useState<KitSyncSettings | null>(null);
  useEffect(() => {
    const sync = window.photosDesktop?.kitSync;
    if (!(sync?.settings && sync.onSettings)) {
      return;
    }
    let live = true;
    sync
      .settings()
      .then((s) => live && setSettings(s))
      .catch(() => undefined);
    const off = sync.onSettings(setSettings);
    return () => {
      live = false;
      off();
    };
  }, []);
  return settings;
};

/** Whether a kit is one this person syncs. */
export const syncsKit = (settings: KitSyncSettings, kitId: string) =>
  settings.kits === "all" || settings.kits.includes(kitId);
