import type { BrandKitDoc } from "../../../config/brandKit";
import { brandKitsApi } from "../../../services/brandKitService";
import {
  type KitEntry,
  labelOf,
  type PartRules,
  planSync,
  recordOf,
  type SyncAction,
  type SyncRecord,
} from "./plan";

/**
 * One synced folder of a kit (its Logos, its Sounds) brought into step:
 * the plan (plan.ts) carried out through the folder and the kit. Logos and
 * sounds differ only in the folder calls, the rules, how a file is uploaded
 * and where the kit keeps its entries, so those come in; the rest is here,
 * once.
 *
 * One file failing (a pasted address that won't download, an upload that
 * drops) doesn't stop the others. The kit is saved with what worked, and
 * the record always, so nothing done is done twice; a file that failed, or
 * whose change the kit didn't take, is left out of it and tried again on
 * the next pass. A download the host refuses is recorded as skipped, so it
 * isn't tried every pass until its address changes. Failures are thrown at
 * the end, carrying what did sync (PartSyncError).
 */

/** The folder, with the kit and the part already chosen. */
export interface PartFolder {
  list: () => Promise<{ files: KitSyncFile[]; manifest: unknown }>;
  read: (name: string) => Promise<string>;
  saveManifest: (record: SyncRecord) => Promise<void>;
  write: (name: string, base64: string) => Promise<string>;
}

export interface PartKit<E extends KitEntry> {
  /** What a new entry made from a dropped file is told. */
  addedLine: (label: string) => string;
  /**
   * Where the pass's changes go when they don't belong in the kit's own
   * document (the pictures live in a collection). Given the files added and
   * the old address to new of each edited one; returns what changed in
   * words and the files there was no room for. Without it, the kit is saved.
   */
  apply?: (changes: {
    added: { name: string; url: string }[];
    replaced: ReadonlyMap<string, string>;
  }) => Promise<{ dropped: string[]; lines: string[] }>;
  entries: readonly E[];
  /** The kit's entries in a document, and a document holding others. */
  entriesOf: (doc: BrandKitDoc) => E[];
  /** What a file left out of a full kit is told. */
  fullLine: (name: string) => string;
  id: string;
  max: number;
  newEntry: (label: string, url: string) => E;
  /**
   * New addresses for files edited on the Mac, changed beyond this kit
   * (logos are replaced everywhere they are used). Without it they are
   * changed in this kit's entries only.
   */
  replaceEverywhere?: (replaced: ReadonlyMap<string, string>) => Promise<void>;
  rules: PartRules;
  /** A file from the folder into the site's store; resolves to its address. */
  upload: (name: string, base64: string) => Promise<string>;
  withEntries: (doc: BrandKitDoc, entries: E[]) => BrandKitDoc;
}

/** Some files failed; `lines` says what did sync, for the toasts. */
export class PartSyncError extends Error {
  readonly lines: string[];

  constructor(message: string, lines: string[]) {
    super(message);
    this.lines = lines;
  }
}

const toBase64 = async (blob: Blob): Promise<string> => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let text = "";
  const CHUNK = 0x80_00;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    text += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(text);
};

export const fromBase64 = (base64: string): Uint8Array<ArrayBuffer> => {
  const text = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(text.length));
  for (let i = 0; i < text.length; i += 1) {
    bytes[i] = text.charCodeAt(i);
  }
  return bytes;
};

export const reasonOf = (e: unknown) =>
  e instanceof Error ? e.message : "it didn't sync";

interface Changes {
  added: { name: string; url: string }[];
  /** Old address to new, with the file each came from. */
  replaced: Map<string, { name: string; url: string }>;
}

/**
 * The pass's changes onto the kit as it is now, so an edit made meanwhile
 * isn't lost. Returns what changed in words, and the files the kit had no
 * room for, which go unrecorded.
 */
