import { beforeEach, expect, it, vi } from "vitest";
import type { BrandKit } from "../../../../services/brandKitService";

/** One kit's logos and sounds, each synced on its own. */

const calls = vi.hoisted(() => ({
  errors: [] as string[],
  logos: vi.fn(),
  sounds: vi.fn(),
  successes: [] as string[],
}));

vi.mock("sonner", () => ({
  toast: {
    error: (message: string) => calls.errors.push(message),
    success: (message: string) => calls.successes.push(message),
  },
}));
vi.mock("../../../../boards/brand/kitSync/runKitSync", () => ({
  folderOf: (brand: { name: string }) => brand.name,
  runKitSync: calls.logos,
}));
vi.mock("../../../../boards/brand/kitSync/runSoundSync", () => ({
  runSoundSync: calls.sounds,
}));
// Deliverables sync on their own too; nothing to copy in these cases.
vi.mock("../../../../boards/brand/kitSync/runDeliverablesSync", () => ({
  runDeliverablesSync: () => Promise.resolve([]),
}));

const { syncKit } = await import("../../../../boards/brand/kitSync/KitSync");
const { PartSyncError } = await import(
  "../../../../boards/brand/kitSync/runPart"
);

const kit = { id: "k1", name: "Acme" } as BrandKit;
const sync = {} as KitSyncBridge;

beforeEach(() => {
  calls.errors = [];
  calls.successes = [];
  calls.logos.mockReset();
  calls.sounds.mockReset();
});

it("still syncs sounds when the logos fail", async () => {
  calls.logos.mockRejectedValue(new Error("Logos folder unreadable"));
  calls.sounds.mockResolvedValue(["Added Drive to Acme's sounds"]);
  await syncKit(sync, kit, "Acme");
  expect(calls.sounds).toHaveBeenCalled();
  expect(calls.errors).toEqual(["Acme logos: Logos folder unreadable"]);
  expect(calls.successes).toEqual(["Added Drive to Acme's sounds"]);
});

it("says what synced when some files failed", async () => {
  calls.logos.mockResolvedValue([]);
  calls.sounds.mockRejectedValue(
    new PartSyncError("Couldn't sync Bad.mp3 (dropped)", ["Added Fine"])
  );
  await syncKit(sync, kit, null);
  expect(calls.successes).toEqual(["Added Fine"]);
  expect(calls.errors).toEqual([]);
});
