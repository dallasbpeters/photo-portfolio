import { beforeEach, expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../config/brandKit";

const loadKits = vi.fn();
vi.mock("../../../api/_lib/brandKitStore.js", () => ({ loadKits }));

const { publicGuideKit } = await import("../../../api/_lib/publicGuide");

/** A public guide sends only what the guide shows. */

const doc = {
  ...EMPTY_KIT,
  publicGuide: true,
  references: [{ date: "2026-01-01", note: "call notes", source: "x" }],
  sounds: [
    {
      credit: "Envato Elements",
      label: "Morning Drive",
      url: "https://blob.test/brand-sounds/k/morning.mp3",
    },
  ],
};

beforeEach(() => {
  loadKits.mockResolvedValue([
    {
      doc,
      id: "11111111-1111-4111-8111-111111111111",
      inherited: [],
      name: "Acme",
      parentId: null,
      resolvedDoc: doc,
    },
  ]);
});

it("keeps the kit's licensed sound tracks private", async () => {
  const kit = await publicGuideKit(
    {} as never,
    "11111111-1111-4111-8111-111111111111"
  );
  expect(kit?.resolvedDoc.sounds).toEqual([]);
  expect(kit?.doc.sounds).toEqual([]);
  expect(kit?.resolvedDoc.references).toEqual([]);
});
