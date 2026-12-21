import { act } from "react";
import { createRoot } from "react-dom/client";
import { SWRConfig } from "swr";
import { expect, it, vi } from "vitest";
import { EMPTY_KIT } from "../../../../config/brandKit";
import { MadeSection } from "../../../../src/components/client/MadeSection";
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
      <SWRConfig value={{ provider: () => new Map() }}>
        <MadeSection
          kit={{ doc, id: "k", resolvedDoc: doc } as never}
          own={false}
        />
      </SWRConfig>
    );
    await new Promise((done) => setTimeout(done, 50));
  });
  expect(host.querySelector(".guide-deliverables__type")?.textContent).toBe(
    "Flyer cover"
  );
  expect(host.querySelector("img")?.getAttribute("alt")).toBe("Flyer cover");
});
