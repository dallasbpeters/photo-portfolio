import { beforeEach, expect, it, vi } from "vitest";
import type { BrandKit } from "../../../../services/brandKitService";
import type { BoardItem } from "../../../../types";

/**
 * A PDF dropped in a kit's Deliverables folder is imported onto the folder's
 * canvas. The desktop app, the site's API and the PDF reader are fakes.
 */

const state = vi.hoisted(() => ({
  boards: [] as { id: string }[],
  deliverables: [] as { boardId: string; itemId: string; label: string }[],
  frameBody: "Front",
  imported: [] as (string | undefined)[],
  online: [] as {
    design: string;
    name?: string;
    source: string;
    url: string;
  }[],
  printed: 0,
  published: [] as string[],
  publishFails: false,
}));

vi.mock("../../../../components/client/makeCanvasDesign", () => ({
  makePdfDesign: (_kit: unknown, _pdf: File, options: { boardId?: string }) => {
    state.imported.push(options.boardId);
    if (
      options.boardId &&
      !state.boards.some((b) => b.id === options.boardId)
    ) {
      return Promise.reject(new Error("Could not load board"));
    }
    return Promise.resolve({ boardId: options.boardId ?? "new-canvas" });
  },
}));
vi.mock("../../../../services/portfolioService", async (real) => {
  const actual =
    await real<typeof import("../../../../services/portfolioService")>();
  return {
    ...actual,
    boardsApi: {
      ...actual.boardsApi,
      list: () => Promise.resolve(state.boards),
    },
  };
});
vi.mock("../../../../services/brandKitService", () => ({
  brandKitsApi: {
    get: () =>
      Promise.resolve({ resolvedDoc: { deliverables: state.deliverables } }),
  },
}));
vi.mock("../../../../services/socialPostService", () => ({
  readPostBoard: () =>
    Promise.resolve({
      id: "cards",
      items: [{ body: state.frameBody, id: "f1", kind: "frame" }],
    }),
}));
vi.mock("../../../../boards/creative/exportPrint", () => ({
  exportPrintPdf: () => {
    state.printed += 1;
    return Promise.resolve({
      blob: new Blob([`pdf ${state.printed}`]),
      spec: { bleedIn: 0.125, heightIn: 2, widthIn: 3.5 },
    });
  },
}));
vi.mock("../../../../services/printOrdersApi", () => ({
  printOrdersApi: { files: () => Promise.resolve(state.online) },
  publishPrintFile: (
    _kitId: string,
    file: { design?: string; name: string; source: string }
  ) => {
    if (state.publishFails) {
      return Promise.reject(new Error("offline"));
    }
    state.published.push(file.name);
    // The site now lists it, as the real one does.
    state.online = [
      ...state.online.filter(
        (one: { source: string }) => one.source !== file.source
      ),
      {
        design: `kept:${file.name}`,
        name: file.name,
        source: file.source,
        url: "",
      },
    ];
    return Promise.resolve();
  },
}));
vi.mock("../../../../services/clientBrandsApi", () => ({
  brandSharingApi: { load: () => Promise.resolve({ decks: [] }) },
  clientBrandsApi: { stationery: () => Promise.resolve([]) },
}));

const { addWaitingPdf, ignoreWaitingPdf, runDeliverablesSync, waitingPdfs } =
  await import("../../../../boards/brand/kitSync/runDeliverablesSync");
const { printDesignOf } = await import(
  "../../../../boards/creative/printDesign"
);

const kit = { id: "k1", name: "Acme" } as BrandKit;

/** A Deliverables folder holding one new PDF, and its saved record. */
const folderWith = (manifest: unknown) => {
  const saved: unknown[] = [];
  const sync = {
    parts: {
      list: () =>
        Promise.resolve({
          files: [{ name: "New.pdf", sha: "abc" }],
          manifest,
        }),
      read: () => Promise.resolve(btoa("%PDF-1.4")),
      saveManifest: (_folder: string, _part: string, record: unknown) => {
        saved.push(record);
        return Promise.resolve();
      },
    },
  } as unknown as KitSyncBridge;
  return { saved, sync };
};

beforeEach(() => {
  state.boards = [];
  state.deliverables = [];
  state.frameBody = "Front";
  state.printed = 0;
  state.imported = [];
  state.online = [];
  state.published = [];
  state.publishFails = false;
});

it("puts a new PDF on the waiting list, and on no canvas", async () => {
  const { saved, sync } = folderWith({ exports: {}, imports: {} });
  const lines = await runDeliverablesSync(sync, kit);
  expect(state.imported).toEqual([]);
  expect(lines).toEqual([
    "New PDF in Acme's Deliverables: New.pdf. Choose what to do with it under Sync brand kits.",
  ]);
  expect(saved.at(-1)).toMatchObject({
    waiting: { "New.pdf": { sha: "abc" } },
  });
});

