import { cleanKitSounds, MAX_SOUNDS } from "../../../../config/kitSound.js";
import { type BrandKit, brandKitsApi } from "../../../services/brandKitService";
import { uploadSound } from "../../io/uploadSound";
import {
  labelOf,
  planSync,
  recordOf,
  SOUND_RULES,
  type SyncAction,
  type SyncRecord,
} from "./plan";
import { folderOf } from "./runKitSync";

/**
 * One kit's sound tracks brought into step with its Sounds folder on the
 * Mac, as runKitSync does its logos: the same plan (plan.ts, with the sound
 * rules), through the desktop app's folder calls (kitSync.mjs parts). A
 * track downloaded from Envato into the folder becomes a track in the kit.
 *
 * Needs a desktop build that syncs Sounds (`parts`); without one, nothing.
 */

const PART: KitSyncPart = "Sounds";

const TYPES: Record<string, string> = {
  aac: "audio/aac",
  m4a: "audio/x-m4a",
  mp3: "audio/mpeg",
  wav: "audio/wav",
};

const typeOf = (name: string) =>
  TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "audio/mpeg";

const toBase64 = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  const CHUNK = 0x80_00;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    text += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(text);
};

const fileOf = (base64: string, name: string): File => {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    bytes[i] = text.charCodeAt(i);
  }
  return new File([bytes], name, { type: typeOf(name) });
};

export const runSoundSync = async (
  sync: KitSyncBridge,
  kit: BrandKit
): Promise<string[]> => {
  const { parts } = sync;
  if (!parts) {
    return [];
  }
  const folder = folderOf(kit);
  const { files, manifest } = await parts.list(folder, PART);
  const record: SyncRecord = recordOf(manifest);
  const sounds = (kit.doc.sounds ?? []).map((s) => ({
    label: s.label,
    url: s.url,
  }));
  const actions = planSync(sounds, files, record, SOUND_RULES);
  const shaOf = (name: string) => files.find((f) => f.name === name)?.sha ?? "";
  const replaced = new Map<string, string>();
  const added: { name: string; url: string }[] = [];
  const done: string[] = [];

  const upload = async (name: string) =>
    (
      await uploadSound(
        fileOf(await parts.read(folder, PART, name), name),
        kit.id
      )
    ).url;

  const run = async (action: SyncAction) => {
    switch (action.kind) {
      case "download": {
        const res = await fetch(action.url);
        if (!res.ok) {
          throw new Error(`Couldn't download ${action.name}`);
        }
        const sha = await parts.write(
          folder,
          PART,
          action.name,
          await toBase64(await res.blob())
        );
        record.files[action.name] = { sha, url: action.url };
        return;
      }
      case "upload": {
        const url = await upload(action.name);
        replaced.set(action.url, url);
        record.files[action.name] = { sha: shaOf(action.name), url };
        done.push(`Updated ${labelOf(action.name, SOUND_RULES)} from your Mac`);
        return;
      }
      case "add": {
        const url = await upload(action.name);
        added.push({ name: action.name, url });
        record.files[action.name] = { sha: shaOf(action.name), url };
        return;
      }
      case "forget": {
        delete record.files[action.name];
        if (!record.removed.includes(action.name)) {
          record.removed.push(action.name);
        }
        return;
      }
      default: {
        const entry = record.files[action.name];
        if (entry) {
          record.files[action.name] = { ...entry, detached: true };
        }
      }
    }
  };

  for (const action of actions) {
    // One at a time: each changes the record the next one reads.
    // biome-ignore lint/performance/noAwaitInLoops: in order, on purpose.
    await run(action);
  }

  if (replaced.size > 0 || added.length > 0) {
    // Onto the kit as it is now, so an edit made meanwhile isn't lost.
    const fresh = await brandKitsApi.get(kit.id);
    const now = (fresh.doc.sounds ?? []).map((s) => ({
      ...s,
      url: replaced.get(s.url) ?? s.url,
    }));
    const room = Math.max(0, MAX_SOUNDS - now.length);
    const fits = added.slice(0, room);
    await brandKitsApi.save(kit.id, {
      ...fresh.doc,
      sounds: cleanKitSounds([
        ...now,
        ...fits.map((a) => ({
          credit: "",
          label: labelOf(a.name, SOUND_RULES),
          url: a.url,
        })),
      ]),
    });
    done.push(
      ...fits.map(
        (a) => `Added ${labelOf(a.name, SOUND_RULES)} to ${kit.name}'s sounds`
      )
    );
    for (const left of added.slice(room)) {
      // No room: not recorded, so it is tried again once there is.
      delete record.files[left.name];
      done.push(
        `${kit.name} already has ${MAX_SOUNDS} tracks, so ${left.name} wasn't added`
      );
    }
  }

  if (actions.length > 0) {
    await parts.saveManifest(folder, PART, record);
  }
  return done;
};
