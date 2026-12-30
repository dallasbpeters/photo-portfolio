import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BrandKit } from "../../../../services/brandKitService";

/**
 * A kit's library collection and its Pictures folder on the Mac. The
 * desktop app, the collections API, the upload and the network are fakes.
 */

interface Item {
  id: string;
  kind: "image" | "video";
  title: string | null;
  url: string;
}

const state = vi.hoisted(() => ({
  added: [] as { title: string | null; url: string }[],
  items: [] as Item[],
  kitSaves: 0,
  replaced: [] as { itemId: string; url: string }[],
}));

const kit = (collectionId: string | null = "c1") =>
  ({
    doc: { libraryCollectionId: collectionId, logos: [] },
    id: "k1",
    name: "Acme",
    resolvedDoc: { libraryCollectionId: collectionId, logos: [] },
  }) as unknown as BrandKit;

vi.mock("../../../../services/libraryService", () => ({
  collectionsApi: {
    addItem: (_id: string, item: { title: string | null; url: string }) => {
      state.added.push({ title: item.title, url: item.url });
      return Promise.resolve({ ...item, id: "new" });
    },
    get: () => Promise.resolve({ id: "c1", items: state.items }),
    replaceItemImage: (_id: string, itemId: string, image: { url: string }) => {
      state.replaced.push({ itemId, url: image.url });
      return Promise.resolve({});
    },
  },
}));
vi.mock("../../../../services/brandKitService", () => ({
  brandKitsApi: {
    get: () => Promise.resolve(kit()),
    save: () => {
      state.kitSaves += 1;
      return Promise.resolve(kit());
    },
  },
}));
vi.mock("../../../../services/portfolioService", () => ({
  portfolioService: {
    uploadImageFile: (file: File) =>
      Promise.resolve({ url: `https://blob.test/new-${file.name}` }),
  },
}));

const { runPicturesSync } = await import(
  "../../../../boards/brand/kitSync/runPicturesSync"
);

/** A Pictures folder in memory, through the desktop app's folder calls. */
const fakeMac = (initial: Record<string, string> = {}) => {
  const files = new Map(Object.entries(initial));
  let manifest: unknown = null;
  const parts: KitSyncParts = {
    list: (_kit, part) => {
      expect(part).toBe("Pictures");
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
  const bridge = { onChange: () => () => undefined, parts };
  return { bridge: bridge as unknown as KitSyncBridge, files };
};

beforeEach(() => {
  state.added = [];
  state.items = [];
  state.kitSaves = 0;
  state.replaced = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(new Blob(["bytes"]))))
  );
});

afterEach(() => vi.unstubAllGlobals());

it("does nothing for a kit with no linked collection", async () => {
  const mac = fakeMac();
  expect(await runPicturesSync(mac.bridge, kit(null))).toEqual([]);
  expect(mac.files.size).toBe(0);
});

it("downloads the collection's pictures, not its videos", async () => {
  state.items = [
    { id: "i1", kind: "image", title: "Beach", url: "https://b.test/a.jpg" },
    { id: "i2", kind: "video", title: "Clip", url: "https://b.test/c.mp4" },
  ];
  const mac = fakeMac();
  await runPicturesSync(mac.bridge, kit());
  expect([...mac.files.keys()]).toEqual(["Beach.jpg"]);
  expect(state.kitSaves).toBe(0);
});

it("adds a photo dropped on the Mac to the collection", async () => {
  const mac = fakeMac({ "Sunset.png": "cG5n" });
  const lines = await runPicturesSync(mac.bridge, kit());
  expect(state.added).toEqual([
    { title: "Sunset", url: "https://blob.test/new-Sunset.png" },
  ]);
  expect(lines).toEqual(["Added Sunset to Acme's pictures"]);
  expect(state.kitSaves).toBe(0);
});

it("puts a photo edited on the Mac in its item's place", async () => {
  state.items = [
    { id: "i1", kind: "image", title: "Beach", url: "https://b.test/a.jpg" },
  ];
  const mac = fakeMac();
  await runPicturesSync(mac.bridge, kit());
  mac.files.set("Beach.jpg", "ZWRpdA==");
  await runPicturesSync(mac.bridge, kit());
  expect(state.replaced).toEqual([
    { itemId: "i1", url: "https://blob.test/new-Beach.jpg" },
  ]);
});
