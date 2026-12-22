import { beforeEach, expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../config/brandKit";

const loadKits = vi.fn();
vi.mock("../../../api/_lib/brandKitStore.js", () => ({ loadKits }));

const { publicGuideKit } = await import("../../../api/_lib/publicGuide");
const { publicGuideLogos } = await import(
  "../../../api/_lib/publicGuideLogos"
);

/** A public guide sends only what the guide shows. */

const doc = {
  ...EMPTY_KIT,
  logos: [
    {
      clearSpace: 0.1,
      label: "Logo on Light",
      minWidth: 80,
      rules: "Use on light grounds",
      url: "https://blob.test/brand-kits/logos/light.svg",
    },
  ],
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

it("sends a public guide's logos as label and file only", async () => {
  const logos = await publicGuideLogos(
    {} as never,
    "11111111-1111-4111-8111-111111111111"
  );
  expect(logos).toEqual({
    logos: [
      {
        label: "Logo on Light",
        url: "https://blob.test/brand-kits/logos/light.svg",
      },
    ],
    name: "Acme",
  });
});

it("sends no logos for a kit whose guide isn't public", async () => {
  loadKits.mockResolvedValue([
    {
      doc: { ...doc, publicGuide: false },
      id: "11111111-1111-4111-8111-111111111111",
      inherited: [],
      name: "Acme",
      parentId: null,
      resolvedDoc: { ...doc, publicGuide: false },
    },
  ]);
  expect(
    await publicGuideLogos({} as never, "11111111-1111-4111-8111-111111111111")
  ).toBeNull();
});
