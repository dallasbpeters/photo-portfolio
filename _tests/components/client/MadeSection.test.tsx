import { act } from "react";
import { createRoot } from "react-dom/client";
import { SWRConfig } from "swr";
import { expect, it, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hasMade, MadeSection } from "../../../components/client/MadeSection";
import { EMPTY_KIT } from "../../../config/brandKit";
import { brandKitsApi } from "../../../services/brandKitService";
import { boardsApi } from "../../../services/portfolioService";
import { MemoryRouter } from "../../support/nextRouter";

// A client reads the board through the brand's own route.
vi.mock("../../../services/guideReader", async (real) => ({
  ...(await real<typeof import("../../../services/guideReader")>()),
  fetchGuidePart: () =>
    Promise.resolve(
      Response.json({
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
      })
    ),
}));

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

const flyerKit = (name?: string) => {
  const doc = {
    ...EMPTY_KIT,
    deliverables: [
      {
        boardId: "b1",
        itemId: "p1",
        label: "Flyer cover",
        ...(name ? { name } : {}),
      },
    ],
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
  return { doc, id: "k", resolvedDoc: doc };
};

const showMade = async (kit: unknown, own: boolean) => {
  document.body.replaceChildren();
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => {
    createRoot(host).render(
      <MemoryRouter>
        <SWRConfig value={{ provider: () => new Map() }}>
          <MadeSection kit={kit as never} own={own} />
        </SWRConfig>
      </MemoryRouter>
    );
    await new Promise((done) => setTimeout(done, 50));
  });
  return host;
};

it("lets the studio rename a deliverable, and keeps its type", async () => {
  const kit = flyerKit();
  vi.spyOn(brandKitsApi, "get").mockResolvedValue(kit as never);
  const save = vi
    .spyOn(brandKitsApi, "save")
    .mockImplementation((_id, doc) =>
      Promise.resolve({ ...kit, doc, resolvedDoc: doc } as never)
    );
  const host = await showMade(kit, false);
  await userEvent.click(
    page.getByRole("button", { name: "Rename Flyer cover" })
  );
  const field = page.getByRole("textbox", { name: "Name" });
  await userEvent.clear(field);
  await userEvent.type(field, "Spring open house{Enter}");
  await vi.waitFor(() => expect(save).toHaveBeenCalled());
  expect(save.mock.calls[0]?.[1].deliverables).toEqual([
    {
      boardId: "b1",
      itemId: "p1",
      label: "Flyer cover",
      name: "Spring open house",
    },
  ]);
  host.remove();
});

it("shows a client the name, with no way to rename it", async () => {
  const host = await showMade(flyerKit("Spring open house"), true);
  await vi.waitFor(() =>
    expect(host.textContent).toContain("Spring open house")
  );
  expect(host.querySelector('[aria-label^="Rename"]')).toBeNull();
  host.remove();
});
