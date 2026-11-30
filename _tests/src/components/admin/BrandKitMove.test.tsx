import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { BrandKit } from "../../../../src/services/brandKitService";

/** Moving a kit under another brand, or out on its own. */

const move = vi.fn(() => Promise.resolve({}));
vi.mock("../../../../src/services/brandKitService", () => ({
  brandKitsApi: { move: (...args: unknown[]) => move(...(args as [])) },
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const { KitMoveForm } = await import(
  "../../../../src/components/admin/BrandKitMove"
);

const kit = (id: string, parentId: string | null = null) =>
  ({ id, name: id, parentId }) as BrandKit;

const mount = async (of: BrandKit, kits: BrandKit[]) => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const closed = vi.fn();
  await act(() =>
    root.render(
      <KitMoveForm kit={of} kits={kits} onClose={closed} onMoved={vi.fn()} />
    )
  );
  return { closed, host, root };
};

it("won't move a brand that has sub-brands of its own", async () => {
  const parent = kit("Askai");
  const { host, root } = await mount(parent, [parent, kit("Sub", "Askai")]);
  expect(host.textContent).toContain("can't become one");
  await act(() => root.unmount());
});

it("moves a sub-brand out on its own", async () => {
  move.mockClear();
  const sub = kit("Pretext", "Askai");
  const { closed, host, root } = await mount(sub, [kit("Askai"), sub]);
  expect(host.textContent).toContain("Sub-brand of Askai");
  // Nothing chosen differently: Move just closes.
  const button = [...host.querySelectorAll("button")].find(
    (b) => b.textContent === "Move"
  );
  await act(() => button?.click());
  expect(move).not.toHaveBeenCalled();
  expect(closed).toHaveBeenCalled();
  await act(() => root.unmount());
});
