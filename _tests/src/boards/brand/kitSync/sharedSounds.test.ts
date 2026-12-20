import { beforeEach, expect, it, vi } from "vitest";
import { MAX_SOUNDS } from "../../../../../config/kitSound";

/**
 * The All Kits Sounds folder: one list of tracks given to every kit. The
 * desktop app, the site's API and the upload are fakes.
 */

interface Sound {
  credit: string;
  label: string;
  url: string;
}
interface Kit {
  doc: { sounds: Sound[] };
  id: string;
  name: string;
  parentId: string | null;
}

const state = vi.hoisted(() => ({
  kits: [] as Kit[],
  saved: new Map<string, Sound[]>(),
  uploaded: [] as string[],
}));

vi.mock("../../../../../src/services/brandKitService", () => ({
  brandKitsApi: {
    get: (id: string) => Promise.resolve(state.kits.find((k) => k.id === id)),
    list: () => Promise.resolve(state.kits),
    save: (id: string, doc: { sounds: Sound[] }) => {
      state.saved.set(id, doc.sounds);
      return Promise.resolve();
    },
  },
}));
vi.mock("../../../../../src/boards/io/uploadSound", () => ({
  uploadSound: (file: File, kitId: string) => {
    state.uploaded.push(file.name);
    return Promise.resolve({
      url: `https://blob.test/brand-sounds/${kitId}/${file.name}`,
    });
  },
}));

const { isSharedSound, runSharedSounds, soundsWithShared } = await import(
  "../../../../../src/boards/brand/kitSync/sharedSounds"
);

const OWN = {
  credit: "",
  label: "Own",
  url: "https://blob.test/brand-sounds/k1/own.mp3",
};
const DRIVE = {
  credit: "",
  label: "Drive",
  url: "https://blob.test/brand-sounds/shared/Drive.mp3",
};

/** The All Kits folder in memory, through the desktop app's folder calls. */
const folder = (files: string[], manifest: unknown = null) => {
  const written: unknown[] = [];
  const sync = {
    parts: {
      list: () =>
        Promise.resolve({
          files: files.map((name) => ({ name, sha: `sha-${name}`, size: 1 })),
          manifest,
        }),
      read: () => Promise.resolve(btoa("abc")),
      saveManifest: (_k: string, _p: string, record: unknown) => {
        written.push(record);
        return Promise.resolve();
      },
      write: () => Promise.resolve(""),
    },
  } as unknown as KitSyncBridge;
  return { sync, written };
};

const kit = (
  id: string,
  sounds: Sound[],
  parentId: string | null = null
): Kit => ({
  doc: { sounds },
  id,
  name: id,
  parentId,
});

beforeEach(() => {
  state.kits = [];
  state.saved = new Map();
  state.uploaded = [];
});

it("tells a shared track by its address", () => {
  expect(isSharedSound(DRIVE)).toBe(true);
  expect(isSharedSound(OWN)).toBe(false);
});

it("puts shared tracks after a kit's own, keeping its own words for them", () => {
  const renamed = { ...DRIVE, credit: "Envato", label: "Road" };
  const { sounds } = soundsWithShared(
    { parentId: null, sounds: [renamed, OWN] },
    [DRIVE]
  );
  expect(sounds).toEqual([OWN, renamed]);
});

it("gives a full kit only what fits", () => {
  const own = Array.from({ length: MAX_SOUNDS - 1 }, (_, i) => ({
    ...OWN,
    url: `https://blob.test/own-${i}.mp3`,
  }));
  const other = {
    ...DRIVE,
    url: "https://blob.test/brand-sounds/shared/b.mp3",
  };
  const out = soundsWithShared({ parentId: null, sounds: own }, [DRIVE, other]);
  expect(out.sounds).toHaveLength(MAX_SOUNDS);
  expect(out.left).toBe(1);
});

it("leaves a sub-brand with no tracks of its own to its parent's", () => {
  expect(
    soundsWithShared({ parentId: "p", sounds: [DRIVE] }, [DRIVE]).sounds
  ).toEqual([]);
});

it("uploads a new track once and adds it to every kit", async () => {
  state.kits = [kit("k1", [OWN]), kit("k2", [])];
  const { sync, written } = folder(["Drive.mp3", "notes.txt"]);
  const lines = await runSharedSounds(sync);
  expect(state.uploaded).toEqual(["Drive.mp3"]);
  expect(state.saved.get("k1")?.map((s) => s.url)).toEqual([
    OWN.url,
    DRIVE.url,
  ]);
  expect(state.saved.get("k2")?.map((s) => s.url)).toEqual([DRIVE.url]);
  expect(written).toHaveLength(1);
  expect(lines).toEqual(["Added Drive to every brand kit's sounds"]);
});

it("takes a track out of the folder off every kit, and saves no kit already right", async () => {
  state.kits = [kit("k1", [OWN, DRIVE]), kit("k2", [OWN])];
  const manifest = {
    files: { "Drive.mp3": { sha: "sha-Drive.mp3", url: DRIVE.url } },
  };
  const { sync } = folder([], manifest);
  await runSharedSounds(sync);
  expect(state.saved.get("k1")).toEqual([OWN]);
  expect(state.saved.has("k2")).toBe(false);
});

it("uploads nothing for a track it already has", async () => {
  state.kits = [kit("k1", [DRIVE])];
  const manifest = {
    files: { "Drive.mp3": { sha: "sha-Drive.mp3", url: DRIVE.url } },
  };
  const { sync, written } = folder(["Drive.mp3"], manifest);
  expect(await runSharedSounds(sync)).toEqual([]);
  expect(state.uploaded).toEqual([]);
  expect(written).toEqual([]);
  expect(state.saved.size).toBe(0);
});
