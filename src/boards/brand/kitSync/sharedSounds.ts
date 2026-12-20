import {
  cleanKitSounds,
  type KitSound,
  MAX_SOUNDS,
} from "../../../../config/kitSound.js";
import { SOUND_UPLOAD_PREFIX } from "../../../../config/uploads.js";
import { type BrandKit, brandKitsApi } from "../../../services/brandKitService";
import { uploadSound } from "../../io/uploadSound";
import { labelOf, recordOf, SOUND_RULES } from "./plan";
import { fromBase64, PartSyncError, reasonOf } from "./runPart";

/**
 * One Sounds folder for every brand kit: <sync folder>/All Kits/Sounds on
 * the Mac. A track put there is uploaded once and added to every kit; a
 * track taken out of it comes off every kit. One way, from the Mac: the
 * folder is the list.
 *
 * A shared track is told apart by its address (brand-sounds/shared/), so a
 * kit needs no new field, and the track picker and the client's check see
 * shared tracks as the kit's own. A kit's own tracks stay first; a kit
 * with no room left takes as many shared tracks as fit. A sub-brand with
 * no tracks of its own takes its parent's, shared ones with them, so it
 * isn't given copies.
 */

export const SHARED_FOLDER = "All Kits";
const SHARED_ID = "shared";
const PART: KitSyncPart = "Sounds";
const SHARED_PATH = `/${SOUND_UPLOAD_PREFIX}/${SHARED_ID}/`;

export const isSharedSound = (sound: Pick<KitSound, "url">) =>
  sound.url.includes(SHARED_PATH);

/** A kit's tracks with the shared ones as they are now, and what didn't fit. */
export const soundsWithShared = (
  kit: Pick<BrandKit, "parentId"> & { sounds: readonly KitSound[] },
  shared: readonly KitSound[]
): { left: number; sounds: KitSound[] } => {
  const own = kit.sounds.filter((s) => !isSharedSound(s));
  if (kit.parentId && own.length === 0) {
    return { left: 0, sounds: [] };
  }
  // A label or credit changed on the kit is kept.
  const had = new Map(kit.sounds.map((s) => [s.url, s]));
  const room = Math.max(0, MAX_SOUNDS - own.length);
  const fits = shared.slice(0, room).map((s) => had.get(s.url) ?? s);
  return { left: shared.length - fits.length, sounds: [...own, ...fits] };
};

const sameList = (a: readonly KitSound[], b: readonly KitSound[]) =>
  a.length === b.length && a.every((s, i) => s.url === b[i]?.url);

/** The folder's files into the store; returns the shared tracks and words. */
const syncFolder = async (parts: NonNullable<KitSyncBridge["parts"]>) => {
  const { files, manifest } = await parts.list(SHARED_FOLDER, PART);
  const record = recordOf(manifest);
  const lines: string[] = [];
  const failed: string[] = [];
  let changed = false;
  const tracks = files.filter((f) => SOUND_RULES.fileEnding.test(f.name));
  for (const file of tracks) {
    if (record.files[file.name]?.sha === file.sha) {
      continue;
    }
    try {
      // biome-ignore lint/performance/noAwaitInLoops: one upload at a time.
      const base64 = await parts.read(SHARED_FOLDER, PART, file.name);
      const { url } = await uploadSound(
        new File([fromBase64(base64)], file.name),
        SHARED_ID
      );
      record.files[file.name] = { sha: file.sha, url };
      changed = true;
      lines.push(
        `Added ${labelOf(file.name, SOUND_RULES)} to every brand kit's sounds`
      );
    } catch (e) {
      failed.push(`${file.name} (${reasonOf(e)})`);
    }
  }
  const present = new Set(tracks.map((f) => f.name));
  for (const name of Object.keys(record.files)) {
    if (!present.has(name)) {
      delete record.files[name];
      changed = true;
      lines.push(
        `Took ${labelOf(name, SOUND_RULES)} off every brand kit's sounds`
      );
    }
  }
  if (changed) {
    await parts.saveManifest(SHARED_FOLDER, PART, record);
  }
  const shared = Object.entries(record.files)
    .map(([name, { url }]) => ({
      credit: "",
      label: labelOf(name, SOUND_RULES),
      url,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  return { failed, lines, shared };
};

/** Every kit given the shared tracks; only kits that change are saved. */
const syncKits = async (shared: readonly KitSound[]) => {
  const lines: string[] = [];
  const failed: string[] = [];
  for (const listed of await brandKitsApi.list()) {
    const sounds = listed.doc.sounds ?? [];
    if (
      sameList(sounds, soundsWithShared({ ...listed, sounds }, shared).sounds)
    ) {
      continue;
    }
    try {
      // Read again, so an edit made meanwhile isn't lost.
      // biome-ignore lint/performance/noAwaitInLoops: one kit at a time.
      const kit = await brandKitsApi.get(listed.id);
      const next = soundsWithShared(
        { parentId: kit.parentId, sounds: kit.doc.sounds ?? [] },
        shared
      );
      await brandKitsApi.save(kit.id, {
        ...kit.doc,
        sounds: cleanKitSounds(next.sounds),
      });
      if (next.left > 0) {
        lines.push(
          `${kit.name} has ${MAX_SOUNDS} tracks, so ${next.left} shared ${next.left === 1 ? "track wasn't" : "tracks weren't"} added`
        );
      }
    } catch (e) {
      failed.push(`${listed.name} (${reasonOf(e)})`);
    }
  }
  return { failed, lines };
};

export const runSharedSounds = async (
  sync: KitSyncBridge
): Promise<string[]> => {
  const { parts } = sync;
  if (!parts) {
    return [];
  }
  const folder = await syncFolder(parts);
  const kits = await syncKits(folder.shared);
  const lines = [...folder.lines, ...kits.lines];
  const failed = [...folder.failed, ...kits.failed];
  if (failed.length > 0) {
    throw new PartSyncError(`Couldn't sync ${failed.join(", ")}`, lines);
  }
  return lines;
};
