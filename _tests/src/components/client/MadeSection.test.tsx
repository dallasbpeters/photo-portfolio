import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { SWRConfig } from "swr";
import { expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../../config/brandKit";
import {
  hasMade,
  MadeSection,
} from "../../../../src/components/client/MadeSection";
import { boardsApi } from "../../../../src/services/portfolioService";

it("shows the flyers and posters added to the kit, by type", async () => {
  const doc = {
    ...EMPTY_KIT,
    deliverables: [{ boardId: "b1", itemId: "p1", label: "Flyer cover" }],
  };
  vi.spyOn(boardsApi, "get").mockResolvedValue({
    id: "b1",
    items: [
      {
        height: 300,
        id: "p1",
        imageUrl: "https://example.com/flyer.png",
        kind: "reference",
        width: 200,
        x: 0,
        y: 0,
      },
    ],
  } as never);
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => {
    createRoot(host).render(
      <MemoryRouter>
        <SWRConfig value={{ provider: () => new Map() }}>
          <MadeSection
            kit={{ doc, id: "k", resolvedDoc: doc } as never}
            own={false}
          />
        </SWRConfig>
      </MemoryRouter>
    );
    await new Promise((done) => setTimeout(done, 50));
  });
  expect(host.querySelector(".guide-deliverables__type")?.textContent).toBe(
    "Flyer cover"
  );
  expect(host.querySelector("img")?.getAttribute("alt")).toBe("Flyer cover");
});

it("keeps letterheads and cards out of the flyers tab, and shows them with the stationery", async () => {
  const doc = {
    ...EMPTY_KIT,
    deliverables: [
      { boardId: "b1", itemId: "p1", label: "Flyer cover" },
      { boardId: "b1", itemId: "p2", label: "Letterhead" },
    ],
  };
  const picture = (id: string) => ({
    height: 300,
    id,
    imageUrl: `https://example.com/${id}.png`,
    kind: "reference",
    width: 200,
    x: 0,
    y: 0,
  });
  vi.spyOn(boardsApi, "get").mockResolvedValue({
    id: "b1",
    items: [picture("p1"), picture("p2")],
  } as never);
  const kit = { doc, id: "k", resolvedDoc: doc } as never;
  const show = async (stationery: boolean) => {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => {
      createRoot(host).render(
        <MemoryRouter>
          <SWRConfig value={{ provider: () => new Map() }}>
            <MadeSection kit={kit} own={false} stationery={stationery} />
          </SWRConfig>
        </MemoryRouter>
      );
      await new Promise((done) => setTimeout(done, 50));
    });
    return [...host.querySelectorAll(".guide-deliverables__type")].map(
      (h) => h.textContent
    );
  };
  expect(await show(false)).toEqual(["Flyer cover"]);
  expect(await show(true)).toEqual(["Letterhead"]);
  const onlyCards = {
    ...EMPTY_KIT,
    deliverables: [{ boardId: "b1", itemId: "p2", label: "Business card" }],
  };
  expect(hasMade({ resolvedDoc: onlyCards } as never)).toBe(false);
});
