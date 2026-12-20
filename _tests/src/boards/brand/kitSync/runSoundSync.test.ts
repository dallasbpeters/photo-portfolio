import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MAX_SOUNDS } from "../../../../../config/kitSound";
import type { BrandKit } from "../../../../../src/services/brandKitService";

/**
 * A kit's sound tracks and its Sounds folder on the Mac. The desktop app,
 * the site's API, the upload and the network are fakes.
 */

const state = vi.hoisted(() => ({
  failSave: false,
  failUpload: new Set<string>(),
  fresh: null as null | { credit: string; label: string; url: string }[],
  saved: [] as { sounds: { label: string; url: string }[] }[],
  sounds: [] as { credit: string; label: string; url: string }[],
  uploaded: [] as string[],
}));

const kit = () =>
  ({
    doc: { logos: [], sounds: state.sounds },
    id: "k1",
    name: "Acme",
  }) as unknown as BrandKit;

vi.mock("../../../../../src/services/brandKitService", () => ({
  brandKitsApi: {
    get: () =>
      Promise.resolve(
        state.fresh
          ? ({
              ...kit(),
              doc: { logos: [], sounds: state.fresh },
            } as unknown as BrandKit)
          : kit()
      ),
    save: (_id: string, doc: { sounds: { label: string; url: string }[] }) => {
      if (state.failSave) {
        return Promise.reject(new Error("save failed"));
      }
      state.saved.push(doc);
      return Promise.resolve(kit());
    },
  },
}));
vi.mock("../../../../../src/boards/io/uploadSound", () => ({
  uploadSound: (file: File) => {
    if (state.failUpload.has(file.name)) {
      return Promise.reject(new Error("upload dropped"));
    }
    state.uploaded.push(file.name);
    return Promise.resolve({ url: `https://blob.test/new-${file.name}` });
  },
}));

const { runSoundSync } = await import(
  "../../../../../src/boards/brand/kitSync/runSoundSync"
);

/** A Sounds folder in memory, through the desktop app's folder calls. */
const fakeMac = (initial: Record<string, string> = {}) => {
  const files = new Map(Object.entries(initial));
  let manifest: unknown = null;
  const logoCalls: string[] = [];
  const parts: KitSyncParts = {
    list: (_kit, part) => {
      expect(part).toBe("Sounds");
      return Promise.resolve({
        files: [...files].map(([name, b64]) => ({
          name,
          sha: `sha:${b64}`,
          size: b64.length,
        })),
        manifest,
      });
    },
    read: (_kit, _part, name) => Promise.resolve(files.get(name) ?? ""),
    saveManifest: (_kit, _part, next) => {
      manifest = JSON.parse(JSON.stringify(next));
      return Promise.resolve();
    },
    write: (_kit, _part, name, b64) => {
      files.set(name, b64);
      return Promise.resolve(`sha:${b64}`);
    },
  };
  const legacy = (name: string) => () => {
    logoCalls.push(name);
    return Promise.reject(new Error("Logos channel used for sounds"));
  };
  const bridge = {
    list: legacy("list"),
    onChange: () => () => undefined,
    parts,
    read: legacy("read"),
    reveal: () => Promise.resolve(),
    root: () => Promise.resolve("/Brand Kits"),
    saveManifest: legacy("saveManifest"),
    write: legacy("write"),
  } as unknown as KitSyncBridge;
  return { bridge, files, logoCalls, manifest: () => manifest };
};

beforeEach(() => {
  state.failSave = false;
  state.failUpload = new Set();
  state.fresh = null;
  state.saved = [];
  state.sounds = [];
  state.uploaded = [];
});

const ok = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(new Blob(["bytes"]))))
  );

const failure = async (run: Promise<unknown>) => {
  try {
    await run;
  } catch (e) {
    return e as Error & { lines?: string[] };
  }
  throw new Error("expected the pass to fail");
};

afterEach(() => vi.unstubAllGlobals());

it("skips sounds on a desktop build without the folder calls", async () => {
  const mac = fakeMac();
  const { parts: _parts, ...old } = mac.bridge;
  expect(await runSoundSync(old as KitSyncBridge, kit())).toEqual([]);
  expect(mac.logoCalls).toEqual([]);
});

it("adds a dropped track even when a pasted one can't be downloaded", async () => {
  state.sounds = [
    { credit: "", label: "Pasted", url: "https://no-cors.test/pasted.mp3" },
  ];
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new TypeError("Failed to fetch")))
  );
  const mac = fakeMac({ "Dropped.wav": btoa("dropped") });
  await expect(runSoundSync(mac.bridge, kit())).rejects.toThrow("Pasted.mp3");
  expect(state.uploaded).toEqual(["Dropped.wav"]);
  expect(state.saved.at(-1)?.sounds.map((s) => s.label)).toEqual([
    "Pasted",
    "Dropped",
  ]);
  const record = mac.manifest() as { files: Record<string, unknown> };
  expect(Object.keys(record.files)).toEqual(["Dropped.wav"]);
});