it("asks only once about a PDF that waits", async () => {
  const { sync } = folderWith({
    exports: {},
    imports: {},
    waiting: { "New.pdf": { sha: "abc" } },
  });
  expect(await runDeliverablesSync(sync, kit)).toEqual([]);
  expect(await waitingPdfs(sync, kit)).toEqual(["New.pdf"]);
});

it("starts a new canvas for a PDF added when the folder's canvas was deleted", async () => {
  const { saved, sync } = folderWith({
    canvasBoardId: "deleted",
    exports: {},
    imports: {},
    waiting: { "New.pdf": { sha: "abc" } },
  });
  await addWaitingPdf(sync, kit, "New.pdf");
  expect(state.imported).toEqual([undefined]);
  expect(saved.at(-1)).toMatchObject({
    canvasBoardId: "new-canvas",
    imports: { "New.pdf": { boardId: "new-canvas", sha: "abc" } },
    waiting: {},
  });
});

it("adds a PDF to the folder's canvas while it is there", async () => {
  state.boards = [{ id: "canvas" }];
  const { sync } = folderWith({
    canvasBoardId: "canvas",
    exports: {},
    imports: {},
    waiting: { "New.pdf": { sha: "abc" } },
  });
  await addWaitingPdf(sync, kit, "New.pdf");
  expect(state.imported).toEqual(["canvas"]);
});

it("leaves an ignored PDF alone until it changes", async () => {
  const { saved, sync } = folderWith({
    exports: {},
    imports: {},
    waiting: { "New.pdf": { sha: "abc" } },
  });
  await ignoreWaitingPdf(sync, kit, "New.pdf");
  expect(saved.at(-1)).toMatchObject({
    ignored: { "New.pdf": { sha: "abc" } },
    waiting: {},
  });
  const again = folderWith(saved.at(-1));
  expect(await runDeliverablesSync(again.sync, kit)).toEqual([]);
  expect(state.imported).toEqual([]);
});

/** A Deliverables folder that keeps what the sync writes, across passes. */
const livingFolder = () => {
  const files = new Map<string, string>();
  let manifest: unknown = null;
  return {
    parts: {
      list: () =>
        Promise.resolve({
          files: [...files].map(([name, sha]) => ({ name, sha })),
          manifest,
        }),
      read: () => Promise.resolve(""),
      saveManifest: (_folder: string, _part: string, record: unknown) => {
        manifest = structuredClone(record);
        return Promise.resolve();
      },
      write: (_folder: string, _part: string, name: string) => {
        const sha = `sha-${files.size}-${name}`;
        files.set(name, sha);
        return Promise.resolve(sha);
      },
    },
  } as unknown as KitSyncBridge;
};

it("prints a card once, and again only after it changes", async () => {
  state.deliverables = [
    { boardId: "cards", itemId: "f1", label: "Business card" },
  ];
  const sync = livingFolder();
  await runDeliverablesSync(sync, kit);
  await runDeliverablesSync(sync, kit);
  expect(state.printed).toBe(1);
  state.frameBody = "Front, new phone number";
  await runDeliverablesSync(sync, kit);
  expect(state.printed).toBe(2);
  // Each new print PDF is kept as the card's print file, once.
  expect(state.published).toEqual([
    "Business card-Front.pdf",
    "Business card-Front, new phone number.pdf",
  ]);
});

it("keeps the print file on a later pass when it could not the first time", async () => {
  state.deliverables = [
    { boardId: "cards", itemId: "f1", label: "Business card" },
  ];
  const sync = livingFolder();
  state.publishFails = true;
  await runDeliverablesSync(sync, kit);
  expect(state.published).toEqual([]);
  state.publishFails = false;
  await runDeliverablesSync(sync, kit);
  expect(state.published).toEqual(["Business card-Front.pdf"]);
  await runDeliverablesSync(sync, kit);
  expect(state.published).toHaveLength(1);
});

it("prints a card again when its print file was deleted on the site", async () => {
  state.deliverables = [
    { boardId: "cards", itemId: "f1", label: "Business card" },
  ];
  const sync = livingFolder();
  await runDeliverablesSync(sync, kit);
  expect(state.published).toHaveLength(1);
  state.online = [];
  await runDeliverablesSync(sync, kit);
  expect(state.published).toHaveLength(2);
  await runDeliverablesSync(sync, kit);
  expect(state.published).toHaveLength(2);
});

