import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

vi.mock("../../../src/hooks/useBrandKits", () => ({
  useBrandKits: () => ({
    kits: [{ id: "kit-1", name: "Moss", resolvedDoc: { palette: [] } }],
  }),
}));

const { ActiveBrandProvider, useActiveBrand } = await import(
  "../../../src/boards/brand/ActiveBrand"
);
const { BoardProviders } = await import("../../../src/boards/BoardProviders");

it("shares one brand choice between the editor and the board inside it", async () => {
  // The editor reads the brand above BoardProviders (its kit nodes); the
  // Brand panel picks it inside. A second provider in between kept its own
  // choice, and the editor never saw the brand that was picked.
  const seen: { inner?: string | null; outer?: string | null } = {};
  let pick: ((id: string) => void) | undefined;
  function Inner() {
    const brand = useActiveBrand();
    seen.inner = brand?.kit?.id ?? null;
    pick = brand?.setKitId;
    return null;
  }
  function Outer() {
    seen.outer = useActiveBrand()?.kit?.id ?? null;
    return (
      <BoardProviders boardId="b">
        <Inner />
      </BoardProviders>
    );
  }
  const host = document.createElement("div");
  const root = createRoot(host);
  await act(() =>
    root.render(
      <ActiveBrandProvider boardId="b">
        <Outer />
      </ActiveBrandProvider>
    )
  );
  await act(() => pick?.("kit-1"));
  expect(seen).toEqual({ inner: "kit-1", outer: "kit-1" });
  await act(() => root.unmount());
});
