import { beforeEach, expect, it, vi } from "vitest";
import type { BrandKit } from "../../../../../src/services/brandKitService";

/**
 * A kit and a folder on the Mac, round trip: the first pass downloads, an
 * edit on the Mac uploads and replaces the logo everywhere, and a new file
 * becomes a new logo. The desktop app and the site's API are fakes.
 */

const calls = vi.hoisted(() => ({
  replaced: [] as [string, string][],
  saved: [] as { logos: { label: string; url: string }[] }[],
  uploaded: [] as string[],
}));

vi.mock("../../../../../src/services/brandKitService", () => ({
  brandKitsApi: {
    get: () => Promise.resolve(kit()),
    replaceLogo: (from: string, to: string) => {
      calls.replaced.push([from, to]);
      return Promise.resolve({ kits: 1 });
    },
    save: (_id: string, doc: { logos: { label: string; url: string }[] }) => {
      calls.saved.push(doc);
      return Promise.resolve(kit());
    },
  },
}));
vi.mock("../../../../../src/services/portfolioService", () => ({
  portfolioService: {
    uploadImageFile: (file: File) => {
      calls.uploaded.push(file.name);
      return Promise.resolve({ url: `https://blob.test/new-${file.name}` });
    },
  },
}));

const { runKitSync } = await import(
  "../../../../../src/boards/brand/kitSync/runKitSync"
);

const MARK_URL = "https://blob.test/mark-a.svg";
const kit = () =>
  ({
    doc: {
      logos: [
        {
          clearSpace: 0.5,
          label: "Mark",
          minWidth: 96,
          rules: "",
          url: MARK_URL,
        },
      ],
    },
    id: "k1",
    name: "Acme / Brand",
  }) as unknown as BrandKit;

/** A folder in memory, as electron/kitSync.mjs keeps one on disk. */
const fakeMac = () => {
  const files = new Map<string, string>();
  let manifest: unknown = null;
  const shaOf = (b64: string) => `sha:${b64}`;
  const bridge: KitSyncBridge = {
    list: () =>
      Promise.resolve({
        files: [...files].map(([name, b64]) => ({
          name,
          sha: shaOf(b64),
          size: b64.length,
        })),
        manifest,
      }),
    onChange: () => () => undefined,
    read: (_kit, name) => Promise.resolve(files.get(name) ?? ""),
    reveal: () => Promise.resolve(),
    root: () => Promise.resolve("/Users/me/Brand Kits"),
    saveManifest: (_kit, next) => {
      manifest = JSON.parse(JSON.stringify(next));
      return Promise.resolve();
    },
    write: (_kit, name, b64) => {
      files.set(name, b64);
      return Promise.resolve(shaOf(b64));
    },
  };
  return { bridge, files };
};

beforeEach(() => {
  calls.replaced = [];
  calls.saved = [];
  calls.uploaded = [];
  vi.stubGlobal("fetch", () => Promise.resolve(new Response("<svg>a</svg>")));
});

it("downloads, then sends a Mac edit back, then adds a dropped file", async () => {
  const mac = fakeMac();
  expect(await runKitSync(mac.bridge, kit())).toEqual([]);
  expect([...mac.files.keys()]).toEqual(["Mark.svg"]);

  // Nothing changed: nothing happens.
  expect(await runKitSync(mac.bridge, kit())).toEqual([]);
  expect(calls.uploaded).toEqual([]);

  // Edited on the Mac.
  mac.files.set("Mark.svg", btoa("<svg>b</svg>"));
  expect(await runKitSync(mac.bridge, kit())).toEqual([
    "Updated Mark from your Mac",
  ]);
  expect(calls.replaced).toEqual([
    [MARK_URL, "https://blob.test/new-Mark.svg"],
  ]);

  // A new file dropped in.
  mac.files.set("Badge.png", btoa("png"));
  const lines = await runKitSync(mac.bridge, {
    ...kit(),
    doc: {
      ...kit().doc,
      logos: [{ ...kit().doc.logos[0], url: "https://blob.test/new-Mark.svg" }],
    },
  } as BrandKit);
  expect(lines).toEqual(["Added Badge to Acme / Brand"]);
  expect(calls.saved.at(-1)?.logos.map((l) => l.label)).toEqual([
    "Mark",
    "Badge",
  ]);
});
