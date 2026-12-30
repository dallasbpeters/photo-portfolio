import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { page } from "vitest/browser";

const base = {
  anchor: "color",
  createdAt: "2026-12-01T16:00:00.000Z",
  kitId: "kit-1",
  kitName: "Pretex[t]",
  resolved: false,
  section: "Color",
};

const stored = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[] }));

vi.mock("../../../services/brandKitService", () => ({
  brandKitsApi: {
    comment: vi.fn((_kitId: string, action: Record<string, unknown>) => {
      if (action.comment === "reply") {
        stored.rows.push({
          anchor: "color",
          author: "Dallas",
          body: action.body,
          createdAt: "2026-12-01T17:00:00.000Z",
          id: "r1",
          kitId: "kit-1",
          kitName: "Pretex[t]",
          parentId: action.id,
          resolved: false,
          section: "Color",
        });
      }
      return Promise.resolve();
    }),
    comments: vi.fn(() => Promise.resolve([...stored.rows])),
  },
}));

import { CommentsPanel } from "../../../components/admin/CommentsPanel";
import { ConfirmProvider } from "../../../components/admin/ConfirmProvider";
import { commentBodyText } from "../../../config/richComment";
import { brandKitsApi } from "../../../services/brandKitService";
import { MemoryRouter } from "../../support/nextRouter";

it("lists guide comments by kit and section, and answers one", async () => {
  stored.rows = [
    { ...base, author: "Vin", body: "Warmer red?", id: "c1", parentId: null },
    {
      ...base,
      author: "Jaafar",
      body: "Done already",
      id: "c2",
      parentId: null,
      resolved: true,
      section: "Logo",
    },
  ];
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <MemoryRouter initialEntries={["/admin/comments"]}>
        <ConfirmProvider>
          <CommentsPanel />
        </ConfirmProvider>
      </MemoryRouter>
    )
  );

  await vi.waitFor(() =>
    expect(host.textContent).toContain("Pretex[t] · Color")
  );
  expect(host.textContent).toContain("1 open");
  expect(host.textContent).toContain("Resolved");

  await page.getByRole("textbox", { name: "Reply to Vin" }).fill("On it");
  await page.getByRole("button", { exact: true, name: "Reply" }).click();

  await vi.waitFor(() =>
    expect(brandKitsApi.comment).toHaveBeenCalledWith("kit-1", {
      body: expect.toSatisfy(
        (body: unknown) =>
          typeof body === "string" && commentBodyText(body).trim() === "On it"
      ),
      comment: "reply",
      id: "c1",
    })
  );
  await vi.waitFor(() => expect(host.textContent).toContain("On it"));
  act(() => root.unmount());
  host.remove();
});

it("links a logo comment to the logo selection, not to the guide", async () => {
  stored.rows = [
    {
      ...base,
      anchor: "22222222-2222-4222-8222-222222222222",
      author: "Vin",
      body: "The second one",
      id: "c3",
      parentId: null,
      section: "Logo selection",
    },
  ];
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <MemoryRouter initialEntries={["/admin/comments"]}>
        <ConfirmProvider>
          <CommentsPanel />
        </ConfirmProvider>
      </MemoryRouter>
    )
  );
  await vi.waitFor(() => expect(host.textContent).toContain("The second one"));
  const hrefs = [...host.querySelectorAll("a")].map((a) =>
    a.getAttribute("href")
  );
  expect(hrefs).toContain("/shared/kit-1/logos");
});
