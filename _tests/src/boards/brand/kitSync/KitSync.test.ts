import { beforeEach, expect, it, vi } from "vitest";
import type { BrandKit } from "../../../../../src/services/brandKitService";

/** One kit's logos, sounds and deliverables, each synced on its own. */

const calls = vi.hoisted(() => ({
  deliverables: vi.fn(),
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
vi.mock("../../../../../src/boards/brand/kitSync/runDeliverablesSync", () => ({
  runDeliverablesSync: calls.deliverables,
}));
vi.mock("../../../../../src/boards/brand/kitSync/runKitSync", () => ({
  folderOf: (brand: { name: string }) => brand.name,
  runKitSync: calls.logos,
}));
vi.mock("../../../../../src/boards/brand/kitSync/runSoundSync", () => ({
  runSoundSync: calls.sounds,
}));

const { syncKit } = await import(
  "../../../../../src/boards/brand/kitSync/KitSync"
);
const { PartSyncError } = await import(
  "../../../../../src/boards/brand/kitSync/runPart"
);

const kit = { id: "k1", name: "Acme" } as BrandKit;
const sync = {} as KitSyncBridge;

beforeEach(() => {
  calls.errors = [];
  calls.successes = [];
  calls.deliverables.mockReset();
  calls.deliverables.mockResolvedValue([]);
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

it("still syncs logos and sounds when the deliverables fail", async () => {
  calls.logos.mockResolvedValue(["Added Mark to Acme's logos"]);
  calls.sounds.mockResolvedValue([]);
  calls.deliverables.mockRejectedValue(new Error("Update the desktop app"));
  await syncKit(sync, kit, "Acme");
  expect(calls.successes).toEqual(["Added Mark to Acme's logos"]);
  expect(calls.errors).toEqual(["Acme deliverables: Update the desktop app"]);
});
