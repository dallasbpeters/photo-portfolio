import { expect, it } from "vitest";
import type { BrandKitDto } from "../../../api/_lib/brandKitStore";
import { clientKitOf } from "../../../api/_lib/publicGuide";
import { EMPTY_KIT } from "../../../config/brandKit";

it("keeps the studio's notes from the client, but the lines that fill a card", () => {
  const doc = {
    ...EMPTY_KIT,
    references: [
      {
        body: "They pay late.\nEMAIL: hi@acme.com",
        date: "2026-12-01",
        id: "r1",
        source: "Call",
        title: "Money talk",
      },
    ],
  };
  const kit = { doc, id: "k", name: "Acme", resolvedDoc: doc };
  const shown = JSON.stringify(clientKitOf(kit as unknown as BrandKitDto));
  expect(shown).not.toContain("pay late");
  expect(shown).not.toContain("Money talk");
  expect(shown).toContain("EMAIL: hi@acme.com");
});
