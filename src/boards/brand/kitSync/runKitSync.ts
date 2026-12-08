import { MAX_LOGOS } from "../../../../config/brandKit.js";
import { type BrandKit, brandKitsApi } from "../../../services/brandKitService";
import { portfolioService } from "../../../services/portfolioService";
import {
  labelOf,
  planSync,
  recordOf,
  type SyncAction,
  type SyncRecord,
  safeName,
} from "./plan";

/**
 * One kit brought into step with its folder on the Mac: the plan (plan.ts)
 * carried out through the desktop app (electron/kitSync.mjs) and the kit's
 * own API. Returns what changed, in words, for a toast.
 */

const TYPES: Record<string, string> = {
  gif: "image/gif",
  jpg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp",
};

const typeOf = (name: string) =>
  TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ??
  "application/octet-stream";

const toBase64 = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  const CHUNK = 0x80_00;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    text += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(text);
};

const fromBase64 = (base64: string, type: string): Blob => {
  const text = atob(base64);
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    bytes[i] = text.charCodeAt(i);
  }
  return new Blob([bytes], { type });
};

/** The kit's folder name: its name, as the Mac allows it. */
export const folderOf = (kit: Pick<BrandKit, "name">) => safeName(kit.name);

const upload = async (
  sync: KitSyncBridge,
  folder: string,
  name: string
): Promise<string> => {
  const blob = fromBase64(await sync.read(folder, name), typeOf(name));
  const file = new File([blob], name, { type: typeOf(name) });
  return (
    await portfolioService.uploadImageFile(file, undefined, "brand-kits/logos")
  ).url;
};

export const runKitSync = async (
  sync: KitSyncBridge,
  kit: BrandKit
): Promise<string[]> => {
  const folder = folderOf(kit);
  const { files, manifest } = await sync.list(folder);
  const record: SyncRecord = recordOf(manifest);
  const logos = kit.doc.logos.map((l) => ({ label: l.label, url: l.url }));
  const actions = planSync(logos, files, record);
  const shaOf = (name: string) => files.find((f) => f.name === name)?.sha ?? "";
  const done: string[] = [];
  const added: { name: string; url: string }[] = [];

  const run = async (action: SyncAction) => {
    switch (action.kind) {
      case "download": {
        const res = await fetch(action.url);
        if (!res.ok) {
          throw new Error(`Couldn't download ${action.name}`);
        }
        const sha = await sync.write(
          folder,
          action.name,
          await toBase64(await res.blob())
        );
        record.files[action.name] = { sha, url: action.url };
        return;
      }
      case "upload": {
        const url = await upload(sync, folder, action.name);
        await brandKitsApi.replaceLogo(action.url, url);
        record.files[action.name] = { sha: shaOf(action.name), url };
        done.push(`Updated ${labelOf(action.name)} from your Mac`);
        return;
      }
      case "add": {
        const url = await upload(sync, folder, action.name);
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

  if (added.length > 0) {
    const fresh = await brandKitsApi.get(kit.id);
    const room = Math.max(0, MAX_LOGOS - fresh.doc.logos.length);
    const fits = added.slice(0, room);
    if (fits.length > 0) {
      await brandKitsApi.save(kit.id, {
        ...fresh.doc,
        logos: [
          ...fresh.doc.logos,
          ...fits.map((a) => ({
            clearSpace: 0.5,
            label: labelOf(a.name),
            minWidth: 96,
            rules: "",
            url: a.url,
          })),
        ],
      });
      done.push(...fits.map((a) => `Added ${labelOf(a.name)} to ${kit.name}`));
    }
    for (const left of added.slice(room)) {
      // No room: not recorded, so it is tried again once there is.
      delete record.files[left.name];
      done.push(
        `${kit.name} already has ${MAX_LOGOS} logos, so ${left.name} wasn't added`
      );
    }
  }

  if (actions.length > 0) {
    await sync.saveManifest(folder, record);
  }
  return done;
};
