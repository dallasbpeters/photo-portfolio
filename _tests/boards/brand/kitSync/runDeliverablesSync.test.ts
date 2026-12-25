import { beforeEach, expect, it, vi } from "vitest";
import type { BrandKit } from "../../../../services/brandKitService";

/**
 * A PDF dropped in a kit's Deliverables folder is imported onto the folder's
 * canvas. The desktop app, the site's API and the PDF reader are fakes.
 */

const state = vi.hoisted(() => ({
  boards: [] as { id: string }[],
  imported: [] as (string | undefined)[],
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
    get: () => Promise.resolve({ resolvedDoc: { deliverables: [] } }),
  },
}));
vi.mock("../../../../services/clientBrandsApi", () => ({
  brandSharingApi: { load: () => Promise.resolve({ decks: [] }) },
  clientBrandsApi: { stationery: () => Promise.resolve([]) },
}));

const { runDeliverablesSync } = await import(
  "../../../../boards/brand/kitSync/runDeliverablesSync"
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
  state.imported = [];
});

it("starts a new canvas when the folder's canvas was deleted", async () => {
  const { saved, sync } = folderWith({
    canvasBoardId: "deleted",
    exports: {},
    imports: {},
  });
  const lines = await runDeliverablesSync(sync, kit);
  expect(state.imported).toEqual([undefined]);
  expect(lines).toEqual([
    "Imported New.pdf to Acme as an editable canvas design",
  ]);
  expect(saved.at(-1)).toMatchObject({
    canvasBoardId: "new-canvas",
    imports: { "New.pdf": { boardId: "new-canvas", sha: "abc" } },
  });
});

it("keeps adding to the folder's canvas while it is there", async () => {
  state.boards = [{ id: "canvas" }];
  const { sync } = folderWith({
    canvasBoardId: "canvas",
    exports: {},
    imports: {},
  });
  await runDeliverablesSync(sync, kit);
  expect(state.imported).toEqual(["canvas"]);
});