it("prints a card again when it was printed before the printer was fixed", async () => {
  // A card synced by the older printer (which dropped its text): its
  // design has not changed since, and its file on the Mac is untouched.
  const { layersFor } = await import(
    "../../../../components/brandGuide/guidePages"
  );
  const frame = { body: "Front", id: "f1", kind: "frame" } as BoardItem;
  const oldDesign = [
    ...new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(
          JSON.stringify({
            item: frame,
            layers: layersFor({ frame, items: [frame] }),
          })
        )
      )
    ),
  ]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  state.deliverables = [
    { boardId: "cards", itemId: "f1", label: "Business card" },
  ];
  const name = "Business card-Front.pdf";
  const written: string[] = [];
  const sync = {
    parts: {
      list: () =>
        Promise.resolve({
          files: [{ name, sha: "old-sha" }],
          manifest: {
            exports: {
              [name]: { design: oldDesign, sha: "old-sha", source: "cards:f1" },
            },
            imports: {},
          },
        }),
      read: () => Promise.resolve(""),
      saveManifest: () => Promise.resolve(),
      write: (_folder: string, _part: string, file: string) => {
        written.push(file);
        return Promise.resolve("new-sha");
      },
    },
  } as unknown as KitSyncBridge;
  await runDeliverablesSync(sync, kit);
  expect(state.printed).toBe(1);
  expect(written).toEqual([name]);
});

it("gives a second frame of the same name its own file", async () => {
  const { uniqueName } = await import(
    "../../../../boards/brand/kitSync/runDeliverablesSync"
  );
  const record = {
    exports: { "Card-Front.pdf": { design: "d", sha: "s", source: "b:one" } },
    imports: {},
  } as never;
  expect(uniqueName("Card-Front", "pdf", "b:one", "one", record)).toBe(
    "Card-Front.pdf"
  );
  expect(uniqueName("Card-Front", "pdf", "b:two", "abcdef123456", record)).toBe(
    "Card-Front-abcdef12.pdf"
  );
  expect(uniqueName("Card-Back", "pdf", "b:two", "two", record)).toBe(
    "Card-Back.pdf"
  );
});

it("writes its own file again when the drive changed its bytes, and never imports it", async () => {
  // Proton Drive rewrote a card the sync made. The older sync took it for
  // a new PDF from the client, made a canvas of it, and never wrote it
  // again: the folder kept a stale print without its text.
  state.deliverables = [
    { boardId: "cards", itemId: "f1", label: "Business card" },
  ];
  const name = "Business card-Front.pdf";
  let manifest: unknown = {
    exports: { [name]: { sha: "made-sha", source: "cards:f1" } },
    imports: { [name]: { boardId: "wrong-canvas", sha: "drive-sha" } },
  };
  const written: string[] = [];
  const sync = {
    parts: {
      list: () =>
        Promise.resolve({ files: [{ name, sha: "drive-sha" }], manifest }),
      read: () => Promise.resolve(btoa("%PDF-1.4")),
      saveManifest: (_folder: string, _part: string, record: unknown) => {
        manifest = structuredClone(record);
        return Promise.resolve();
      },
      write: (_folder: string, _part: string, file: string) => {
        written.push(file);
        return Promise.resolve("fresh-sha");
      },
    },
  } as unknown as KitSyncBridge;
  await runDeliverablesSync(sync, kit);
  expect(state.imported).toEqual([]);
  expect(written).toEqual([name]);
  expect(manifest).toMatchObject({
    exports: { [name]: { sha: "fresh-sha" } },
    imports: {},
  });
});

it("never writes over a PDF the client dropped in the folder", async () => {
  const { uniqueName } = await import(
    "../../../../boards/brand/kitSync/runDeliverablesSync"
  );
  const record = {
    exports: {},
    imports: { "Card-Front.pdf": { boardId: "b", sha: "s" } },
  } as never;
  expect(uniqueName("Card-Front", "pdf", "b:one", "abcdef123456", record)).toBe(
    "Card-Front-abcdef12.pdf"
  );
});

it("brings a client's print file down instead of printing it again", async () => {
  state.deliverables = [
    { boardId: "cards", itemId: "f1", label: "Business card" },
  ];
  const frame = { body: "Front", id: "f1", kind: "frame" } as BoardItem;
  state.online = [
    {
      design: await printDesignOf(frame, [frame]),
      source: "cards:f1",
      url: "https://blob.example/print-files/k1/card.pdf",
    },
  ];
  const fetched: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      fetched.push(url);
      return Promise.resolve(new Response("%PDF from the client area"));
    })
  );
  try {
    const sync = livingFolder();
    const lines = await runDeliverablesSync(sync, kit);
    // The site is the truth: its file is written to the Mac as it is.
    expect(fetched).toEqual(["https://blob.example/print-files/k1/card.pdf"]);
    expect(state.printed).toBe(0);
    expect(state.published).toEqual([]);
    expect(lines.join("\n")).toContain("down from the site");
    await runDeliverablesSync(sync, kit);
    expect(fetched).toHaveLength(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