const applyChanges = async <E extends KitEntry>(
  kit: PartKit<E>,
  { added, replaced }: Changes
): Promise<{ dropped: string[]; lines: string[] }> => {
  const urls = new Map([...replaced].map(([from, to]) => [from, to.url]));
  if (kit.apply) {
    return await kit.apply({ added, replaced: urls });
  }
  if (kit.replaceEverywhere && urls.size > 0) {
    await kit.replaceEverywhere(urls);
  }
  const ownReplace = !kit.replaceEverywhere && urls.size > 0;
  if (added.length === 0 && !ownReplace) {
    return { dropped: [], lines: [] };
  }
  const fresh = await brandKitsApi.get(kit.id);
  const now = kit
    .entriesOf(fresh.doc)
    .map((e) => ({ ...e, url: urls.get(e.url) ?? e.url }));
  const room = Math.max(0, kit.max - now.length);
  const fits = added.slice(0, room);
  const left = added.slice(room);
  if (fits.length > 0 || ownReplace) {
    await brandKitsApi.save(
      kit.id,
      kit.withEntries(fresh.doc, [
        ...now,
        ...fits.map((a) => kit.newEntry(labelOf(a.name, kit.rules), a.url)),
      ])
    );
  }
  return {
    dropped: left.map((a) => a.name),
    lines: [
      ...fits.map((a) => kit.addedLine(labelOf(a.name, kit.rules))),
      ...left.map((a) => kit.fullLine(a.name)),
    ],
  };
};

export const runPart = async <E extends KitEntry>(
  folder: PartFolder,
  kit: PartKit<E>
): Promise<string[]> => {
  const { files, manifest } = await folder.list();
  const record = recordOf(manifest);
  const actions = planSync(kit.entries, files, record, kit.rules);
  const shaOf = (name: string) => files.find((f) => f.name === name)?.sha ?? "";
  const changes: Changes = { added: [], replaced: new Map() };
  const done: string[] = [];
  const failed: string[] = [];
  let room = Math.max(0, kit.max - kit.entries.length);

  const download = async (name: string, url: string) => {
    let blob: Blob;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`the kit's copy answered ${res.status}`);
      }
      blob = await res.blob();
    } catch (e) {
      record.skipped[name] = url;
      throw e;
    }
    const sha = await folder.write(name, await toBase64(blob));
    record.files[name] = { sha, url };
    delete record.skipped[name];
  };

  const run = async (action: SyncAction) => {
    switch (action.kind) {
      case "download":
        await download(action.name, action.url);
        return;
      case "upload": {
        const url = await kit.upload(
          action.name,
          await folder.read(action.name)
        );
        changes.replaced.set(action.url, { name: action.name, url });
        record.files[action.name] = { sha: shaOf(action.name), url };
        done.push(`Updated ${labelOf(action.name, kit.rules)} from your Mac`);
        return;
      }
      case "add": {
        const url = await kit.upload(
          action.name,
          await folder.read(action.name)
        );
        changes.added.push({ name: action.name, url });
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
    if (action.kind === "add" && room <= 0) {
      // No room: not uploaded and not recorded, so it is tried again once
      // there is.
      done.push(kit.fullLine(action.name));
      continue;
    }
    try {
      // One at a time: each changes the record the next one reads.
      // biome-ignore lint/performance/noAwaitInLoops: in order, on purpose.
      await run(action);
      if (action.kind === "add") {
        room -= 1;
      }
    } catch (e) {
      failed.push(`${action.name} (${reasonOf(e)})`);
    }
  }

  if (changes.replaced.size > 0 || changes.added.length > 0) {
    try {
      const { dropped, lines } = await applyChanges(kit, changes);
      for (const name of dropped) {
        delete record.files[name];
      }
      done.push(...lines);
    } catch (e) {
      // The kit didn't take them: unrecorded, so they are tried again.
      for (const { name } of [...changes.replaced.values(), ...changes.added]) {
        delete record.files[name];
      }
      failed.push(`the changes to the kit (${reasonOf(e)})`);
    }
  }
  if (actions.length > 0) {
    await folder.saveManifest(record);
  }
  if (failed.length > 0) {
    throw new PartSyncError(`Couldn't sync ${failed.join(", ")}`, done);
  }
  return done;
};
