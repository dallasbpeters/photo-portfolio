import {
  cleanKitSounds,
  type KitSound,
  MAX_SOUNDS,
} from "../../../../config/kitSound.js";
import type { BrandKit } from "../../../services/brandKitService";
import { uploadSound } from "../../io/uploadSound";
import { SOUND_RULES } from "./plan";
import { folderOf } from "./runKitSync";
import { fromBase64, runPart } from "./runPart";
import { isSharedSound } from "./sharedSounds";

/**
 * One kit's sound tracks brought into step with its Sounds folder on the
 * Mac, as runKitSync does its logos: the same runner (runPart), through the
 * desktop app's folder calls (kitSync.mjs parts), with the sound rules. A
 * track downloaded from Envato into the folder becomes a track in the kit.
 *
 * Tracks shared with every kit (sharedSounds.ts) are left out: they live
 * in the All Kits folder, not in each kit's.
 *
 * Needs a desktop build that syncs Sounds (`parts`); without one, nothing:
 * never the Logos calls.
 */

const PART: KitSyncPart = "Sounds";

export const runSoundSync = (
  sync: KitSyncBridge,
  kit: BrandKit
): Promise<string[]> => {
  const { parts } = sync;
  if (!parts) {
    return Promise.resolve([]);
  }
  const folder = folderOf(kit);
  const own = (doc: BrandKit["doc"]) =>
    (doc.sounds ?? []).filter((s) => !isSharedSound(s));
  const shared = (kit.doc.sounds ?? []).filter(isSharedSound);
  return runPart<KitSound>(
    {
      list: () => parts.list(folder, PART),
      read: (name) => parts.read(folder, PART, name),
      saveManifest: (record) => parts.saveManifest(folder, PART, record),
      write: (name, base64) => parts.write(folder, PART, name, base64),
    },
    {
      addedLine: (label) => `Added ${label} to ${kit.name}'s sounds`,
      entries: own(kit.doc),
      entriesOf: own,
      fullLine: (name) =>
        `${kit.name} already has ${MAX_SOUNDS} tracks, so ${name} wasn't added`,
      id: kit.id,
      max: MAX_SOUNDS - shared.length,
      newEntry: (label, url) => ({ credit: "", label, url }),
      rules: SOUND_RULES,
      // The file's type comes from its name (uploadTypeOf), as on upload.
      upload: async (name, base64) =>
        (await uploadSound(new File([fromBase64(base64)], name), kit.id)).url,
      // Own tracks first, then the shared ones the kit has now.
      withEntries: (doc, sounds) => ({
        ...doc,
        sounds: cleanKitSounds([
          ...sounds,
          ...(doc.sounds ?? []).filter(isSharedSound),
        ]),
      }),
    }
  );
};
