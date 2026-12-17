import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { BrandSharing } from "../../../../config/clientBrand";
import { toolsFor } from "../../../../config/clientBrand";
import { PICTURE_TOOLS } from "../../../../src/boards/studio/StudioImagePick";
import { BrandKitClients } from "../../../../src/components/admin/BrandKitClients";

const state = vi.hoisted(() => ({
  sharing: { clients: [], decks: [], tools: null } as unknown,
}));
const setBrandTools = vi.hoisted(() => vi.fn());
const setTools = vi.hoisted(() => vi.fn());

vi.mock("../../../../src/services/clientBrandsApi", () => ({
  brandSharingApi: {
    load: () => Promise.resolve(state.sharing),
    setBrandTools,
    setTools,
  },
}));

const ALL = PICTURE_TOOLS.map((tool) => tool.id);
const [first, second] = PICTURE_TOOLS;
const ana = { email: "ana@example.com", tools: null, userId: "u1" };

let host: HTMLDivElement;
let root: Root;

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 60));
  });

const draw = async (sharing: BrandSharing) => {
  state.sharing = sharing;
  act(() =>
    root.render(
      <SWRConfig value={{ provider: () => new Map() }}>
        <MemoryRouter>
          <BrandKitClients kitId="k1" />
        </MemoryRouter>
      </SWRConfig>
    )
  );
  // The list is its own chunk, and a busy machine brings it late.
  await vi.waitFor(
    async () => {
      await settle();
      expect(host.querySelector("fieldset")).not.toBeNull();
    },
    { timeout: 10_000 }
  );
};

const boxesOf = (legend: string) => {
  const group = [...host.querySelectorAll("fieldset")].find((f) =>
    f.querySelector("legend")?.textContent?.includes(legend)
  );
  return [...(group?.querySelectorAll<HTMLInputElement>("input") ?? [])];
};

const button = (name: string) =>
  [...host.querySelectorAll("button")].find((b) => b.textContent === name);

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  setBrandTools.mockReset();
  setTools.mockReset();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

it("sets the brand's tools before any client is there", async () => {
  await draw({ clients: [], decks: [], tools: null });
  const boxes = boxesOf("Studio tools for clients");
  expect(boxes).toHaveLength(ALL.length);
  expect(boxes.every((box) => box.checked)).toBe(true);

  const kept = ALL.filter((id) => id !== first.id);
  setBrandTools.mockResolvedValue({ clients: [], decks: [], tools: kept });
  act(() => boxes[0].click());
  await settle();
  expect(setBrandTools).toHaveBeenCalledWith("k1", kept);
  expect(boxesOf("Studio tools for clients")[0].checked).toBe(false);
});

it("keeps every tool as all, so a later tool is on too", async () => {
  await draw({ clients: [], decks: [], tools: [first.id] });
  setBrandTools.mockResolvedValue({ clients: [], decks: [], tools: null });
  act(() => button("All")?.click());
  await settle();
  expect(setBrandTools).toHaveBeenCalledWith("k1", null);
});

it("gives one client a list of their own, and takes it back", async () => {
  const brand = [first.id, second.id];
  await draw({ clients: [ana], decks: [], tools: brand });
  act(() => button("Brand's tools")?.click());
  await settle();
  const boxes = boxesOf("ana@example.com only");
  expect(boxes.filter((box) => box.checked)).toHaveLength(2);

  const own = { ...ana, tools: [second.id] };
  setTools.mockResolvedValue({ clients: [own], decks: [], tools: brand });
  act(() => boxes[0].click());
  await settle();
  expect(setTools).toHaveBeenCalledWith("k1", "u1", [second.id]);
  expect(button("1 tool of their own")).toBeTruthy();

  setTools.mockResolvedValue({ clients: [ana], decks: [], tools: brand });
  act(() => button("Same as the brand")?.click());
  await settle();
  expect(setTools).toHaveBeenLastCalledWith("k1", "u1", null);
});

it("opens a client's own list, else the brand's, else every tool", () => {
  expect(toolsFor(["a"], ["b"])).toEqual(["a"]);
  expect(toolsFor([], ["b"])).toEqual([]);
  expect(toolsFor(null, ["b"])).toEqual(["b"]);
  expect(toolsFor(null, null)).toBeNull();
});