it("uploads nothing into a kit that is already full", async () => {
  state.sounds = Array.from({ length: MAX_SOUNDS }, (_, i) => ({
    credit: "",
    label: `T${i}`,
    url: `https://blob.test/t${i}.mp3`,
  }));
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(new Blob(["x"]))))
  );
  const mac = fakeMac({ "Extra.mp3": btoa("extra") });
  const lines = await runSoundSync(mac.bridge, kit());
  expect(state.uploaded).toEqual([]);
  expect(lines.join(" ")).toContain("Extra.mp3 wasn't added");
  const record = mac.manifest() as { files: Record<string, unknown> };
  expect(record.files["Extra.mp3"]).toBeUndefined();
});

it("tells what synced even when one file failed", async () => {
  state.failUpload = new Set(["Broken.mp3"]);
  ok();
  const mac = fakeMac({
    "Broken.mp3": btoa("b"),
    "Fine.mp3": btoa("f"),
  });
  const e = await failure(runSoundSync(mac.bridge, kit()));
  expect(e.message).toContain("Broken.mp3");
  expect(e.lines?.join(" ")).toContain("Added Fine");
});

it("gives a failed upload's slot to the next file", async () => {
  state.sounds = Array.from({ length: MAX_SOUNDS - 1 }, (_, i) => ({
    credit: "",
    label: `T${i}`,
    url: `https://blob.test/t${i}.mp3`,
  }));
  state.failUpload = new Set(["A.mp3"]);
  ok();
  const mac = fakeMac({ "A.mp3": btoa("a"), "B.mp3": btoa("b") });
  await failure(runSoundSync(mac.bridge, kit()));
  expect(state.uploaded).toEqual(["B.mp3"]);
});

it("keeps the record when the kit can't be saved", async () => {
  state.sounds = [
    { credit: "", label: "Kept", url: "https://blob.test/kept.mp3" },
  ];
  state.failSave = true;
  ok();
  const mac = fakeMac({ "New.mp3": btoa("n") });
  await failure(runSoundSync(mac.bridge, kit()));
  const record = mac.manifest() as { files: Record<string, unknown> };
  // The download stands; the add that wasn't saved is tried again.
  expect(Object.keys(record.files)).toEqual(["Kept.mp3"]);
  state.failSave = false;
  state.uploaded = [];
  await runSoundSync(mac.bridge, kit());
  expect(state.uploaded).toEqual(["New.mp3"]);
});

it("tries a pasted track the host won't give once, not every pass", async () => {
  state.sounds = [
    { credit: "", label: "Pasted", url: "https://no-cors.test/pasted.mp3" },
  ];
  const refused = vi.fn(() => Promise.reject(new TypeError("Failed to fetch")));
  vi.stubGlobal("fetch", refused);
  const mac = fakeMac();
  await failure(runSoundSync(mac.bridge, kit()));
  expect(await runSoundSync(mac.bridge, kit())).toEqual([]);
  expect(refused).toHaveBeenCalledTimes(1);
});

it("leaves out what no longer fits once the kit filled up meanwhile", async () => {
  state.fresh = Array.from({ length: MAX_SOUNDS }, (_, i) => ({
    credit: "",
    label: `T${i}`,
    url: `https://blob.test/t${i}.mp3`,
  }));
  ok();
  const mac = fakeMac({ "Late.mp3": btoa("l") });
  const lines = await runSoundSync(mac.bridge, kit());
  expect(lines.join(" ")).toContain("Late.mp3 wasn't added");
  const record = mac.manifest() as { files: Record<string, unknown> };
  expect(record.files["Late.mp3"]).toBeUndefined();
});

it("sends a track edited on the Mac back to the kit", async () => {
  state.sounds = [
    { credit: "", label: "Song", url: "https://blob.test/song.mp3" },
  ];
  ok();
  const mac = fakeMac();
  await runSoundSync(mac.bridge, kit());
  mac.files.set("Song.mp3", btoa("edited"));
  const lines = await runSoundSync(mac.bridge, kit());
  expect(state.saved.at(-1)?.sounds[0]?.url).toBe(
    "https://blob.test/new-Song.mp3"
  );
  expect(lines).toContain("Updated Song from your Mac");
});

it("leaves shared tracks out of a kit's own folder, and keeps them on the kit", async () => {
  ok();
  const shared = {
    credit: "",
    label: "Drive",
    url: "https://blob.test/brand-sounds/shared/Drive.mp3",
  };
  state.sounds = [shared];
  const mac = fakeMac({ "Song.mp3": btoa("song") });
  await runSoundSync(mac.bridge, kit());
  expect([...mac.files.keys()]).toEqual(["Song.mp3"]);
  expect(state.saved.at(-1)?.sounds.map((s) => s.url)).toEqual([
    "https://blob.test/new-Song.mp3",
    shared.url,
  ]);
});
